import { createHash } from "node:crypto";

import {
  ConditionalCheckFailedException,
  DynamoDBClient,
  GetItemCommand,
  QueryCommand,
  UpdateItemCommand,
  type AttributeValue,
} from "@aws-sdk/client-dynamodb";

/**
 * Live talk state: the slide on screen, check-in answers and reactions.
 *
 * Feature: talk-live (the talk slides under /talks/<talk>/, see DEPLOY.md
 * section 14).
 *
 * One table (`TalkLive` in the state stack):
 *
 * - `talk#<id>` / `state`: where the talk is (session, slide, step, reactions
 *   on, open check-in). Only the presenter writes it, through the IAM content
 *   API.
 * - `talk#<id>` / `tally#<session>#<checkin>`: answer counts, `m0` to `m4`.
 * - `talk#<id>` / `react#<epoch second>`: reaction counts for that second.
 * - `visitor#<h>` / `vote#<talk>#<session>#<checkin>`: one visitor's answer, so
 *   changing an answer moves one count instead of adding one.
 * - `visitor#<h>` / `react#<talk>`: the visitor's reaction cooldown.
 *
 * `h = sha256(vid + ":" + talk)`, so the table never stores the `vid`. Visitor
 * rows get their own partition, so a full room answering at once doesn't
 * write to one partition.
 *
 * Counts change with plain atomic ADDs, not transactions: hundreds of answers
 * in a few seconds on one tally item would cancel each other as transaction
 * conflicts. The vote row is updated first and returns the old answer, so each
 * request moves exactly its own count.
 *
 * Reset starts a new session instead of deleting rows. Old tallies and votes
 * are never read again, and TTL removes them.
 */

/** Talks with a live session. Anything else is a 404. */
export const LIVE_TALK_IDS: readonly string[] = ["who-teaches-the-developers"];

/** Answers and reactions are accepted until this long after the presenter's last move. */
export const LIVE_WINDOW_SECONDS = 4 * 60 * 60;

/** The state response carries reactions from this many recent seconds. */
export const REACTION_WINDOW_SECONDS = 6;

/** One reaction per visitor per this many seconds. The phone waits 3. */
export const REACTION_COOLDOWN_SECONDS = 2;

const VOTE_TTL_SECONDS = 30 * 24 * 60 * 60;
const SHORT_TTL_SECONDS = 60 * 60;

export type Mood = 0 | 1 | 2 | 3 | 4;
export type Checkin = 1 | 2 | 3 | 4;
export type ReactionKind = "clap" | "bulb" | "wow" | "ha" | "love";

export const MOODS: readonly Mood[] = [0, 1, 2, 3, 4];
export const CHECKINS: readonly Checkin[] = [1, 2, 3, 4];
export const REACTION_KINDS: readonly ReactionKind[] = ["clap", "bulb", "wow", "ha", "love"];

export type Tally = readonly [number, number, number, number, number];

export type ReactionBucket = Readonly<{
  /** Epoch second the reactions arrived in. */
  at: number;
  kind: ReactionKind;
  count: number;
}>;

export type Position = Readonly<{
  slide: number;
  step: number;
  reactionsOn: boolean;
  openCheckin: Checkin | null;
}>;

/** What every screen and phone reads. The same for everyone, so it caches. */
export type PublicState = Readonly<{
  version: 1;
  talk: string;
  session: number;
  /** Whether the presenter moved within the live window. */
  live: boolean;
  slide: number;
  step: number;
  reactionsOn: boolean;
  openCheckin: Checkin | null;
  tallies: Readonly<Record<"1" | "2" | "3" | "4", Tally>>;
  reactions: readonly ReactionBucket[];
  /** Server time in epoch seconds. */
  now: number;
}>;

export type ControlCommand =
  | Readonly<{ type: "position" } & Position>
  | Readonly<{ type: "reset" }>
  | Readonly<{ type: "simulate"; checkin: Checkin; counts: Tally }>;

export type TalkLiveStore = Readonly<{
  client: Pick<DynamoDBClient, "send">;
  tableName: string;
  /** Current time in epoch seconds. */
  now: () => number;
}>;

type StateRow = Position & Readonly<{ session: number; updatedAt: number }>;

const INITIAL_ROW: StateRow = {
  session: 1,
  slide: 1,
  step: 0,
  reactionsOn: true,
  openCheckin: null,
  updatedAt: 0,
};

const MAX_SLIDE = 99;
const MAX_STEP = 19;
const MAX_SIMULATED_PER_MOOD = 200;

