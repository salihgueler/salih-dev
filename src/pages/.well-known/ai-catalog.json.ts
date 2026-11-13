import type { APIRoute } from "astro";

import { jsonResponse } from "../../lib/http";

// Agentic Resource Discovery (ARD) manifest in the ai-catalog data model.
// `specVersion` is the ai-catalog data model version. Each entry has exactly
// one of `url` or `data`. CloudFront adds `Access-Control-Allow-Origin: *`.
const ORIGIN = "https://salih.dev";
const ID = "urn:air:salih.dev";

export const GET: APIRoute = () =>
  jsonResponse({
    specVersion: "1.0",
    host: {
      displayName: "salih.dev",
      identifier: ORIGIN,
      url: ORIGIN,
    },
    entries: [
      {
        identifier: `${ID}:server:content`,
        displayName: "salih.dev MCP server",
        description:
          "Read-only MCP tools for Salih Güler's blog posts, talks, speaking events, and speaker kit.",
        type: "application/mcp-server-card+json",
        url: `${ORIGIN}/.well-known/mcp/server-card.json`,
        representativeQueries: [
          "what has Salih Güler written about Flutter",
          "list Salih Güler's upcoming conference talks",
          "get a speaker bio for Salih Güler",
          "find a blog post about AWS Amplify",
        ],
      },
      {
        identifier: `${ID}:webmcp:content`,
        displayName: "salih.dev WebMCP tools",
        description:
          "The same read-only tools, registered in the browser on every salih.dev page.",
        type: "application/json",
        url: `${ORIGIN}/.well-known/webmcp.json`,
        representativeQueries: [
          "search salih.dev from the open page",
          "filter the talks page by topic",
        ],
      },
      {
        identifier: `${ID}:openapi:content`,
        displayName: "salih.dev public content API",
        description: "OpenAPI description of the public, read-only discovery documents.",
        type: "application/openapi+json",
        url: `${ORIGIN}/api/openapi.json`,
        representativeQueries: [
          "read the salih.dev content index",
          "get the full salih.dev Markdown corpus",
        ],
      },
      {
        identifier: `${ID}:skill:read-salih-dev`,
        displayName: "Read salih.dev",
        description: "Agent skill for reading and citing public posts through Markdown.",
        type: "text/markdown",
        url: `${ORIGIN}/skills/read-salih-dev/SKILL.md`,
        representativeQueries: [
          "how to cite a salih.dev blog post",
          "get a salih.dev post as Markdown",
        ],
      },
      {
        identifier: `${ID}:guide:llms`,
        displayName: "salih.dev site guide for agents",
        description: "Concise llms.txt guide to the site's content and machine-readable routes.",
        type: "text/plain",
        url: `${ORIGIN}/llms.txt`,
        representativeQueries: [
          "what is on salih.dev",
          "who is Salih Güler",
        ],
      },
    ],
  });
