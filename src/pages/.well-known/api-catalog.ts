import type { APIRoute } from "astro";

import { jsonResponse } from "../../lib/http";

// RFC 9727 API catalog, an RFC 9264 linkset. The file has no extension, so
// the CloudFront viewer-response function sets its media type
// (application/linkset+json) in production.
const ORIGIN = "https://salih.dev";

export const GET: APIRoute = () =>
  jsonResponse(
    {
      linkset: [
        {
          anchor: `${ORIGIN}/api/`,
          "service-desc": [
            { href: `${ORIGIN}/api/openapi.json`, type: "application/openapi+json" },
          ],
          "service-doc": [{ href: `${ORIGIN}/llms.txt`, type: "text/plain" }],
          status: [{ href: `${ORIGIN}/.well-known/agent-readiness.json`, type: "application/json" }],
        },
        {
          anchor: `${ORIGIN}/mcp`,
          "service-desc": [
            { href: `${ORIGIN}/.well-known/mcp/server-card.json`, type: "application/json" },
          ],
          "service-doc": [{ href: `${ORIGIN}/llms.txt`, type: "text/plain" }],
        },
      ],
    },
    {
      headers: {
        "Content-Type":
          'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"',
      },
    },
  );
