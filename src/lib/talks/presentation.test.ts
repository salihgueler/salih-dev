/**
 * A talk presented by one page on this site instead of a PDF deck.
 *
 * Covers the shared validator, the stored API record, the upload request
 * contract, and materialization, so the repository build and the API agree on
 * the same rule: exactly one of `slides` and `presentation`.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { SITE_ORIGIN } from "../../config/site-origin.js";
import {
  createPresentationTalkRecord,
  isDeckTalkRecord,
  parseApiTalkRecord,
  serializeApiTalkRecord,
  toTalkFrontmatterDocument,
} from "./api-record.js";
import { deckSlidePath, type DeckId } from "./deck.js";
import { deriveTalkIdentity, deriveTalkRecordKey } from "./identity.js";
import { planMaterialization } from "./materialize.js";
import type { TalkFrontmatter } from "./model.js";
import { parseTalkUploadRequest } from "./upload-request.js";
import {
  normalizeTalkCandidate,
  validatePresentationPath,
  validateTalkCandidate,
} from "./validation.js";

const DECK_ID = "123e4567-e89b-42d3-a456-426614174000" as DeckId;
const SLIDE_PATH = deckSlidePath(DECK_ID);
const PRESENTATION = "/talks/who-teaches-the-developers/";

const metadata = Object.freeze({
  title: "Bütün eğitmenler öğretmeyi bıraktığında, yazılımcılar nasıl öğrenecekler?",
  eventName: "DevFest Trabzon",
  date: "2026-10-31",
  location: "Trabzon, Türkiye",
  eventUrl: "https://devfest.gdgtrabzon.com/",
  eventTypes: Object.freeze(["Conference", "Session"]),
  tags: Object.freeze(["AI Agents"]),
  draft: false,
});

const presentationFrontmatter: TalkFrontmatter = Object.freeze({
  ...metadata,
  presentation: PRESENTATION,
});

test("a talk with a presentation page and no slides is valid", () => {
  const result = normalizeTalkCandidate(presentationFrontmatter, "trabzon");
  assert.ok(result.ok);
  assert.equal(result.talk.slidePath, null);
  assert.equal(result.talk.slidePublicUrl, null);
  assert.equal(result.talk.presentationPath, PRESENTATION);
  assert.equal(
    result.talk.presentationPublicUrl,
    new URL(PRESENTATION, SITE_ORIGIN).toString(),
  );
});

test("a talk with a deck is unchanged and has no presentation", () => {
  const result = normalizeTalkCandidate(
    { ...metadata, slides: SLIDE_PATH },
    "deck",
  );
  assert.ok(result.ok);
  assert.equal(result.talk.slidePath, SLIDE_PATH);
  assert.equal(result.talk.presentationPath, null);
  assert.equal(result.talk.presentationPublicUrl, null);
});

test("a talk with both slides and presentation is rejected on presentation", () => {
  const issues = validateTalkCandidate(
    { ...metadata, slides: SLIDE_PATH, presentation: PRESENTATION },
    "both",
  );
  assert.deepEqual(
    issues.map((issue) => [issue.field, issue.message]),
    [["presentation", "a talk has either slides or presentation, not both"]],
  );
});

test("a talk with neither slides nor presentation still reports missing slides", () => {
  const issues = validateTalkCandidate({ ...metadata }, "neither");
  assert.deepEqual(
    issues.map((issue) => issue.field),
    ["slides"],
  );
});

test("presentation must be one safe page path on this site", () => {
  for (const accepted of [
    "/talks/who-teaches-the-developers/",
    "/talks/who-teaches-the-developers",
    "/a",
    "/talks/2026/my-talk/",
  ]) {
    assert.equal(validatePresentationPath(accepted), accepted, accepted);
  }

  for (const rejected of [
    "",
    "/",
    "//evil.example/",
    "https://salih.dev/talks/x/",
    "talks/x/",
    "/talks/../admin/",
    "/talks/./x/",
    "/talks//x/",
    "/talks/x/?q=1",
    "/talks/x/#top",
    "/talks/%2e%2e/x/",
    "/Talks/X/",
    "/talks/x y/",
    "/talks\\x/",
    "/talks/slides/deck.pdf",
    "/talks/slides/",
    "/talks/slides",
    "/talks/-x/",
    "/talks/x-/",
    `/${"a".repeat(200)}`,
  ]) {
    assert.equal(validatePresentationPath(rejected), null, rejected);
  }

  const issues = validateTalkCandidate(
    { ...metadata, presentation: "//evil.example/" },
    "unsafe",
  );
  assert.deepEqual(
    issues.map((issue) => issue.field),
    ["presentation"],
  );
  assert.deepEqual(
    validateTalkCandidate({ ...metadata, presentation: ["/a"] }, "list").map(
      (issue) => issue.field,
    ),
    ["presentation"],
  );
});

test("a presentation API record round-trips with no deck", () => {
  const record = createPresentationTalkRecord(
    presentationFrontmatter,
    new Date("2026-11-03T10:00:00.000Z"),
  );
  assert.ok(record !== null);
  assert.equal(isDeckTalkRecord(record), false);
  assert.equal(
    record.recordKey,
    deriveTalkRecordKey(deriveTalkIdentity(metadata.date, metadata.title)),
  );

  const stored: unknown = JSON.parse(serializeApiTalkRecord(record));
  assert.deepEqual(Object.keys(stored as object), [
    "schemaVersion",
    "talkIdentity",
    "recordKey",
    "createdAt",
    "updatedAt",
    "frontmatter",
  ]);
  assert.deepEqual(parseApiTalkRecord(stored), record);

  const document = toTalkFrontmatterDocument(record);
  assert.match(document, /^presentation: "\/talks\/who-teaches-the-developers\/"$/m);
  assert.doesNotMatch(document, /^slides:/m);
});

test("stored records cannot mix a deck with a presentation page", () => {
  const record = createPresentationTalkRecord(
    presentationFrontmatter,
    new Date("2026-11-03T10:00:00.000Z"),
  );
  assert.ok(record !== null);
  const stored = JSON.parse(serializeApiTalkRecord(record)) as Record<
    string,
    unknown
  >;

  // A deck on a presentation record.
  assert.equal(
    parseApiTalkRecord({
      ...stored,
      deckId: DECK_ID,
      deck: { byteLength: 1024, pageCount: 2 },
    }),
    null,
  );
  // Slides added to a presentation record's frontmatter.
  assert.equal(
    parseApiTalkRecord({
      ...stored,
      frontmatter: {
        ...(stored.frontmatter as object),
        slides: SLIDE_PATH,
      },
    }),
    null,
  );
  // A presentation record with no presentation at all.
  const { presentation: _presentation, ...withoutPresentation } =
    stored.frontmatter as Record<string, unknown>;
  assert.equal(
    parseApiTalkRecord({ ...stored, frontmatter: withoutPresentation }),
    null,
  );

  assert.equal(
    createPresentationTalkRecord(
      { ...presentationFrontmatter, slides: SLIDE_PATH },
      new Date(),
    ),
    null,
  );
  assert.equal(
    createPresentationTalkRecord({ ...metadata, slides: SLIDE_PATH }, new Date()),
    null,
  );
});

test("the upload request accepts presentation and omits the injected deck", () => {
  const parsed = parseTalkUploadRequest(
    { metadata: { ...metadata, presentation: PRESENTATION } },
    SLIDE_PATH,
  );
  assert.ok(parsed.ok);
  assert.ok(parsed.request.metadata !== null);
  assert.equal(parsed.request.metadata.presentation, PRESENTATION);
  assert.equal(parsed.request.metadata.slides, undefined);
});

test("the upload request refuses presentation together with replaces", () => {
  const parsed = parseTalkUploadRequest(
    {
      metadata: { ...metadata, presentation: PRESENTATION },
      replaces: {
        recordKey: deriveTalkRecordKey(
          deriveTalkIdentity(metadata.date, metadata.title),
        ),
        version: '"abc"',
      },
    },
    SLIDE_PATH,
  );
  assert.equal(parsed.ok, false);
  assert.ok(!parsed.ok);
  assert.ok(
    parsed.issues.some(
      (issue) =>
        issue.code === "unsupported_member" && issue.member === "presentation",
    ),
  );
});

test("the upload request still refuses caller-supplied slides", () => {
  const parsed = parseTalkUploadRequest(
    { metadata: { ...metadata, presentation: PRESENTATION, slides: SLIDE_PATH } },
    SLIDE_PATH,
  );
  assert.equal(parsed.ok, false);
});

test("materialization plans a presentation record with no deck", () => {
  const record = createPresentationTalkRecord(
    presentationFrontmatter,
    new Date("2026-11-03T10:00:00.000Z"),
  );
  assert.ok(record !== null);
  const plan = planMaterialization([record], new Set(), {
    recordRoot: "/tmp/project/src/content/talks/api",
    slideRoot: "/tmp/project/public/talks/slides/api",
  });
  assert.equal(plan.skipped.length, 0);
  assert.equal(plan.records.length, 1);
  assert.equal(plan.records[0].deckSource, null);
  assert.equal(plan.records[0].deckTarget, null);
  assert.match(plan.records[0].document, /^presentation: /m);
});
