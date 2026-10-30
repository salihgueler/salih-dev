/**
 * `npm run talk:present`: the presenter's laptop for a live talk.
 *
 * Feature: talk-live (DEPLOY.md section 14).
 *
 * Phones join on salih.dev and talk to the talk's AppSync Event API. This
 * server is the one place that can move the slides:
 *
 * - It serves the built site (`dist/`) on 127.0.0.1 only. The talk pages it
 *   serves are marked as the presenter's, so they show Back and Next.
 * - `POST /api/live/<talk>/control` (from those pages only) changes where the
 *   talk is, saves it in the `TalkLive` table, and publishes it to
 *   `/slides/<talk>`, signed with your AWS credentials. Publishing there needs
 *   IAM, so nothing else can move the slides.
 * - It publishes the position again every 3 seconds, so a phone that joins late
 *   catches up.
 * - `GET /api/live/<talk>/snapshot` returns the position and this session's
 *   stored answers, so a reloaded screen shows every answer again.
 *
 *   aws login --profile personal
 *   npm run build
 *   npm run talk:present
 *
 * The AppSync endpoint, API key and table come from the SalihDevDelivery stack
 * outputs. Environment:
 *   AWS_PROFILE        default "personal"; credentials refresh from `aws login`
 *   TALK_PRESENT_PORT  default 4323 (the address is always 127.0.0.1)
 *   TALK_LIVE_HTTP_URL, TALK_LIVE_REALTIME_URL, TALK_LIVE_API_KEY,
 *   TALK_LIVE_TABLE    use another Event API instead of the stack outputs
 *   TALK_LIVE_DYNAMODB_ENDPOINT  a local DynamoDB for testing (loopback only)
 */

import { createHash, createHmac, randomBytes } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import path from "node:path";

import { CloudFormationClient, DescribeStacksCommand } from "@aws-sdk/client-cloudformation";
import {
  DynamoDBClient,
  GetItemCommand,
  PutItemCommand,
  QueryCommand,
  type AttributeValue,
} from "@aws-sdk/client-dynamodb";
import { defaultProvider } from "@aws-sdk/credential-provider-node";
import { SignatureV4 } from "@smithy/signature-v4";

import { SLIDES, TALK_BASE, TALK_ID, stepCount } from "../src/lib/talk-live/slides.ts";

const HOST = "127.0.0.1";
const PORT = Number(process.env.TALK_PRESENT_PORT ?? "4323");
const PROFILE = process.env.AWS_PROFILE ?? "personal";
const REGION = "us-east-1";
const STACK = "SalihDevDelivery";
const DIST = path.resolve(import.meta.dirname, "../dist");
const API_PREFIX = `/api/live/${TALK_ID}/`;
const HEARTBEAT_MS = 3000;
const MAX_CONTROL_BYTES = 4096;
const MAX_SIMULATED = 200;

const CONTENT_TYPES: Readonly<Record<string, string>> = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".xml": "application/xml; charset=utf-8",
};

type Checkin = 1 | 2 | 3 | 4;
type Mood = 0 | 1 | 2 | 3 | 4;
const CHECKINS: readonly Checkin[] = [1, 2, 3, 4];

type Position = {
  session: string;
  seq: number;
  slide: number;
  step: number;
  reactionsOn: boolean;
  openCheckin: Checkin | null;
};

type LiveConfig = Readonly<{ http: string; realtime: string; apiKey: string; table: string }>;

type SourceData = string | ArrayBuffer | ArrayBufferView;
type Digest = ReturnType<typeof createHash> | ReturnType<typeof createHmac>;

function toBuffer(data: SourceData): Buffer {
  if (typeof data === "string") return Buffer.from(data, "utf8");
  if (data instanceof ArrayBuffer) return Buffer.from(data);
  return Buffer.from(data.buffer, data.byteOffset, data.byteLength);
}

/** SHA-256 and HMAC-SHA-256 for the signer, from node:crypto. */
class NodeSha256 {
  private readonly secret: SourceData | undefined;
  private hash: Digest;

  constructor(secret?: SourceData) {
    this.secret = secret;
    this.hash = this.create();
  }

  update(data: SourceData): void {
    this.hash.update(toBuffer(data));
  }

