# Agent readiness deployment notes

The application exposes its locally verifiable readiness state at:

- `/.well-known/agent-readiness.json`
- `/api/catalog.json`
- `/llms.txt` and `/llms-full.txt`
- canonical content routes through `Accept: text/markdown`

## DNS-AID

The state stack publishes three discovery records in the Route 53 zone:

- `_index._agents.salih.dev` SVCB `1 salih.dev. alpn="h3,h2" port=443`, the
  organization index entry point. Agents read the list itself from
  `/.well-known/ai-catalog.json`.
- `_mcp._agents.salih.dev` SVCB `1 salih.dev. alpn="mcp,h3,h2" port=443`, the
  public MCP server. Its card is `/.well-known/mcp/server-card.json`, and its
  endpoint is `https://salih.dev/mcp`.
- `_catalog._agents.salih.dev` TXT `url=https://salih.dev/.well-known/ai-catalog.json`,
  the ARD pointer to the capability manifest.

The CDK SVCB construct supports only registered SvcParamKeys, so the records
carry no experimental `keyNNNNN` parameters.

The zone is signed with DNSSEC by a Route 53 key-signing key backed by a
retained KMS key. Signing protects nothing until the DS record is published at
the registrar. See DEPLOY.md, section 15.

## Discovery documents

- `/.well-known/api-catalog`: RFC 9727 linkset. The file has no extension, so
  the viewer-request function skips the index rewrite for that exact path, and
  the viewer-response function sets `application/linkset+json`.
- `/.well-known/ai-catalog.json`: ARD manifest, served with
  `Access-Control-Allow-Origin: *`. `robots.txt` has an `Agentmap` line for it
  and every page has `<link rel="ai-catalog">`.
- `/.well-known/mcp/server-card.json`: MCP Server Card for the server at `/mcp`.
- Every canonical page, including `/`, sends RFC 8288 `Link` headers for
  `canonical`, `alternate`, `api-catalog`, `service-desc` (OpenAPI) and
  `service-doc` (`/llms.txt`).

OAuth and OIDC discovery documents and `auth.md` are not published. No API on
the site accepts OAuth tokens: public content needs no authentication, and the
content API uses IAM (SigV4) for Salih's own tooling only.

## Talks representations

`/talks/` uses the same representation pair as the site's other canonical pages,
and both outputs are generated from one validated published snapshot, so a
record change is reflected in both or in neither:

- `dist/talks/index.html` is the canonical HTML archive.
- `dist/talks/index.md` is its Markdown alternate, advertised by the layout
  through the `/talks/` → `/talks/index.md` mapping in `src/lib/discovery.ts`.
- `/talks/` appears exactly once in `/sitemap.xml`, `/llms.txt`, and
  `/llms-full.txt`, always as the canonical trailing-slash URL.
- Published slide decks are served from
  `https://salih.dev/talks/slides/<file>.pdf`.

In development, `src/middleware.ts` negotiates the pair through that shared
discovery mapping, so Talks needs no route-specific middleware branch. In
production the CloudFront functions in `infra/lib/edge-functions.ts` own the
contract:

- clean `/talks` and `/talks/` requests rewrite to `/talks/index.html`;
- an explicit `text/markdown` preference rewrites to `/talks/index.md` before
  cache lookup, keeping the two representations in separate cache objects;
- an HTML preference keeps the HTML representation;
- successful `/talks/index.html` and `/talks/index.md` responses advertise
  `<https://salih.dev/talks/>; rel="canonical"; type="text/html"` and
  `<https://salih.dev/talks/index.md>; rel="alternate"; type="text/markdown"`
  alongside `Vary: Accept` and the catalog service description.

Repository-authored records under `src/content/talks/` and API-authored records
materialized under `src/content/talks/api/` enter the same validated snapshot.
API decks are materialized only beneath `public/talks/slides/api/`; both generated
namespaces are cleared and rebuilt from the approved record/deck caches before
each publisher validation pass. Missing approved decks are excluded, and no
materialization changes a repository-authored record or Git-tracked slide.

Canonical identity and slide-path conflicts fail the build with both sources
named. Repository content is authoritative when it participates, so remediation
removes or conditionally replaces the API-authored record rather than changing
repository content through the API. Metadata, PDF, and static verification use
the same strict rules for both sources.

A talk record that fails build validation fails site generation, leaves the
stored API state unchanged, and leaves the previously published static pages
live. The live Talks routes are rendered on request from the API records in the
content bucket with the same validators; a record that fails there falls back
to the baked page during the `renderFromBackend` rollout, and afterwards returns
an uncached 502 while CloudFront keeps serving the last good page.
The source mechanism does not change the public contract: HTML and Markdown,
sitemap, LLM indexes, and slide URLs still agree or publish nothing. While the
collection is empty, both representations publish the approved empty archive.

## Hosting headers

The runtime already emits these application headers:

```text
Content-Signal: search=yes, ai-input=yes, ai-train=no
Vary: Accept
Link: <...md>; rel="alternate"; type="text/markdown"
```

The selected host or CDN must preserve them and include `Accept` in its cache
key. It must not cache a Markdown response as the HTML representation.

Web Bot Auth, OAuth, and commerce protocols remain unavailable until real
cryptographic, identity, or transaction services exist. Their discovery routes
return RFC 9457 Problem Details with HTTP 501.
