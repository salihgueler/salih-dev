# PRD: Talk upload endpoint

## Problem

To add a talk today, I commit a record and a PDF to the repository and wait for a build. A commit for every talk is slow, and a slide deck of several megabytes does not belong in Git history.

## Who it is for

- Me, as the only person who can add or change talks.
- Visitors, who get the slides sooner after a talk.

## What it must do

- Let me add a talk through the existing content API, with the same sign-in I already use for location and event updates.
- Accept a PDF deck alone, or a deck together with the full talk details, in one request.
- Accept decks up to 25 MB.
- Check every uploaded PDF before it can go live: it must be a real PDF, open without a password and have at least one page.
- Hold talk details sent through the API to the same rules as talks in the repository.
- Choose file names and storage locations itself, never from what the caller sends.
- Stop with a clear error when the API and the repository describe the same talk. The repository record wins.
- Let me replace or remove an uploaded talk, with a version check so I do not overwrite a newer change by mistake.
- Log what happened without storing PDF content, IP addresses or other visitor data.

## Non-goals

- No new editor identities, no login page and no public upload form.
- No weaker validation path. An uploaded talk passes the same checks as a committed one.
- No talk content. This feature adds the way to upload.
- No production deploy or DNS change without my separate approval.

## Success measures

- I can publish a talk without opening the repository.
- An invalid PDF is rejected at upload with a message that names the failed check.
- No request without my signed credentials changes anything.
- The time from upload to live talk is under {{MINUTES}} minutes.

## Open questions

- Some talks are web decks with no PDF. Does the endpoint accept a presentation URL in place of a deck?
