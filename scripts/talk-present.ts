/**
 * `npm run talk:present`: the presenter's laptop for a live talk.
 *
 * Feature: talk-live (DEPLOY.md section 14).
 *
 * Serves the built site (`dist/`) on 127.0.0.1 only, and adds two things the
 * public site doesn't have:
 *
 * - `POST /api/live/<talk>/control` signs the move with your AWS credentials
 *   (SigV4) and sends it to the IAM content API, which only accepts the
 *   editor principal. This is the only way the slides move.
 * - The talk pages it serves carry `<meta name="talk-live" content="presenter">`,
 *   so they show Back and Next.
 *
 * `GET /api/live/<talk>/state` is passed through to salih.dev, so the laptop
 * sees the same answers and reactions as the room. Phones never talk to this
 * server: they join on salih.dev.
 *
 *   aws login --profile personal
 *   npm run build
 *   SITE_CONTENT_API="<ContentApiUrl>" npm run talk:present
 *
 * Environment:
 *   SITE_CONTENT_API   the ContentApiUrl stack output (required)
 *   AWS_PROFILE        default "personal"; credentials refresh from `aws login`
 *   TALK_PRESENT_PORT  default 4323 (the address is always 127.0.0.1)
 *   TALK_LIVE_ORIGIN   default https://salih.dev, where state is read from
 */

import { createHash, createHmac } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import path from "node:path";

import { defaultProvider } from "@aws-sdk/credential-provider-node";
import { SignatureV4 } from "@smithy/signature-v4";

import { TALK_BASE, TALK_ID } from "../src/lib/talk-live/slides.ts";

const HOST = "127.0.0.1";
const PORT = Number(process.env.TALK_PRESENT_PORT ?? "4323");
const PROFILE = process.env.AWS_PROFILE ?? "personal";
const LIVE_ORIGIN = (process.env.TALK_LIVE_ORIGIN ?? "https://salih.dev").replace(/\/$/, "");
const CONTENT_API = (process.env.SITE_CONTENT_API ?? "").replace(/\/$/, "");
const DIST = path.resolve(import.meta.dirname, "../dist");
const MAX_CONTROL_BYTES = 1024;
const LIVE_PREFIX = `/api/live/${TALK_ID}/`;
const PRESENTER_META = '<meta name="talk-live" content="presenter">';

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
    return this.secret === undefined
      ? createHash("sha256")
      : createHmac("sha256", toBuffer(this.secret));
  }
}

function fail(message: string): never {
  console.error(`talk:present: ${message}`);
  process.exit(1);
}

function isLoopbackUrl(url: URL): boolean {
  return url.hostname === "127.0.0.1" || url.hostname === "localhost";
}

function checkConfig(): { controlUrl: URL; region: string } {
  if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) fail("TALK_PRESENT_PORT must be 1024 to 65535.");
  if (CONTENT_API === "") {
    fail("Set SITE_CONTENT_API to the ContentApiUrl output of SalihDevDelivery (see DEPLOY.md section 9).");
  }
  let api: URL;
  let live: URL;
  try {
    api = new URL(CONTENT_API);
    live = new URL(LIVE_ORIGIN);
  } catch {
    fail("SITE_CONTENT_API and TALK_LIVE_ORIGIN must be full URLs.");
  }
  // Signed requests leave this machine only over TLS.
  if (api.protocol !== "https:" && !isLoopbackUrl(api)) fail("SITE_CONTENT_API must be https.");
  if (live.protocol !== "https:" && !isLoopbackUrl(live)) fail("TALK_LIVE_ORIGIN must be https.");
  const region = /\.execute-api\.([a-z0-9-]+)\.amazonaws\.com$/.exec(api.hostname)?.[1] ?? "us-east-1";
  return { controlUrl: new URL(`${api.pathname.replace(/\/$/, "")}/v1/talks/live/${TALK_ID}/control`, api), region };
}

const { controlUrl, region } = checkConfig();
const signer = new SignatureV4({
  credentials: defaultProvider({ profile: PROFILE }),
  region,
  service: "execute-api",
  sha256: NodeSha256,
});

/** Signs and sends one control body. The URL is fixed: nothing else gets signed. */
async function sendControl(body: string): Promise<{ status: number; text: string }> {
  const signed = await signer.sign({
    method: "POST",
    protocol: controlUrl.protocol,
    hostname: controlUrl.hostname,
    port: controlUrl.port === "" ? undefined : Number(controlUrl.port),
    path: controlUrl.pathname,
    headers: { host: controlUrl.host, "content-type": "application/json" },
    body,
  });
  const headers: Record<string, string> = {};
  for (const [name, value] of Object.entries(signed.headers)) {
    // fetch sets Host itself, to the same value that was signed.
    if (name.toLowerCase() !== "host") headers[name] = value;
  }
  const response = await fetch(controlUrl, { method: "POST", headers, body });
  return { status: response.status, text: await response.text() };
}

function json(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, {
    "cache-control": "no-store",
    "content-type": "application/json; charset=utf-8",
  });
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

const allowedHosts = new Set([`127.0.0.1:${PORT}`, `localhost:${PORT}`]);
const allowedOrigins = new Set([`http://127.0.0.1:${PORT}`, `http://localhost:${PORT}`]);