export function isLiveTalk(talk: string): boolean {
  return LIVE_TALK_IDS.includes(talk);
}

/** The per-talk visitor hash. Never store or log the `vid` itself. */
export function visitorHash(vid: string, talk: string): string {
  return createHash("sha256").update(`${vid}:${talk}`).digest("hex");
}

function talkKey(talk: string): string {
  return `talk#${talk}`;
}

/** Fixed width, so string order is time order in a range query. */
function secondKey(epochSeconds: number): string {
  return `react#${String(epochSeconds).padStart(12, "0")}`;
}

function isMood(value: unknown): value is Mood {
  return MOODS.includes(value as Mood);
}

function isCheckin(value: unknown): value is Checkin {
  return CHECKINS.includes(value as Checkin);
}

export function isReactionKind(value: unknown): value is ReactionKind {
  return REACTION_KINDS.includes(value as ReactionKind);
}

function isIntIn(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
}

function num(attribute: AttributeValue | undefined, fallback: number): number {
  const parsed = Number(attribute?.N);
  return attribute?.N !== undefined && Number.isFinite(parsed) ? parsed : fallback;
}

/** `{"checkin": 1-4, "mood": 0-4}` or null. */
export function parseAnswer(raw: unknown): { checkin: Checkin; mood: Mood } | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
  const { checkin, mood } = raw as { checkin?: unknown; mood?: unknown };
  return isCheckin(checkin) && isMood(mood) ? { checkin, mood } : null;
}

/** `{"kind": "clap" | ...}` or null. */
export function parseReaction(raw: unknown): ReactionKind | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
  const { kind } = raw as { kind?: unknown };
  return isReactionKind(kind) ? kind : null;
}

/** A presenter command, validated field by field, or null. */
export function parseControl(raw: unknown): ControlCommand | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
  const fields = raw as Record<string, unknown>;
  switch (fields.type) {
    case "position": {
      const { slide, step, reactionsOn, openCheckin } = fields;
      if (!isIntIn(slide, 1, MAX_SLIDE) || !isIntIn(step, 0, MAX_STEP)) return null;
      if (typeof reactionsOn !== "boolean") return null;
      if (openCheckin !== null && !isCheckin(openCheckin)) return null;
      return { type: "position", slide, step, reactionsOn, openCheckin };
    }
    case "reset":
      return { type: "reset" };
    case "simulate": {
      const { checkin, counts } = fields;
      if (!isCheckin(checkin) || !Array.isArray(counts) || counts.length !== MOODS.length) {
        return null;
      }
      if (!counts.every((count) => isIntIn(count, 0, MAX_SIMULATED_PER_MOOD))) return null;
      const [a, b, c, d, e] = counts as number[];
      return { type: "simulate", checkin, counts: [a ?? 0, b ?? 0, c ?? 0, d ?? 0, e ?? 0] };
    }
    default:
      return null;
  }
}

export function isLive(row: Pick<StateRow, "updatedAt">, now: number): boolean {
  return row.updatedAt > 0 && now - row.updatedAt <= LIVE_WINDOW_SECONDS;
}

async function readStateRow(store: TalkLiveStore, talk: string): Promise<StateRow> {
  const result = await store.client.send(
    new GetItemCommand({
      TableName: store.tableName,
      Key: { pk: { S: talkKey(talk) }, sk: { S: "state" } },
      ConsistentRead: true,
    }),
  );
  const item = result.Item;
  if (item === undefined) return INITIAL_ROW;
  const open = num(item.openCheckin, 0);
  return {
    session: num(item.session, INITIAL_ROW.session),
    slide: num(item.slide, INITIAL_ROW.slide),
    step: num(item.step, INITIAL_ROW.step),
    reactionsOn: item.reactionsOn?.BOOL ?? INITIAL_ROW.reactionsOn,
    openCheckin: isCheckin(open) ? open : null,
    updatedAt: num(item.updatedAt, 0),
  };
}

