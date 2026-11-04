# PRD: Reader counts

## Problem

When I publish a post, I have no sign on the page that anyone reads it. A reader also has no sign that other people are on the same post. I want a small, live signal on each post that makes reading feel less lonely, without turning the site into an analytics tool.

## Who it is for

- Readers, who see that other people are reading the same post.
- Me, as the author, for a quick look at what people read.

## What it must do

- Show one line under the post details, for example "3 reading now · 128 read so far".
- "Reading now" counts open tabs on that post in the last 75 seconds.
- "Read so far" counts each visitor once per post.
- Refresh the numbers every 30 seconds while the tab is visible.
- Hide the line when the counter fails. A broken counter never breaks the post.
- Count only real posts, so nobody can create counters for made-up pages.
- Never store the visitor cookie or the IP address, and never let rows be joined across posts.
- Sit behind its own feature flag, so I can turn it on for one visitor, then for a share of visitors, and turn it off at once.

## Non-goals

- No analytics dashboard, no referrers and no per-visitor history.
- No real-time push service. Polling every 30 seconds is enough at this traffic.
- No counters on pages other than blog posts.

## Success measures

- The counter runs for {{DAYS}} days at full rollout without one rollback.
- Page render times do not get slower after the counter is on. The counter shares a Lambda concurrency limit of 10 with page renders.
- I can turn the counter off in under {{MINUTES}} minutes with a flag change and no deploy.

## Open questions

- Do I need a consent notice? The hashed rows are pseudonymous data tied to a cookie, the same question as in the A/B post.
- Do I raise the Lambda concurrency quota before a wide rollout?
- A script can inflate "reading now" by minting cookies. Is that acceptable for a fun signal?