  digest(): Promise<Uint8Array> {
    return Promise.resolve(new Uint8Array(this.hash.digest()));
  }

  reset(): void {
    this.hash = this.create();
  }

  private create(): Digest {
    return this.secret === undefined ? createHash("sha256") : createHmac("sha256", toBuffer(this.secret));
  }
}

function fail(message: string): never {
  console.error(`talk:present: ${message}`);
  process.exit(1);
}

const credentials = defaultProvider({ profile: PROFILE });
/** For a local test table (DynamoDB Local). Loopback only, so it can't redirect real writes elsewhere. */
const dynamoEndpoint = process.env.TALK_LIVE_DYNAMODB_ENDPOINT ?? "";
if (dynamoEndpoint !== "" && !/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(dynamoEndpoint)) {
  fail("TALK_LIVE_DYNAMODB_ENDPOINT must be a loopback http://127.0.0.1:<port> address.");
}
const dynamo = new DynamoDBClient({
  region: REGION,
  credentials,
  ...(dynamoEndpoint === "" ? {} : { endpoint: dynamoEndpoint }),
});

/** The live config: environment overrides, else the stack outputs. */
async function loadConfig(): Promise<LiveConfig> {
  const fromEnv = {
    http: process.env.TALK_LIVE_HTTP_URL ?? "",
    realtime: process.env.TALK_LIVE_REALTIME_URL ?? "",
    apiKey: process.env.TALK_LIVE_API_KEY ?? "",
    table: process.env.TALK_LIVE_TABLE ?? "",
  };
  if (Object.values(fromEnv).every((value) => value !== "")) return fromEnv;
  const cloudformation = new CloudFormationClient({ region: REGION, credentials });
  const result = await cloudformation.send(new DescribeStacksCommand({ StackName: STACK }));
  const outputs = new Map((result.Stacks?.[0]?.Outputs ?? []).map((o) => [o.OutputKey ?? "", o.OutputValue ?? ""]));
  const config = {
    http: outputs.get("TalkLiveHttpUrl") ?? "",
    realtime: outputs.get("TalkLiveRealtimeUrl") ?? "",
    apiKey: outputs.get("TalkLiveApiKey") ?? "",
    table: outputs.get("TalkLiveTableName") ?? "",
  };
  if (Object.values(config).some((value) => value === "")) {
    fail(`${STACK} has no live talk outputs. Deploy the stack first (DEPLOY.md section 14).`);
  }
  return config;
}

function isLocal(url: URL): boolean {
  return url.hostname === "127.0.0.1" || url.hostname === "localhost";
}

function newSession(): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  return Array.from(randomBytes(12), (byte) => chars[byte % chars.length]).join("");
}

function newClientId(): string {
  return randomBytes(8).toString("hex");
}

function stateKey(): Record<string, AttributeValue> {
  return { pk: { S: `state#${TALK_ID}` }, sk: { S: "current" } };
}

async function loadPosition(config: LiveConfig): Promise<Position | null> {
  const result = await dynamo.send(
    new GetItemCommand({ TableName: config.table, Key: stateKey(), ConsistentRead: true }),
  );
  const item = result.Item;
  if (!item) return null;
  const open = Number(item.openCheckin?.N);
  const position: Position = {
    session: item.session?.S ?? "",
    seq: Number(item.seq?.N ?? "0"),
    slide: Number(item.slide?.N ?? "1"),
    step: Number(item.step?.N ?? "0"),
    reactionsOn: item.reactionsOn?.BOOL ?? true,
    openCheckin: CHECKINS.includes(open as Checkin) ? (open as Checkin) : null,
  };
  return /^[a-z0-9]{8,32}$/.test(position.session) ? position : null;
}

async function savePosition(config: LiveConfig, position: Position): Promise<void> {
  await dynamo.send(
    new PutItemCommand({
      TableName: config.table,
      Item: {
        ...stateKey(),
        session: { S: position.session },
        seq: { N: String(position.seq) },
        slide: { N: String(position.slide) },
        step: { N: String(position.step) },
        reactionsOn: { BOOL: position.reactionsOn },
        openCheckin: position.openCheckin === null ? { NULL: true } : { N: String(position.openCheckin) },
        updatedAt: { N: String(Math.floor(Date.now() / 1000)) },
      },
    }),
  );
}

