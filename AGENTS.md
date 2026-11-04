# Agent instructions

## Project context

salih.dev is Salih Güler's personal website: an Astro app at the repository
root, served from AWS through CloudFront.

- The Astro app builds to `dist/`.
- The AWS CDK infrastructure is a separate TypeScript package in `infra/`.
- Production runs in the `personal` AWS CLI profile in `us-east-1`.
- The content API is root-only by Salih's decision, with temporary `aws login`
  credentials.
- `CLAUDE.md` is a symlink to this file. Edit `AGENTS.md` only.

## Where to look

Read only the file the task needs:

- Architecture and operations: `README.md`, `DEPLOY.md`,
  `docs/aws-migration.md`, `docs/agent-readiness.md`.
- Original site goals and non-goals: `spec.md`.
- Feature work: `.kiro/specs/<feature>/`. Read `prd.md` for the why, then
  `requirements.md`, `design.md` and `tasks.md`.
- Planning and design questions: the `grill-me` skill in `.kiro/skills/`.
- Parallel review work: the `salih-dev` agent in `.kiro/agents/`, which hands
  tasks to the `spec-reviewer`, `infra-checker` and `content-writer` subagents.
  Blog drafts from `content-writer` go to `drafts/`.
- AWS documentation and account lookups: the AWS MCP server in
  `.kiro/settings/mcp.json`.

## Rules

### Verification

- You MUST run these before you report an app or content change as complete:

  ```sh
  npm test
  npm run check
  npm run build
  npm run verify:build
  ```

- You MUST also run these from `infra/` before you report an infrastructure
  change as complete:

  ```sh
  npm run build
  npm test
  npm run synth
  ```

- Existing tests MUST keep passing.
- DO NOT add unit tests unless Salih asks for them.
- For a long-running dev server, ALWAYS use Astro background mode:

  ```sh
  npm run dev -- --background
  npm run astro -- dev status
  npm run astro -- dev logs
  npm run astro -- dev stop
  ```

### Documentation

- DO NOT create new Markdown documentation unless Salih asks for it. Update the
  existing document instead.

### Content synchronization

- ALWAYS sync DEV articles with `npm run import:dev`.
- NEVER drop the reviewed metadata in `scripts/import-dev.mjs`.
- DEV banner frontmatter MUST use `https://salih.dev/images/blog/...`.
- NEVER commit `public/images/blog/` or `.cache/`. Both are generated and ignored.
- NEVER weaken `scripts/verify-static-build.mjs` to accept DEV image proxies or
  missing machine-readable representations.

### Privacy and observability

- CloudFront analytics MUST stay aggregate. NEVER add these fields to standard
  logging:
  - client IP or forwarded IP
  - cookies
  - query strings
  - user agent
  - full referrer
  - browser or device identifiers
- Analytics storage MUST stay private, TLS-only, SSE-S3 encrypted and on the
  90-day lifecycle. DO NOT change that policy without Salih's approval.
- The Athena dashboard widget MUST stay read-only with no public endpoint, with
  one-hour result reuse and one-week Lambda log retention.
- ALWAYS use service-default metrics and the scheduled Lambda homepage checker.
  DO NOT add paid CloudFront additional metrics or browser canaries.

### AWS deployment safety

- NEVER deploy without Salih's explicit approval. Deployments create billable
  resources.
- ALWAYS verify the account first with
  `aws sts get-caller-identity --profile personal`.
- ALWAYS run CDK diff first with `--profile personal --strict --no-change-set`.
- ALWAYS deploy `SalihDevState` before `SalihDevDelivery`.
- NEVER change the Squarespace nameservers without separate explicit approval
  and a complete DNS inventory.
- NEVER delete production resources or turn off retention protections without
  approval. Retained state and analytics buckets can survive stack deletion.
- Keep the exact root ARN allowlist on the content API. NEVER create a root
  access key or add another content editor without explicit approval.
- Use the AWS MCP server for read-only lookups. NEVER run a mutating AWS call
  through it without Salih's approval.

### Git

- DO NOT commit or push unless Salih asks.
- Keep each commit to one logical purpose and stage only the intended files.
- NEVER skip hooks and NEVER push directly to `main`.
