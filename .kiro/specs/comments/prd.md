# PRD: Comments

## Problem

Readers have no way to reply under a post. Any discussion happens somewhere else, and the next reader of the post never sees it. I want readers to reply under the post. I also must not wake up to spam or abuse on my own site.

## Who it is for

- Readers who want to ask a question, add a correction or share their own experience under a post.
- Later readers, who get those answers and corrections in one place.
- Me, as the only moderator.

## What it must do

- Show approved comments under each post, oldest first.
- Let anyone send a comment without an account. The name is optional and falls back to "Anonymous".
- Limit a comment to 2000 characters and two links.
- Show nothing a visitor sends until I approve it, and tell the sender that.
- Notify me when a comment is waiting.
- Let me list, approve, reject and remove comments with my existing editor sign-in.
- Keep moderation working when comments are switched off for readers.
- Block simple spam: a hidden honeypot field and at most three comments per visitor per hour.
- Display comments as plain text, never as HTML.
- Never store IP addresses or the visitor cookie.
- Sit behind its own feature flag, separate from reader counts, and roll back on errors.
- Tell commenters, under the form, that comments are read first and shown publicly with the name.

## Non-goals

- No accounts, likes, threads or replies to comments.
- No automatic publishing. Every comment waits for me.
- No moderation page on the public site.

## Success measures

- No comment reaches the page without my approval.
- Spam that reaches my moderation queue stays under {{SPAM_PER_WEEK}} items a week.
- I review a waiting comment within {{HOURS}} hours of the notification.
- {{N}} posts get at least one approved comment in the first {{MONTHS}} months.

## Open questions

- The site has no privacy page yet. What does it say, and how does a commenter ask for removal under GDPR?
- How do I moderate: from the CLI, from a small editor tool or through an agent?