async function loadVotes(config: LiveConfig, session: string): Promise<Record<string, Record<string, Mood>>> {
  const votes: Record<string, Record<string, Mood>> = {};
  await Promise.all(
    CHECKINS.map(async (checkin) => {
      const answers: Record<string, Mood> = {};
      let start: Record<string, AttributeValue> | undefined;
      do {
        const page = await dynamo.send(
          new QueryCommand({
            TableName: config.table,
            KeyConditionExpression: "pk = :pk",
            ExpressionAttributeValues: { ":pk": { S: `vote#${TALK_ID}#${session}#${checkin}` } },
            ExclusiveStartKey: start,
          }),
        );
        for (const item of page.Items ?? []) {
          const mood = Number(item.mood?.N);
          const client = item.sk?.S;
          if (client && [0, 1, 2, 3, 4].includes(mood)) answers[client] = mood as Mood;
        }
        start = page.LastEvaluatedKey;
      } while (start);
      votes[String(checkin)] = answers;
    }),
  );
  return votes;
}

/** Publishes to the Event API's HTTP endpoint. `auth` picks IAM (signed) or the API key. */
async function publish(
  config: LiveConfig,
  signer: SignatureV4,
  channel: string,
  payloads: readonly unknown[],
  auth: "iam" | "apiKey",
): Promise<void> {
  const url = new URL(config.http);
  const body = JSON.stringify({ channel, events: payloads.map((p) => JSON.stringify(p)) });
  let headers: Record<string, string> = { host: url.host, "content-type": "application/json" };
  if (auth === "apiKey") {
    headers["x-api-key"] = config.apiKey;
  } else {
    const signed = await signer.sign({
      method: "POST",
      protocol: url.protocol,
      hostname: url.hostname,
      port: url.port === "" ? undefined : Number(url.port),
      path: url.pathname,
      headers,
      body,
    });
    headers = { ...signed.headers };
  }
  // fetch sets Host itself, to the same value that was signed.
  delete headers.host;
  const response = await fetch(url, { method: "POST", headers, body });
  const text = await response.text();
  if (!response.ok) throw new Error(`AppSync answered HTTP ${response.status}: ${text.slice(0, 200)}`);
  const parsed = JSON.parse(text) as { failed?: { message?: string }[] };
  if ((parsed.failed ?? []).length > 0) {
    throw new Error(`AppSync rejected the event: ${parsed.failed?.[0]?.message ?? "unknown"}`);
  }
}

function json(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { "cache-control": "no-store", "content-type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(body));
}

async function readBody(request: IncomingMessage, limit: number): Promise<string | null> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    const buffer = chunk instanceof Buffer ? chunk : Buffer.from(String(chunk));
    size += buffer.byteLength;
    if (size > limit) return null;
    chunks.push(buffer);
  }
  return Buffer.concat(chunks).toString("utf8");
}

