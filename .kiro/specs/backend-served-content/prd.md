# PRD: Backend-served content

## Problem

Every content change on salih.dev starts a full site build. When I update my location, add an event, upload a talk or import a new DEV post, I wait about {{BUILD_MINUTES}} minutes for the publisher to test, build and sync the whole site. A one-line location change costs the same as a redesign, and a failed build for an unrelated reason blocks my content.

## Who it is for

- Me, as the author who wants a change to appear right away.
- Visitors, who see current content: where I am now, my next events and my newest posts.
- AI agents and crawlers, which must get the same HTML, Markdown and structured data as before.

## What it must do

- Show content changes on the live site within seconds, with no build.
- Cover every page that shows stored content: the home page, `/talks/`, the blog index, every post, the category and tag pages, RSS, the sitemap and `llms.txt`.
- Keep pages identical to the old static ones: the same markup, the same Markdown, the same headers and the same links.
- Keep the content in the server response, so a client that runs no JavaScript reads everything.
- Keep fixed pages (About, Contact, 404, skills and the API catalog) static.
- Use only read access to content from the public side.
- Keep serving the last good page when the backend has a short outage.
- Reach visitors in steps behind a feature flag, starting with one visitor, and roll back without a deploy.

## Non-goals

- No new datastore. Content stays in the existing content bucket.
- No change to how I write content or to the content API's sign-in.
- No new content. This feature changes how pages are served.

## Success measures

- A location or event update is visible on the live site in under {{SECONDS}} seconds.
- Content writes start zero publisher builds after the rollout finishes.
- A side-by-side comparison of old and new pages finds no difference for the same content.
- The flag rollout reaches 100% of visitors with no rollback caused by render errors.

## Open questions

- What is an acceptable stale window when the backend fails? The spec allows a bounded one but I set the number.
- What does the request-time path cost per month at my traffic, compared to {{CURRENT_MONTHLY_COST}}?
