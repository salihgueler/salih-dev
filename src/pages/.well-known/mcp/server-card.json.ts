import type { APIRoute } from "astro";

import { jsonResponse } from "../../../lib/http";
import {
  LATEST_PROTOCOL_VERSION,
  SERVER_INFO,
  SUPPORTED_PROTOCOL_VERSIONS,
} from "../../../lib/mcp/server";
import { CONTENT_TOOLS } from "../../../lib/webmcp/content-tools";

// MCP Server Card (SEP-1649) for the public read-only server at /mcp.
export const GET: APIRoute = () =>
  jsonResponse({
    version: "1.0",
    protocolVersion: LATEST_PROTOCOL_VERSION,
    supportedProtocolVersions: SUPPORTED_PROTOCOL_VERSIONS,
    serverInfo: SERVER_INFO,
    description:
      "Read-only tools for Salih Güler's public blog posts, talks, speaking events, and speaker kit.",
    documentationUrl: "https://salih.dev/llms.txt",
    transport: {
      type: "streamable-http",
      endpoint: "https://salih.dev/mcp",
    },
    capabilities: {
      tools: { listChanged: false },
    },
    authentication: { required: false },
    tools: CONTENT_TOOLS.map((tool) => ({
      name: tool.name,
      title: tool.title,
      description: tool.description,
      annotations: { readOnlyHint: true, openWorldHint: false },
    })),
    resources: [],
    prompts: [],
  });