/**
 * Only this server's own pages may move the slides. The Host check stops DNS
 * rebinding; the custom header and JSON type force a CORS preflight, which this
 * server never answers, so another site open in the same browser can't post.
 */
function isOwnPage(request: IncomingMessage): boolean {
  const host = request.headers.host ?? "";
  const origin = request.headers.origin;
  return (
    allowedHosts.has(host) &&
    (origin === undefined || allowedOrigins.has(origin)) &&
    request.headers["x-talk-live"] === "1" &&
    (request.headers["content-type"] ?? "").startsWith("application/json")
  );
}

function describe(body: string): string {
  try {
    const command = JSON.parse(body) as Record<string, unknown>;
    if (command.type === "position") {
      const open = command.openCheckin === null ? "" : `, check-in ${String(command.openCheckin)} open`;
      return `slide ${String(command.slide)} step ${Number(command.step) + 1}${open}${command.reactionsOn === true ? "" : ", reactions off"}`;
    }
    return String(command.type);
  } catch {
    return "unknown";
  }
}

async function handleControl(request: IncomingMessage, response: ServerResponse): Promise<void> {
  if (!isOwnPage(request)) {
    json(response, 403, { error: "forbidden" });
    return;
  }
  const raw = await readBody(request, MAX_CONTROL_BYTES);
  let parsed: unknown;
  try {
    parsed = raw === null ? null : JSON.parse(raw);
  } catch {
    parsed = null;
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    json(response, 400, { error: "invalid_command" });
    return;
  }
  const body = JSON.stringify(parsed);
  try {
    const result = await sendControl(body);
    const time = new Date().toLocaleTimeString();
    if (result.status === 200) {
      console.log(`${time}  ${describe(body)}`);
    } else {
      console.error(`${time}  ${describe(body)} failed: HTTP ${result.status} ${result.text.slice(0, 200)}`);
    }
    response.writeHead(result.status, {
      "cache-control": "no-store",
      "content-type": "application/json; charset=utf-8",
    });
    response.end(result.text);
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    console.error(`control failed: ${message}`);
    // The usual cause on stage: the `aws login` session expired.
    json(response, 502, { error: "signing_failed", message: `${message}. Run aws login --profile ${PROFILE}.` });
  }
}

async function handleState(response: ServerResponse): Promise<void> {
  try {
    const upstream = await fetch(`${LIVE_ORIGIN}${LIVE_PREFIX}state`, { cache: "no-store" });
    response.writeHead(upstream.status, {
      "cache-control": "no-store",
      "content-type": upstream.headers.get("content-type") ?? "application/json; charset=utf-8",
    });
    response.end(await upstream.text());
  } catch {
    json(response, 502, { error: "live_origin_unreachable" });
  }
}

async function serveFile(pathname: string, response: ServerResponse): Promise<void> {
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
        // Tell the talk pages they are on the presenter's laptop.
        if (type.startsWith("text/html") && candidate.startsWith(path.join(DIST, TALK_BASE))) {
          file = Buffer.from(file.toString("utf8").replace("</head>", `${PRESENTER_META}</head>`), "utf8");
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
}

const server = createServer((request, response) => {
  const url = new URL(request.url ?? "/", `http://${HOST}:${PORT}`);
  const method = request.method ?? "GET";
  const route = url.pathname.startsWith(LIVE_PREFIX) ? url.pathname.slice(LIVE_PREFIX.length) : null;

  const done = (work: Promise<void>): void => {
    work.catch((error: unknown) => {
      console.error(error);
      if (!response.headersSent) json(response, 500, { error: "internal" });
    });
  };

  if (route === "state" && method === "GET") {
    done(handleState(response));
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

async function main(): Promise<void> {
  try {
    await stat(path.join(DIST, `.${TALK_BASE}index.html`));
  } catch {
    fail("No built talk pages in dist/. Run `npm run build` first.");
  }

  // Check the signature on the real route with a command the handler rejects
  // as invalid. 400 means "you may move the slides"; nothing changes.
  try {
    const probe = await sendControl(JSON.stringify({ type: "check" }));
    if (probe.status === 403) fail(`The content API refused these credentials (profile ${PROFILE}). It only accepts the editor principal.`);
    if (probe.status !== 400) fail(`Unexpected answer from the content API: HTTP ${probe.status} ${probe.text.slice(0, 200)}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    fail(`Couldn't sign a request with profile ${PROFILE}: ${message}. Run aws login --profile ${PROFILE}.`);
  }

  server.listen(PORT, HOST, () => {
    const base = `http://${HOST}:${PORT}${TALK_BASE}`;
    console.log(`Presenting ${TALK_ID}. Signed in with profile ${PROFILE}; slide moves go to ${controlUrl.host}.`);
    console.log("");
    console.log(`  Screen     ${base}`);
    console.log(`  Presenter  ${base}present/`);
    console.log(`  Clicker    ${base}clicker/`);
    console.log(`  Phones     ${LIVE_ORIGIN}${TALK_BASE}join/`);
    console.log("");
    console.log("Listening on 127.0.0.1 only. Ctrl+C to stop.");
  });
}

void main();