async function readTallies(
  store: TalkLiveStore,
  talk: string,
  session: number,
): Promise<PublicState["tallies"]> {
  const result = await store.client.send(
    new QueryCommand({
      TableName: store.tableName,
      KeyConditionExpression: "pk = :pk AND begins_with(sk, :prefix)",
      ExpressionAttributeValues: {
        ":pk": { S: talkKey(talk) },
        ":prefix": { S: `tally#${session}#` },
      },
    }),
  );
  const empty: Tally = [0, 0, 0, 0, 0];
  const tallies: Record<"1" | "2" | "3" | "4", Tally> = { 1: empty, 2: empty, 3: empty, 4: empty };
  for (const item of result.Items ?? []) {
    const checkin = Number(item.sk?.S?.split("#")[2]);
    if (!isCheckin(checkin)) continue;
    tallies[String(checkin) as "1" | "2" | "3" | "4"] = [
      Math.max(0, num(item.m0, 0)),
      Math.max(0, num(item.m1, 0)),
      Math.max(0, num(item.m2, 0)),
      Math.max(0, num(item.m3, 0)),
      Math.max(0, num(item.m4, 0)),
    ];
  }
  return tallies;
}

async function readReactions(
  store: TalkLiveStore,
  talk: string,
  now: number,
): Promise<ReactionBucket[]> {
  const result = await store.client.send(
    new QueryCommand({
      TableName: store.tableName,
      KeyConditionExpression: "pk = :pk AND sk BETWEEN :from AND :to",
      ExpressionAttributeValues: {
        ":pk": { S: talkKey(talk) },
        ":from": { S: secondKey(now - REACTION_WINDOW_SECONDS) },
        ":to": { S: secondKey(now) },
      },
    }),
  );
  const buckets: ReactionBucket[] = [];
  for (const item of result.Items ?? []) {
    const at = Number(item.sk?.S?.slice("react#".length));
    if (!Number.isInteger(at)) continue;
    for (const kind of REACTION_KINDS) {
      const count = num(item[kind], 0);
      if (count > 0) buckets.push({ at, kind, count });
    }
  }
  return buckets;
}

/** The state every screen and phone polls. */
export async function readPublicState(store: TalkLiveStore, talk: string): Promise<PublicState> {
  const row = await readStateRow(store, talk);
  const now = store.now();
  const [tallies, reactions] = await Promise.all([
    readTallies(store, talk, row.session),
    readReactions(store, talk, now),
  ]);
  return {
    version: 1,
    talk,
    session: row.session,
    live: isLive(row, now),
    slide: row.slide,
    step: row.step,
    reactionsOn: row.reactionsOn,
    openCheckin: row.openCheckin,
    tallies,
    reactions,
    now,
  };
}

export type AnswerOutcome = "recorded" | "closed";

/**
 * Records one visitor's answer to the open check-in. Answering again with a
 * different face moves their one count; the same face again changes nothing.
 */
export async function recordAnswer(
  store: TalkLiveStore,
  talk: string,
  vid: string,
  checkin: Checkin,
  mood: Mood,
): Promise<AnswerOutcome> {
  const row = await readStateRow(store, talk);
  const now = store.now();
  if (!isLive(row, now) || row.openCheckin !== checkin) return "closed";

  let previous: Mood | null;
  try {
    const result = await store.client.send(
      new UpdateItemCommand({
        TableName: store.tableName,
        Key: {
          pk: { S: `visitor#${visitorHash(vid, talk)}` },
          sk: { S: `vote#${talk}#${row.session}#${checkin}` },
        },
        UpdateExpression: "SET mood = :mood, expiresAt = :exp",
        ConditionExpression: "attribute_not_exists(mood) OR mood <> :mood",
        ExpressionAttributeValues: {
          ":mood": { N: String(mood) },
          ":exp": { N: String(now + VOTE_TTL_SECONDS) },
        },
        ReturnValues: "UPDATED_OLD",
      }),
    );
    const old = num(result.Attributes?.mood, -1);
    previous = isMood(old) ? old : null;
  } catch (error) {
    // The same face again: already counted.
    if (error instanceof ConditionalCheckFailedException) return "recorded";
    throw error;
  }

  const names: Record<string, string> = { "#new": `m${mood}` };
  const values: Record<string, AttributeValue> = {
    ":one": { N: "1" },
    ":exp": { N: String(now + VOTE_TTL_SECONDS) },
  };
  let add = "#new :one";
  if (previous !== null) {
    names["#old"] = `m${previous}`;
    values[":minus"] = { N: "-1" };
    add += ", #old :minus";
  }
  await store.client.send(
    new UpdateItemCommand({
      TableName: store.tableName,
      Key: { pk: { S: talkKey(talk) }, sk: { S: `tally#${row.session}#${checkin}` } },
      UpdateExpression: `ADD ${add} SET expiresAt = :exp`,
      ExpressionAttributeNames: names,
      ExpressionAttributeValues: values,
    }),
  );
  return "recorded";
}

export type ReactionOutcome = "recorded" | "closed" | "too_soon";

