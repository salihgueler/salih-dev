/**
 * Event handlers for the live talk's AppSync Event API (talk-live feature).
 *
 * They run in AppSync's own JavaScript runtime (APPSYNC_JS), not in Lambda,
 * so they use only what that runtime supports: no try/catch, no throw, no
 * while loops, no regular expressions. Each function returns the handler
 * source as a string, with the table name filled in at synth.
 *
 * Channels, per talk:
 * - `/slides/<talk>`: where the talk is. Only the signed-in presenter publishes.
 *   Moves are stored as the talk's state row; heartbeats (`beat: true`) are only
 *   broadcast.
 * - `/answers/<talk>`: one check-in answer per phone, stored, then broadcast.
 * - `/reactions/<talk>`: broadcast only, never stored.
 * - `/sync/<talk>/<request>`: a page that just opened asks for the stored state
 *   or a session's answers; the reply goes back on that same channel.
 *
 * Table layout:
 * - `state#<talk>` / `current`: the latest move.
 * - `votes#<talk>#<session>` / `<checkin>#<client>`: one answer. One partition
 *   per session, so a reloaded screen reads them all with one Query.
 */

export const TALK_LIVE_TALK_IDS: readonly string[] = ["who-teaches-the-developers"];

/** Days an answer is kept, so two events of the same talk can be compared. */
export const TALK_LIVE_VOTE_TTL_DAYS = 400;

const SHARED = `
const TALKS = ${JSON.stringify(TALK_LIVE_TALK_IDS)};
const HEX = '0123456789abcdef';
const ID_CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789';
const LANGS = ['en', 'tr'];

function onlyChars(value, chars, min, max) {
  if (typeof value !== 'string' || value.length < min || value.length > max) return false;
  return value.split('').every((c) => chars.indexOf(c) !== -1);
}

function isInt(value, min, max) {
  return typeof value === 'number' && value % 1 === 0 && value >= min && value <= max;
}

/** The talk id from '/<namespace>/<talk>' (or with one more segment), else null. Wildcards fail. */
function talkOf(ctx, segmentCount) {
  const segments = ctx.info.channel.segments;
  if (segments.length !== segmentCount) return null;
  return TALKS.indexOf(segments[1]) === -1 ? null : segments[1];
}
`;

function stateHandler(): string {
  return `
function validPosition(p) {
  return p !== null && typeof p === 'object'
    && onlyChars(p.session, ID_CHARS, 8, 32)
    && isInt(p.seq, 0, 9007199254740991)
    && isInt(p.slide, 1, 99)
    && isInt(p.step, 0, 19)
    && typeof p.reactionsOn === 'boolean'
    && (p.openCheckin === null || isInt(p.openCheckin, 1, 4))
    && (p.lang === undefined || p.lang === null || LANGS.indexOf(p.lang) !== -1);
}

function cleanPosition(p) {
  // Moves from before the Turkish version have no language: English.
  const lang = LANGS.indexOf(p.lang) === -1 ? 'en' : p.lang;
  return { session: p.session, seq: p.seq, lang: lang, slide: p.slide, step: p.step, reactionsOn: p.reactionsOn, openCheckin: p.openCheckin };
}
`;
}

/** `/slides/<talk>`: published by the signed-in presenter (Cognito). */
export function slidesHandlerCode(tableName: string): string {
  return `import { util, runtime } from '@aws-appsync/utils';
import * as ddb from '@aws-appsync/utils/dynamodb';
${SHARED}${stateHandler()}
const TABLE = '${tableName}';

function checked(ctx) {
  const talk = talkOf(ctx, 2);
  return ctx.events.map((event) => {
    if (talk === null || !validPosition(event.payload)) {
      return { id: event.id, payload: event.payload, error: 'invalid position' };
    }
    return { id: event.id, payload: cleanPosition(event.payload) };
  });
}

export const onPublish = {
  request(ctx) {
    const talk = talkOf(ctx, 2);
    const events = checked(ctx);
    // Moves and heartbeats are both stored, so a page that opens can tell
    // whether anyone is presenting (updatedAt) as well as where the talk is.
    const moves = events.filter((event) => !event.error);
    if (moves.length === 0) return runtime.earlyReturn(events);
    const last = moves[moves.length - 1].payload;
    return ddb.put({
      key: { pk: 'state#' + talk, sk: 'current' },
      item: {
        session: last.session,
        seq: last.seq,
        lang: last.lang,
        slide: last.slide,
        step: last.step,
        reactionsOn: last.reactionsOn,
        openCheckin: last.openCheckin,
        updatedAt: util.time.nowEpochSeconds(),
      },
    });
  },
  response(ctx) {
    if (ctx.error) util.error(ctx.error.message, ctx.error.type);
    return checked(ctx);
  },
};

export function onSubscribe(ctx) {
  if (talkOf(ctx, 2) === null) util.unauthorized();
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
    && onlyChars(a.session, ID_CHARS, 8, 32)
    && isInt(a.checkin, 1, 4)
    && isInt(a.mood, 0, 4)
    && onlyChars(a.client, HEX, 16, 16);
}

function checked(ctx) {
  const talk = talkOf(ctx, 2);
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
    const talk = talkOf(ctx, 2);
    const events = checked(ctx);
    const good = events.filter((event) => !event.error);
    if (good.length === 0) return runtime.earlyReturn(events);
    const expiresAt = util.time.nowEpochSeconds() + VOTE_TTL_SECONDS;
    return ddb.batchPut({
      tables: {
        [TABLE]: good.map((event) => ({
          pk: 'votes#' + talk + '#' + event.payload.session,
          sk: event.payload.checkin + '#' + event.payload.client,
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
  if (talkOf(ctx, 2) === null) util.unauthorized();
}
`;
}

