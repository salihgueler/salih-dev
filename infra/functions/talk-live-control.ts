import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import type {
  APIGatewayProxyEventV2WithIAMAuthorizer,
  APIGatewayProxyResultV2,
} from "aws-lambda";

import { isExpectedEditor, jsonResponse, requestBody } from "./content-api-shared";
import {
  applyControl,
  isLiveTalk,
  parseControl,
  readPublicState,
  type TalkLiveStore,
} from "./talk-live-store";

/**
 * The presenter side of a live talk, on the IAM-authenticated content API.
 * Only the editor principal in CONTENT_ALLOWED_CALLER_ARNS may call it.
 *
 *   POST /v1/talks/live/{talkId}/control
 *     {"type": "position", "slide", "step", "reactionsOn", "openCheckin"}
 *     {"type": "reset"}                        new session, back to slide 1
 *     {"type": "simulate", "checkin", "counts"} rehearsal answers
 *
 * Feature: talk-live (DEPLOY.md section 14).
 *
 * The presenter's laptop works out the next position from the slide list and
 * sends it whole, so this handler only validates and stores it. It answers
 * with the same state the audience polls, so the laptop sees the move at once.
 */

const MAX_BODY_BYTES = 1024;

export type ControlDeps = Readonly<{ store: TalkLiveStore }>;

export async function handleControl(
  event: APIGatewayProxyEventV2WithIAMAuthorizer,
  deps: ControlDeps,
): Promise<APIGatewayProxyResultV2> {
  if (!isExpectedEditor(event)) {
    return jsonResponse(403, { error: "forbidden" });
  }
  const talk = event.pathParameters?.talkId ?? "";
  if (!isLiveTalk(talk)) {
    return jsonResponse(404, { error: "talk_not_found" });
  }
  const raw = requestBody(event);
  if (raw === null || Buffer.byteLength(raw, "utf8") > MAX_BODY_BYTES) {
    return jsonResponse(400, { error: "invalid_command" });
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return jsonResponse(400, { error: "invalid_command" });
  }
  const command = parseControl(parsed);
  if (command === null) {
    return jsonResponse(400, { error: "invalid_command" });
  }
  await applyControl(deps.store, talk, command);
  console.log(JSON.stringify({ action: "talk_live_control", talk, type: command.type }));
  return jsonResponse(200, await readPublicState(deps.store, talk));
}

let dynamoClient: DynamoDBClient | null = null;

export async function handler(
  event: APIGatewayProxyEventV2WithIAMAuthorizer,
): Promise<APIGatewayProxyResultV2> {
  dynamoClient ??= new DynamoDBClient({});
  return handleControl(event, {
    store: {
      client: dynamoClient,
      tableName: process.env.TALK_LIVE_TABLE_NAME ?? "",
      now: () => Math.floor(Date.now() / 1000),
    },
  });
}
