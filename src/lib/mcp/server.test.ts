import assert from "node:assert/strict";
import test from "node:test";

import type { ContentToolContext } from "../webmcp/content-tools.ts";
import { CONTENT_TOOLS } from "../webmcp/content-tools.ts";
import type { SiteIndex } from "../webmcp/site-index.ts";
import {
  handleMcpMessage,
  isSupportedVersionHeader,
  LATEST_PROTOCOL_VERSION,
  type JsonRpcResponse,
  type McpHttpResult,
} from "./server.ts";

const emptyIndex = {
  version: 2,
  site: { name: "salih.dev", url: "https://salih.dev" },
  posts: [],
  talks: [],
  events: [],
} as unknown as SiteIndex;

function context(): ContentToolContext {
  return {
    loadIndex: async () => emptyIndex,
    fetchMarkdown: async () => ({ ok: false, status: 404 }),
    today: "2026-11-13",
  };
}

async function call(message: object | string): Promise<McpHttpResult> {
  return handleMcpMessage(typeof message === "string" ? message : JSON.stringify(message), context);
}

function body(result: McpHttpResult): JsonRpcResponse {
  assert.notEqual(result.status, 202);
  if (result.status === 202) throw new Error("expected a body");
  return result.body;
}

test("initialize echoes a supported protocol version and names the server", async () => {
  const response = body(
    await call({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18" } }),
  );
  assert.ok("result" in response);
  assert.deepEqual((response.result as { protocolVersion: string }).protocolVersion, "2025-06-18");
  assert.deepEqual((response.result as { serverInfo: { name: string } }).serverInfo.name, "salih-dev");
});

test("initialize answers an unknown version with the latest one", async () => {
  const response = body(
    await call({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "1999-01-01" } }),
  );
  assert.ok("result" in response);
  assert.equal((response.result as { protocolVersion: string }).protocolVersion, LATEST_PROTOCOL_VERSION);
});

test("notifications are accepted with 202 and no body", async () => {
  const result = await call({ jsonrpc: "2.0", method: "notifications/initialized" });
  assert.equal(result.status, 202);
});

test("tools/list returns every shared content tool as read-only", async () => {
  const response = body(await call({ jsonrpc: "2.0", id: "a", method: "tools/list" }));
  assert.ok("result" in response);
  const tools = (response.result as { tools: { name: string; annotations: { readOnlyHint: boolean } }[] }).tools;
  assert.deepEqual(tools.map((tool) => tool.name), CONTENT_TOOLS.map((tool) => tool.name));
  assert.ok(tools.every((tool) => tool.annotations.readOnlyHint));
});

test("tools/call runs a tool and returns text and structured content", async () => {
  const response = body(
    await call({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "list_blog_posts", arguments: {} } }),
  );
  assert.ok("result" in response);
  const result = response.result as { isError: boolean; structuredContent: { count: number } };
  assert.equal(result.isError, false);
  assert.equal(result.structuredContent.count, 0);
});

test("a failing tool is a tool error, not a protocol error", async () => {
  const response = body(
    await call({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "search_site", arguments: {} } }),
  );
  assert.ok("result" in response);
  assert.equal((response.result as { isError: boolean }).isError, true);
});

test("unknown tools and methods are JSON-RPC errors", async () => {
  const unknownTool = body(
    await call({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "delete_everything" } }),
  );
  assert.ok("error" in unknownTool);
  assert.equal(unknownTool.error.code, -32602);

  const unknownMethod = body(await call({ jsonrpc: "2.0", id: 5, method: "resources/list" }));
  assert.ok("error" in unknownMethod);
  assert.equal(unknownMethod.error.code, -32601);
});

test("malformed bodies and batches are rejected with 400", async () => {
  assert.equal((await call("{not json")).status, 400);
  assert.equal((await call("[]")).status, 400);
  assert.equal((await call({ id: 1, method: "ping" })).status, 400);
});

test("the protocol version header must be absent or supported", () => {
  assert.equal(isSupportedVersionHeader(undefined), true);
  assert.equal(isSupportedVersionHeader("2025-06-18"), true);
  assert.equal(isSupportedVersionHeader("2024-11-05"), false);
});