function escapeAttribute(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

async function main(): Promise<void> {
  if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) fail("TALK_PRESENT_PORT must be 1024 to 65535.");
  try {
    await stat(path.join(DIST, `.${TALK_BASE}index.html`));
  } catch {
    fail("No built talk pages in dist/. Run `npm run build` first.");
  }

  let config: LiveConfig;
  try {
    config = await loadConfig();
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    fail(`Couldn't read the ${STACK} outputs with profile ${PROFILE}: ${message}. Run aws login --profile ${PROFILE}.`);
  }
  const httpUrl = new URL(config.http);
  if (httpUrl.protocol !== "https:" && !isLocal(httpUrl)) fail("The AppSync HTTP URL must be https.");
  const region = /\.appsync-api\.([a-z0-9-]+)\.amazonaws\.com$/.exec(httpUrl.hostname)?.[1] ?? REGION;
  const signer = new SignatureV4({ credentials, region, service: "appsync", sha256: NodeSha256 });

  let position: Position = (await loadPosition(config)) ?? {
    session: newSession(),
    seq: Date.now(),
    slide: 1,
    step: 0,
    reactionsOn: true,
    openCheckin: null,
  };
  const slidesChannel = `/slides/${TALK_ID}`;

  // Check that this identity may publish before opening the server. This is a
  // real publish of the current position, so phones already connected see it.
  try {
    await publish(config, signer, slidesChannel, [position], "iam");
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    fail(`Couldn't publish to ${slidesChannel} with profile ${PROFILE}: ${message}. Run aws login --profile ${PROFILE}.`);
  }
  await savePosition(config, position);

  let changes: Promise<void> = Promise.resolve();
  /** Moves run one at a time, in the order they arrived. */
  const change = (next: Omit<Position, "seq">): Promise<Position> => {
    const run = changes.then(async () => {
      const moved: Position = { ...next, seq: Math.max(position.seq + 1, Date.now()) };
      await savePosition(config, moved);
      position = moved;
      await publish(config, signer, slidesChannel, [moved], "iam");
      return moved;
    });
    changes = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  };

  const heartbeat = setInterval(() => {
    void changes.then(() => publish(config, signer, slidesChannel, [position], "iam")).catch((error: unknown) => {
      const message = error instanceof Error ? error.message : "unknown error";
      console.error(`${new Date().toLocaleTimeString()}  heartbeat failed: ${message}`);
    });
  }, HEARTBEAT_MS);

  const presenterMeta =
    '<meta name="talk-live" content="presenter">' +
    `<meta name="talk-live-config" content="${escapeAttribute(
      JSON.stringify({ http: config.http, realtime: config.realtime, apiKey: config.apiKey }),
    )}">`;

  const allowedHosts = new Set([`127.0.0.1:${PORT}`, `localhost:${PORT}`]);
  const allowedOrigins = new Set([`http://127.0.0.1:${PORT}`, `http://localhost:${PORT}`]);
  /**
   * Only this server's own pages may move the slides. The Host check stops DNS
   * rebinding; the custom header and JSON type force a CORS preflight, which
   * this server never answers, so another site open in the browser can't post.
   */
  const isOwnPage = (request: IncomingMessage): boolean => {
    const origin = request.headers.origin;
    return (
      allowedHosts.has(request.headers.host ?? "") &&
      (origin === undefined || allowedOrigins.has(origin)) &&
      request.headers["x-talk-live"] === "1" &&
      (request.headers["content-type"] ?? "").startsWith("application/json")
    );
  };

  const handleControl = async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    if (!isOwnPage(request)) {
      json(response, 403, { error: "forbidden" });
      return;
    }
    const raw = await readBody(request, MAX_CONTROL_BYTES);
    let command: Record<string, unknown> | null = null;
    try {
      const parsed: unknown = raw === null ? null : JSON.parse(raw);
      if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) command = parsed as Record<string, unknown>;
    } catch {
      command = null;
    }
    const time = new Date().toLocaleTimeString();
    try {
      switch (command?.type) {
        case "position": {
          const slide = Number(command.slide);
          const step = Number(command.step);
          const open = command.openCheckin;
          const valid =
            Number.isInteger(slide) && slide >= 1 && slide <= SLIDES.length &&
            Number.isInteger(step) && step >= 0 && step < stepCount(slide) &&
            typeof command.reactionsOn === "boolean" &&
            (open === null || CHECKINS.includes(open as Checkin));
          if (!valid) {
            json(response, 400, { error: "invalid_command" });
            return;
          }
          const moved = await change({
            session: position.session,
            slide,
            step,
            reactionsOn: command.reactionsOn as boolean,
            openCheckin: (open as Checkin | null) ?? null,
          });
          const checkin = moved.openCheckin === null ? "" : `, check-in ${moved.openCheckin} open`;
          console.log(`${time}  slide ${moved.slide} step ${moved.step + 1}${checkin}${moved.reactionsOn ? "" : ", reactions off"}`);
          json(response, 200, { position: moved });
          return;
        }
        case "reset": {
          const moved = await change({ session: newSession(), slide: 1, step: 0, reactionsOn: true, openCheckin: null });
          console.log(`${time}  reset: new session ${moved.session}`);
          json(response, 200, { position: moved, votes: {} });
          return;
        }
        case "simulate": {
          const checkin = command.checkin;
          const moods = command.moods;
          if (
            !CHECKINS.includes(checkin as Checkin) ||
            !Array.isArray(moods) ||
            moods.length > MAX_SIMULATED ||
            !moods.every((m) => [0, 1, 2, 3, 4].includes(m as number))
          ) {
            json(response, 400, { error: "invalid_command" });
            return;
          }
          // The same path a phone takes: AppSync stores them and the screens count them.
          const answers = (moods as Mood[]).map((mood) => ({
            session: position.session,
            checkin,
            mood,
            client: newClientId(),
          }));
          for (let i = 0; i < answers.length; i += 5) {
            await publish(config, signer, `/answers/${TALK_ID}`, answers.slice(i, i + 5), "apiKey");
          }
          console.log(`${time}  simulated ${answers.length} answers for check-in ${String(checkin)}`);
          json(response, 200, { position });
          return;
        }
        default:
          json(response, 400, { error: "invalid_command" });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "unknown error";
      console.error(`${time}  ${String(command?.type)} failed: ${message}`);
      // The usual cause on stage: the `aws login` session expired.
      json(response, 502, { error: "publish_failed", message: `${message}. Run aws login --profile ${PROFILE}.` });
    }
  };

  const serveFile = async (pathname: string, response: ServerResponse): Promise<void> => {
    let decoded: string;
    try {
      decoded = decodeURIComponent(pathname);
    } catch {
      decoded = "/";
    }
    const target = path.resolve(DIST, `.${decoded}`);
    if (target !== DIST && !target.startsWith(`${DIST}${path.sep}`)) {
      response.writeHead(404).end();
      return;
    }
    for (const candidate of [target, path.join(target, "index.html")]) {
      try {
        if ((await stat(candidate)).isFile()) {
          const type = CONTENT_TYPES[path.extname(candidate).toLowerCase()] ?? "application/octet-stream";
          let file = await readFile(candidate);
          // Mark the talk pages as the presenter's, with this server's live config.
          if (type.startsWith("text/html") && candidate.startsWith(path.join(DIST, TALK_BASE))) {
            const html = file
              .toString("utf8")
              .replace(/<meta name="talk-live-config"[^>]*>/, "")
              .replace("</head>", `${presenterMeta}</head>`);
            file = Buffer.from(html, "utf8");
          }
          response.writeHead(200, { "content-type": type, "cache-control": "no-cache" });
          response.end(file);
          return;
        }
      } catch {
        // Try the next candidate.
      }
    }
    try {
      const notFound = await readFile(path.join(DIST, "404.html"));
      response.writeHead(404, { "content-type": "text/html; charset=utf-8" });
      response.end(notFound);
    } catch {
      response.writeHead(404).end();
    }
  };

  const server = createServer((request, response) => {
    const url = new URL(request.url ?? "/", `http://${HOST}:${PORT}`);
    const method = request.method ?? "GET";
    const route = url.pathname.startsWith(API_PREFIX) ? url.pathname.slice(API_PREFIX.length) : null;
    const done = (work: Promise<void>): void => {
      work.catch((error: unknown) => {
        console.error(error);
        if (!response.headersSent) json(response, 500, { error: "internal" });
      });
    };
    if (route === "snapshot" && method === "GET") {
      done(
        (async () => {
          await changes;
          json(response, 200, { position, votes: await loadVotes(config, position.session) });
        })(),
      );
    } else if (route === "control" && method === "POST") {
      done(handleControl(request, response));
    } else if (url.pathname.startsWith("/api/")) {
      json(response, 404, { error: "not_found" });
    } else if (method === "GET" || method === "HEAD") {
      done(serveFile(url.pathname, response));
    } else {
      json(response, 405, { error: "method_not_allowed" });
    }
  });

  const stop = (): void => {
    clearInterval(heartbeat);
    server.close();
    process.exit(0);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);

  server.listen(PORT, HOST, () => {
    const base = `http://${HOST}:${PORT}${TALK_BASE}`;
    console.log(`Presenting ${TALK_ID} with profile ${PROFILE}. Session ${position.session}, slide ${position.slide}.`);
    console.log("");
    console.log(`  Screen     ${base}`);
    console.log(`  Presenter  ${base}present/`);
    console.log(`  Clicker    ${base}clicker/`);
    console.log(`  Phones     https://salih.dev${TALK_BASE}join/`);
    console.log("");
    console.log("Listening on 127.0.0.1 only. Ctrl+C to stop.");
  });
}

void main();
