# Agent readiness deployment notes

The application exposes its locally verifiable readiness state at:

- `/.well-known/agent-readiness.json`
- `/api/catalog.json`
- `/llms.txt` and `/llms-full.txt`
- canonical content routes through `Accept: text/markdown`

## DNS-AID

DNS-AID remains marked unavailable because the discovery convention and TXT
owner name have not been finalized. DNS and Route 53 are outside this
deployment. Do not publish a DNS-AID record until the user separately requests
domain work and the current specification has been confirmed.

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
