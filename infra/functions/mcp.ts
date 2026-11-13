/**
 * Lambda handler for the public, read-only MCP server at https://salih.dev/mcp.
 *
 * Feature: mcp-server
 *
 * API Gateway (HTTP API, no authorizer, stage throttling) invokes this
 * function; CloudFront routes `/mcp` to that API. Every tool reads public
 * content only: the baked `/api/webmcp-index.json` and the Markdown alternates
 * of published posts, both fetched from the public site. The function holds no
 * credentials beyond its log permissions and writes nothing.
 */

import type {
  APIGatewayProxyEventV2,
  APIGatewayProxyStructuredResultV2,
} from "aws-lambda";

import type { ContentToolContext, MarkdownResult } from "../../src/lib/webmcp/content-tools.js" with {
  "resolution-mode": "import",
};
import type { SiteIndex } from "../../src/lib/webmcp/site-index.js" with {
  "resolution-mode": "import",
};

const SITE_URL = process.env.SITE_URL ?? "https://salih.dev";
const SITE_ORIGIN = new URL(SITE_URL).origin;
const MAX_BODY_BYTES = 64 * 1024;
const INDEX_TTL_MS = 5 * 60 * 1000;
const FETCH_TIMEOUT_MS = 4000;

let cachedIndex: Readonly<{ index: SiteIndex; loadedAt: number }> | null = null;

function loadServer() {
  return import("../../src/lib/mcp/server.js");
}

async function loadIndex(): Promise<SiteIndex> {
  if (cachedIndex !== null && Date.now() - cachedIndex.loadedAt < INDEX_TTL_MS) {
    return cachedIndex.index;
  }
  const response = await fetch(`${SITE_ORIGIN}/api/webmcp-index.json`, {
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Site index unavailable (${response.status})`);
  const index = (await response.json()) as SiteIndex;
  cachedIndex = { index, loadedAt: Date.now() };
  return index;
}

/** Fetches a post's Markdown alternate, but only from this site's own origin. */
async function fetchMarkdown(markdownUrl: string): Promise<MarkdownResult> {
  let url: URL;
  try {
    url = new URL(markdownUrl);
  } catch {
    return { ok: false, status: 400 };
  }
  if (url.origin !== SITE_ORIGIN || !url.pathname.endsWith(".md")) {
    return { ok: false, status: 400 };
  }
  const response = await fetch(`${SITE_ORIGIN}${url.pathname}`, {
    headers: { Accept: "text/markdown" },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!response.ok) return { ok: false, status: response.status };
  return { ok: true, text: await response.text() };
}

function toolContext(): ContentToolContext {
  return { loadIndex, fetchMarkdown, today: new Date().toISOString().slice(0, 10) };
}

const baseHeaders = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};

function plain(statusCode: number, message: string, extra: Record<string, string> = {}): APIGatewayProxyStructuredResultV2 {
  return {
    statusCode,
    headers: { ...baseHeaders, "Content-Type": "text/plain; charset=utf-8", ...extra },
    body: message,
  };
}

function header(event: APIGatewayProxyEventV2, name: string): string | undefined {
  return event.headers[name.toLowerCase()];
}

export async function handler(
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyStructuredResultV2> {
  const method = event.requestContext.http.method;
  if (method !== "POST") {
    // No server-sent event stream and no sessions to end (Streamable HTTP §GET/DELETE).
    return plain(405, "Method Not Allowed. Send JSON-RPC messages with POST.", { Allow: "POST" });
  }

  const { handleMcpMessage, isSupportedVersionHeader } = await loadServer();
  if (!isSupportedVersionHeader(header(event, "mcp-protocol-version"))) {
    return plain(400, "Unsupported MCP-Protocol-Version");
  }

  const raw = event.body ?? "";
  const body = event.isBase64Encoded ? Buffer.from(raw, "base64").toString("utf8") : raw;
  if (Buffer.byteLength(body, "utf8") > MAX_BODY_BYTES) {
    return plain(413, "Request body too large");
  }

  const result = await handleMcpMessage(body, toolContext);
  if (result.status === 202) {
    return { statusCode: 202, headers: baseHeaders, body: "" };
  }
  return {
    statusCode: result.status,
    headers: { ...baseHeaders, "Content-Type": "application/json" },
    body: JSON.stringify(result.body),
  };
}