/** Counts one reaction in the current second, at most one per visitor per cooldown. */
export async function recordReaction(
  store: TalkLiveStore,
  talk: string,
  vid: string,
  kind: ReactionKind,
): Promise<ReactionOutcome> {
  const row = await readStateRow(store, talk);
  const now = store.now();
  if (!isLive(row, now) || !row.reactionsOn) return "closed";

  try {
    await store.client.send(
      new UpdateItemCommand({
        TableName: store.tableName,
        Key: {
          pk: { S: `visitor#${visitorHash(vid, talk)}` },
          sk: { S: `react#${talk}` },
        },
        UpdateExpression: "SET #ready = :ready, expiresAt = :exp",
        ConditionExpression: "attribute_not_exists(#ready) OR #ready <= :now",
        ExpressionAttributeNames: { "#ready": "readyAt" },
        ExpressionAttributeValues: {
          ":ready": { N: String(now + REACTION_COOLDOWN_SECONDS) },
          ":now": { N: String(now) },
          ":exp": { N: String(now + SHORT_TTL_SECONDS) },
        },
      }),
    );
  } catch (error) {
    if (error instanceof ConditionalCheckFailedException) return "too_soon";
    throw error;
  }

  await store.client.send(
    new UpdateItemCommand({
      TableName: store.tableName,
      Key: { pk: { S: talkKey(talk) }, sk: { S: secondKey(now) } },
      UpdateExpression: "ADD #kind :one SET expiresAt = :exp",
      ExpressionAttributeNames: { "#kind": kind },
      ExpressionAttributeValues: {
        ":one": { N: "1" },
        ":exp": { N: String(now + SHORT_TTL_SECONDS) },
      },
    }),
  );
  return "recorded";
}

/** Applies one presenter command. Only the IAM content API calls this. */
export async function applyControl(
  store: TalkLiveStore,
  talk: string,
  command: ControlCommand,
): Promise<void> {
  const now = store.now();
  const key = { pk: { S: talkKey(talk) }, sk: { S: "state" } };
  switch (command.type) {
    case "position":
      await store.client.send(
        new UpdateItemCommand({
          TableName: store.tableName,
          Key: key,
          UpdateExpression:
            "SET slide = :slide, step = :step, reactionsOn = :reactions, openCheckin = :open, " +
            "updatedAt = :now, #session = if_not_exists(#session, :one)",
          ExpressionAttributeNames: { "#session": "session" },
          ExpressionAttributeValues: {
            ":slide": { N: String(command.slide) },
            ":step": { N: String(command.step) },
            ":reactions": { BOOL: command.reactionsOn },
            ":open": command.openCheckin === null ? { NULL: true } : { N: String(command.openCheckin) },
            ":now": { N: String(now) },
            ":one": { N: "1" },
          },
        }),
      );
      return;
    case "reset":
      // A new session: old answers stay in the table, unread, until TTL.
      await store.client.send(
        new UpdateItemCommand({
          TableName: store.tableName,
          Key: key,
          UpdateExpression:
            "SET slide = :slide, step = :step, reactionsOn = :reactions, openCheckin = :open, " +
            "updatedAt = :now ADD #session :one",
          ExpressionAttributeNames: { "#session": "session" },
          ExpressionAttributeValues: {
            ":slide": { N: "1" },
            ":step": { N: "0" },
            ":reactions": { BOOL: true },
            ":open": { NULL: true },
            ":now": { N: String(now) },
            ":one": { N: "1" },
          },
        }),
      );
      return;
    case "simulate": {
      // Rehearsal only: adds made-up answers straight to the tally.
      const row = await readStateRow(store, talk);
      const names: Record<string, string> = {};
      const values: Record<string, AttributeValue> = {
        ":exp": { N: String(now + VOTE_TTL_SECONDS) },
      };
      const parts: string[] = [];
      command.counts.forEach((count, mood) => {
        names[`#m${mood}`] = `m${mood}`;
        values[`:c${mood}`] = { N: String(count) };
        parts.push(`#m${mood} :c${mood}`);
      });
      await store.client.send(
        new UpdateItemCommand({
          TableName: store.tableName,
          Key: { pk: { S: talkKey(talk) }, sk: { S: `tally#${row.session}#${command.checkin}` } },
          UpdateExpression: `ADD ${parts.join(", ")} SET expiresAt = :exp`,
          ExpressionAttributeNames: names,
          ExpressionAttributeValues: values,
        }),
      );
      return;
    }
  }
}
