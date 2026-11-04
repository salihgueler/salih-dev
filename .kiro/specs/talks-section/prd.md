# PRD: Talks section

## Problem

I speak at conferences and community events, but salih.dev has no place for those talks. The home page mentions talks in prose and has no page behind it. After a talk, people ask for the slides and the recording, and I have no single page to send them to. Today {{HOW_I_SHARE_SLIDES_TODAY}}.

## Who it is for

- Attendees who want the slides or the video after a talk.
- Event organizers who check what I have spoken about before they invite me.
- AI agents and crawlers that read the site through its Markdown alternates and discovery files.
- Me, as the author who keeps the archive current.

## What it must do

- Give every public page one "Talks" link in the main navigation that opens `/talks/`.
- List every published talk, newest first, with the title, event name, date, location, a link to the event website and its event-type tags.
- Let visitors filter the list by event type (conference, meetup, workshop and others), with an "All talks" option.
- Give every talk one link that opens its PDF slides from salih.dev.
- Show the recording inline when a talk has one, without sending the visitor to another page.
- Link to the source code on GitHub when a talk has a repository.
- Work with a keyboard and a screen reader, and on screens from 320 to 2560 pixels wide.
- Give agents the same content as a Markdown page, and list `/talks/` in the sitemap and `llms.txt`.
- Show a clear message when no talks are published yet.

## Non-goals

- No upload form or admin page on the public site. I add talks through my own author workflow.
- No comments, ratings or view counts on talks.
- No talk content in this feature. It adds the page and the rules. I add the talks.

## Success measures

- Every talk I give in {{YEAR}} is on `/talks/` within {{N}} days of the event.
- I answer "where are the slides?" with one link: `salih.dev/talks/`.
- A talk with a broken PDF, a missing field or a bad URL never reaches the live site. The build stops and names the field.
- The HTML page and the Markdown page always list the same talks.

## Open questions

- Which event-type tags do I want to use? The list is author-defined, so I pick it when I add the first talks.
- Do I add my past talks from {{START_YEAR}} onward, or only new ones?
