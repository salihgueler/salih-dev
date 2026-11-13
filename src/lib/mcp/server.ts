/**
 * A stateless, read-only MCP server over Streamable HTTP.
 *
 * Feature: mcp-server
 *
 * `/mcp` answers JSON-RPC requests with a single JSON response: no sessions,
 * no server-sent events, and no server-to-client requests, so any Lambda
 * instance can answer any request. The tools are the same read-only content
 * tools the pages register through WebMCP (`../webmcp/content-tools.ts`).
 * Everything here is pure: the transport and the data loaders are injected.
 */

import { CONTENT_TOOLS, type ContentToolContext } from "../webmcp/content-tools.js";

export const SUPPORTED_PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26"] as const;
export const LATEST_PROTOCOL_VERSION = SUPPORTED_PROTOCOL_VERSIONS[0];

export const SERVER_INFO = {
  name: "salih-dev",
  title: "salih.dev",
  version: "1.0.0",
} as const;

const INSTRUCTIONS =
  "Read-only tools for Salih Güler's public blog posts, talks, speaking events, and speaker kit on salih.dev. Call get_site_overview first to learn the filter values the other tools accept. Link to the canonical salih.dev URLs when you quote content.";

type JsonRpcId = string | number;

type JsonRpcError = Readonly<{ code: number; message: string }>;

export type JsonRpcResponse =
  | Readonly<{ jsonrpc: "2.0"; id: JsonRpcId | null; result: object }>
  | Readonly<{ jsonrpc: "2.0"; id: JsonRpcId | null; error: JsonRpcError }>;

export type McpHttpResult =
  | Readonly<{ status: 200 | 400; body: JsonRpcResponse }>
  | Readonly<{ status: 202 }>;

const PARSE_ERROR = -32700;
const INVALID_REQUEST = -32600;
const METHOD_NOT_FOUND = -32601;
const INVALID_PARAMS = -32602;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isId(value: unknown): value is JsonRpcId {
  return typeof value === "string" || (typeof value === "number" && Number.isInteger(value));
}

function failure(id: JsonRpcId | null, code: number, message: string, status: 200 | 400 = 200): McpHttpResult {
  return { status, body: { jsonrpc: "2.0", id, error: { code, message } } };
}

function success(id: JsonRpcId, result: object): McpHttpResult {
  return { status: 200, body: { jsonrpc: "2.0", id, result } };
}

/** The protocol version to answer `initialize` with (spec: echo it if supported). */
export function negotiateVersion(requested: unknown): string {
  return typeof requested === "string" &&
    (SUPPORTED_PROTOCOL_VERSIONS as readonly string[]).includes(requested)
    ? requested
    : LATEST_PROTOCOL_VERSION;
}

/** True when an `MCP-Protocol-Version` header is absent or names a supported version. */
export function isSupportedVersionHeader(header: string | undefined): boolean {
  return header === undefined || (SUPPORTED_PROTOCOL_VERSIONS as readonly string[]).includes(header);
}

function listTools(): object {
  return {
    tools: CONTENT_TOOLS.map((tool) => ({
      name: tool.name,
      title: tool.title,
      description: tool.description,
      inputSchema: tool.inputSchema,
      annotations: { readOnlyHint: true, openWorldHint: false },
    })),
  };
}

type ToolCallOutcome =
  | Readonly<{ ok: true; result: object }>
  | Readonly<{ ok: false; error: JsonRpcError }>;

async function callTool(params: unknown, context: () => ContentToolContext): Promise<ToolCallOutcome> {
  const invalid = (message: string): ToolCallOutcome => ({
    ok: false,
    error: { code: INVALID_PARAMS, message },
  });
  if (!isRecord(params) || typeof params.name !== "string") {
    return invalid("params.name must be a tool name");
  }
  const tool = CONTENT_TOOLS.find((candidate) => candidate.name === params.name);
  if (tool === undefined) return invalid(`Unknown tool: ${params.name}`);
  const input = params.arguments === undefined ? {} : params.arguments;
  if (!isRecord(input)) return invalid("params.arguments must be an object");

  try {
    const result = await tool.run(input, context());
    return {
      ok: true,
      result: {
        content: [{ type: "text", text: JSON.stringify(result) }],
        structuredContent: result,
        isError: false,
      },
    };
  } catch (error: unknown) {
    // Tool failures are results the model can read, not protocol errors.
    const message = error instanceof Error ? error.message : "Tool failed";
    return { ok: true, result: { content: [{ type: "text", text: message }], isError: true } };
  }
}

/**
 * Handles one POSTed body. Notifications and client responses get `202` with
 * no body; requests get a JSON-RPC response.
 */
export async function handleMcpMessage(
  bodyText: string,
  context: () => ContentToolContext,
): Promise<McpHttpResult> {
  let message: unknown;
  try {
    message = JSON.parse(bodyText);
  } catch {
    return failure(null, PARSE_ERROR, "Parse error", 400);
  }
  if (!isRecord(message) || message.jsonrpc !== "2.0") {
    return failure(null, INVALID_REQUEST, "Expected one JSON-RPC 2.0 message", 400);
  }

  // A notification (no id) or a response to a server request: nothing to answer.
  if (typeof message.method !== "string" || !("id" in message)) {
    return "method" in message || "result" in message || "error" in message
      ? { status: 202 }
      : failure(null, INVALID_REQUEST, "Invalid request", 400);
  }
  if (!isId(message.id)) return failure(null, INVALID_REQUEST, "Invalid id", 400);
  const id = message.id;

  switch (message.method) {
    case "initialize": {
      const params = isRecord(message.params) ? message.params : {};
      return success(id, {
        protocolVersion: negotiateVersion(params.protocolVersion),
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER_INFO,
        instructions: INSTRUCTIONS,
      });
    }
    case "ping":
      return success(id, {});
    case "tools/list":
      return success(id, listTools());
    case "tools/call": {
      const outcome = await callTool(message.params, context);
      return outcome.ok
        ? success(id, outcome.result)
        : failure(id, outcome.error.code, outcome.error.message);
    }
    default:
      return failure(id, METHOD_NOT_FOUND, `Method not found: ${message.method}`);
  }
}