/** `/reactions/<talk>`: the five drawn reactions, broadcast only, never stored. */
export function reactionsHandlerCode(): string {
  return `import { util } from '@aws-appsync/utils';
${SHARED}
const KINDS = ['clap', 'bulb', 'wow', 'ha', 'love'];

export function onPublish(ctx) {
  const talk = talkOf(ctx, 2);
  return ctx.events.map((event) => {
    const kind = event.payload !== null && typeof event.payload === 'object' ? event.payload.kind : null;
    if (talk === null || KINDS.indexOf(kind) === -1) {
      return { id: event.id, payload: event.payload, error: 'invalid reaction' };
    }
    return { id: event.id, payload: { kind: kind } };
  });
}

export function onSubscribe(ctx) {
  if (talkOf(ctx, 2) === null) util.unauthorized();
}
`;
}

/**
 * `/sync/<talk>/<request>`: `{"want": "state"}` returns the stored state row;
 * `{"want": "votes", "session": "<id>"}` returns that session's answers. The
 * page subscribes to its own request channel first, then publishes the request.
 * Everything returned is what the screens already show.
 */
export function syncHandlerCode(tableName: string): string {
  return `import { util, runtime } from '@aws-appsync/utils';
import * as ddb from '@aws-appsync/utils/dynamodb';
${SHARED}${stateHandler()}
const TABLE = '${tableName}';

function requestOk(ctx) {
  const segments = ctx.info.channel.segments;
  return talkOf(ctx, 3) !== null && onlyChars(segments[2], ID_CHARS, 8, 32);
}

function want(ctx) {
  const first = ctx.events[0];
  const p = first ? first.payload : null;
  if (p === null || typeof p !== 'object') return null;
  if (p.want === 'state') return 'state';
  if (p.want === 'votes' && onlyChars(p.session, ID_CHARS, 8, 32)) return 'votes';
  return null;
}

function rejected(ctx, message) {
  return ctx.events.map((event) => ({ id: event.id, payload: event.payload, error: message }));
}

export const onPublish = {
  request(ctx) {
    if (!requestOk(ctx) || ctx.events.length !== 1 || want(ctx) === null) {
      return runtime.earlyReturn(rejected(ctx, 'invalid sync request'));
    }
    const talk = talkOf(ctx, 3);
    if (want(ctx) === 'state') {
      return ddb.get({ key: { pk: 'state#' + talk, sk: 'current' } });
    }
    return ddb.query({
      query: { pk: { eq: 'votes#' + talk + '#' + ctx.events[0].payload.session } },
      limit: 2000,
    });
  },
  response(ctx) {
    if (ctx.error) util.error(ctx.error.message, ctx.error.type);
    const event = ctx.events[0];
    if (want(ctx) === 'state') {
      const item = ctx.result;
      const state = item && validPosition(item) ? cleanPosition(item) : null;
      const updatedAt = item && isInt(item.updatedAt, 0, 9007199254740991) ? item.updatedAt : 0;
      return [{ id: event.id, payload: { want: 'state', state: state, updatedAt: updatedAt, now: util.time.nowEpochSeconds() } }];
    }
    const items = ctx.result && ctx.result.items ? ctx.result.items : [];
    const votes = items.map((item) => [item.sk, item.mood]);
    return [{ id: event.id, payload: { want: 'votes', session: event.payload.session, votes: votes } }];
  },
};

export function onSubscribe(ctx) {
  if (!requestOk(ctx)) util.unauthorized();
}
`;
}
