import { randomUUID } from "node:crypto";

import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import type {
  APIGatewayProxyEventV2,
  APIGatewayProxyStructuredResultV2,
} from "aws-lambda";

import { bodyText, vidFromEvent, type PublicApiEvent } from "./public-api-shared";
import {
  isLiveTalk,
  parseAnswer,
  parseReaction,
  readPublicState,
  recordAnswer,
  recordReaction,
  type TalkLiveStore,
} from "./talk-live-store";

/**
 * The audience side of a live talk, behind CloudFront at `/api/live/*`:
 *
 *   GET  /api/live/<talk>/state    where the talk is, answer counts, recent reactions
 *   POST /api/live/<talk>/answer   {"checkin": 1-4, "mood": 0-4}
 *   POST /api/live/<talk>/react    {"kind": "clap" | "bulb" | "wow" | "ha" | "love"}
 *
 * Feature: talk-live (DEPLOY.md section 14).
 *
 * Reached through a Lambda Function URL behind Origin Access Control, like the
 * readers and comments APIs, so the page and the API share one origin and need
 * no CORS. The state is the same for every visitor and CloudFront caches it for
 * one second, so a full room polling costs about one call per second here.
 *
 * Phones open the join page straight from a QR code, which is a static page
 * that never set a `vid`. A POST without one gets a fresh `vid` cookie, the
 * same cookie the rest of the site uses. The GET never sets a cookie, because
 * its response is shared through the cache.
 *
 * Moving the slides is not here: it is on the IAM content API
 * (talk-live-control.ts).
 */

const PATH = /^\/api\/live\/([a-z0-9]+(?:-[a-z0-9]+)*)\/(state|answer|react)$/;
const MAX_BODY_BYTES = 64;
const VID_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

export type TalkLiveDeps = Readonly<{
  store: TalkLiveStore;
  newVid: () => string;
}>;

type Json = Readonly<Record<string, unknown>>;

function respond(
  status: number,
  body: Json,
  options: Readonly<{ cache?: boolean; setVid?: string | null }> = {},
): APIGatewayProxyStructuredResultV2 {
  return {
    statusCode: status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      // One second at the edge for the shared state; nothing else is cached.
      "cache-control": options.cache === true ? "public, max-age=0, s-maxage=1" : "no-store",
    },
    ...(options.setVid
      ? {
          cookies: [
            `vid=${options.setVid}; Max-Age=${VID_MAX_AGE_SECONDS}; Path=/; Secure; HttpOnly; SameSite=Lax`,
          ],
        }
      : {}),
    body: JSON.stringify(body),
  };
}

/** One structured log line per request. Never the `vid`. */
function log(outcome: string, talk: string | null, route: string | null): void {
  console.log(JSON.stringify({ outcome, talk, route }));
}

function parseBody(event: PublicApiEvent): unknown {
  const raw = bodyText(event);
  if (raw === "" || Buffer.byteLength(raw, "utf8") > MAX_BODY_BYTES) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

export async function handleTalkLive(
  event: PublicApiEvent,
  deps: TalkLiveDeps,
): Promise<APIGatewayProxyStructuredResultV2> {
  const match = PATH.exec(event.rawPath);
  const talk = match?.[1] ?? null;
  const route = match?.[2] ?? null;
  if (talk === null || route === null || !isLiveTalk(talk)) {
    log("not_found", null, null);
    return respond(404, { message: "not found" });
  }
  const method = event.requestContext.http.method;

  try {
    if (route === "state") {
      if (method !== "GET" && method !== "HEAD") return respond(405, { message: "method not allowed" });
      return respond(200, await readPublicState(deps.store, talk), { cache: true });
    }

    if (method !== "POST") return respond(405, { message: "method not allowed" });
    const existing = vidFromEvent(event);
    const vid = existing ?? deps.newVid();
    const setVid = existing === null ? vid : null;
    const body = parseBody(event);

    if (route === "answer") {
      const answer = parseAnswer(body);
      if (answer === null) {
        log("bad_request", talk, route);
        return respond(400, { message: "bad request" });
      }
      const outcome = await recordAnswer(deps.store, talk, vid, answer.checkin, answer.mood);
      log(outcome, talk, route);
      return outcome === "recorded"
        ? respond(200, { status: "recorded", ...answer }, { setVid })
        : respond(409, { message: "check-in closed" }, { setVid });
    }

    const kind = parseReaction(body);
    if (kind === null) {
      log("bad_request", talk, route);
      return respond(400, { message: "bad request" });
    }
    const outcome = await recordReaction(deps.store, talk, vid, kind);
    log(outcome, talk, route);
    switch (outcome) {
      case "recorded":
        return respond(202, { status: "recorded" }, { setVid });
      case "too_soon":
        return respond(429, { message: "too soon" }, { setVid });
      case "closed":
        return respond(409, { message: "reactions closed" }, { setVid });
    }
  } catch (error) {
    log("store_error", talk, route);
    console.error(error);
    return respond(500, { message: "live state unavailable" });
  }
}

let dynamoClient: DynamoDBClient | null = null;

export async function handler(
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyStructuredResultV2> {
  dynamoClient ??= new DynamoDBClient({});
  return handleTalkLive(event, {
    store: {
      client: dynamoClient,
      tableName: process.env.TALK_LIVE_TABLE_NAME ?? "",
      now: () => Math.floor(Date.now() / 1000),
    },
    newVid: randomUUID,
  });
}
