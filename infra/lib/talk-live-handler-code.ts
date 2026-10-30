/**
 * Event handlers for the live talk's AppSync Event API (talk-live feature).
 *
 * They run in AppSync's own JavaScript runtime (APPSYNC_JS), not in Lambda,
 * so they use only what that runtime supports: no try/catch, no throw, no
 * while loops, no regular expressions. Each function returns the handler
 * source as a string; `answersHandlerCode` takes the table name so the
 * synthesized template fills it in.
 *
 * Channels, one per talk: `/slides/<talk>`, `/answers/<talk>`, `/reactions/<talk>`.
 */

export const TALK_LIVE_TALK_IDS: readonly string[] = ["who-teaches-the-developers"];

/** Days an answer is kept, so two events of the same talk can be compared. */
export const TALK_LIVE_VOTE_TTL_DAYS = 400;

const SHARED = `
const TALKS = ${JSON.stringify(TALK_LIVE_TALK_IDS)};
const HEX = '0123456789abcdef';
const SESSION_CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789';

function onlyChars(value, chars, min, max) {
  if (typeof value !== 'string' || value.length < min || value.length > max) return false;
  return value.split('').every((c) => chars.indexOf(c) !== -1);
}

function isInt(value, min, max) {
  return typeof value === 'number' && value % 1 === 0 && value >= min && value <= max;
}

/** The talk id from '/<namespace>/<talk>', or null for anything else (wildcards too). */
function talkOf(ctx) {
  const segments = ctx.info.channel.segments;
  if (segments.length !== 2) return null;
  return TALKS.indexOf(segments[1]) === -1 ? null : segments[1];
}
`;

/** `/slides/<talk>`: where the talk is. Only the presenter's laptop (IAM) publishes. */
export function slidesHandlerCode(): string {
  return `import { util } from '@aws-appsync/utils';
${SHARED}
function validPosition(p) {
  return p !== null && typeof p === 'object'
    && onlyChars(p.session, SESSION_CHARS, 8, 32)
    && isInt(p.seq, 0, 9007199254740991)
    && isInt(p.slide, 1, 99)
    && isInt(p.step, 0, 19)
    && typeof p.reactionsOn === 'boolean'
    && (p.openCheckin === null || isInt(p.openCheckin, 1, 4));
}

export function onPublish(ctx) {
  const talk = talkOf(ctx);
  return ctx.events.map((event) => {
    if (talk === null || !validPosition(event.payload)) {
      return { id: event.id, payload: event.payload, error: 'invalid position' };
    }
    const p = event.payload;
    return {
      id: event.id,
      payload: { session: p.session, seq: p.seq, slide: p.slide, step: p.step, reactionsOn: p.reactionsOn, openCheckin: p.openCheckin },
    };
  });
}

export function onSubscribe(ctx) {
  if (talkOf(ctx) === null) util.unauthorized();
}
`;
}

/**
 * `/answers/<talk>`: one check-in answer per phone. Each valid answer is stored
 * (one row per phone per check-in, so a changed answer replaces the old one)
 * and then broadcast to the screens. Anyone with the public API key publishes.
 */
export function answersHandlerCode(tableName: string): string {
  return `import { util, runtime } from '@aws-appsync/utils';
import * as ddb from '@aws-appsync/utils/dynamodb';
${SHARED}
const TABLE = '${tableName}';
const VOTE_TTL_SECONDS = ${TALK_LIVE_VOTE_TTL_DAYS * 24 * 60 * 60};

function validAnswer(a) {
  return a !== null && typeof a === 'object'
    && onlyChars(a.session, SESSION_CHARS, 8, 32)
    && isInt(a.checkin, 1, 4)
    && isInt(a.mood, 0, 4)
    && onlyChars(a.client, HEX, 16, 16);
}

function checked(ctx) {
  const talk = talkOf(ctx);
  return ctx.events.map((event) => {
    if (talk === null || !validAnswer(event.payload)) {
      return { id: event.id, payload: event.payload, error: 'invalid answer' };
    }
    const a = event.payload;
    return { id: event.id, payload: { session: a.session, checkin: a.checkin, mood: a.mood, client: a.client } };
  });
}

export const onPublish = {
  request(ctx) {
    const talk = talkOf(ctx);
    const events = checked(ctx);
    const good = events.filter((event) => !event.error);
    if (good.length === 0) return runtime.earlyReturn(events);
    const expiresAt = util.time.nowEpochSeconds() + VOTE_TTL_SECONDS;
    return ddb.batchPut({
      tables: {
        [TABLE]: good.map((event) => ({
          pk: 'vote#' + talk + '#' + event.payload.session + '#' + event.payload.checkin,
          sk: event.payload.client,
          mood: event.payload.mood,
          expiresAt: expiresAt,
        })),
      },
    });
  },
  response(ctx) {
    if (ctx.error) util.error(ctx.error.message, ctx.error.type);
    return checked(ctx);
  },
};

export function onSubscribe(ctx) {
  if (talkOf(ctx) === null) util.unauthorized();
}
`;
}

/** `/reactions/<talk>`: the five drawn reactions, broadcast only, never stored. */
export function reactionsHandlerCode(): string {
  return `import { util } from '@aws-appsync/utils';
${SHARED}
const KINDS = ['clap', 'bulb', 'wow', 'ha', 'love'];

export function onPublish(ctx) {
  const talk = talkOf(ctx);
  return ctx.events.map((event) => {
    const kind = event.payload !== null && typeof event.payload === 'object' ? event.payload.kind : null;
    if (talk === null || KINDS.indexOf(kind) === -1) {
      return { id: event.id, payload: event.payload, error: 'invalid reaction' };
    }
    return { id: event.id, payload: { kind: kind } };
  });
}

export function onSubscribe(ctx) {
  if (talkOf(ctx) === null) util.unauthorized();
}
`;
}
