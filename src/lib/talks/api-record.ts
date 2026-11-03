import {
  DECK_MAX_BYTES,
  DECK_MIN_BYTES,
  deckSlidePath,
  isDeckId,
  type DeckId,
} from "./deck.js";
import {
  deriveTalkIdentity,
  deriveTalkRecordKey,
  isTalkRecordKey,
  type TalkIdentity,
  type TalkRecordKey,
} from "./identity.js";
import type { NormalizedTalk, TalkFrontmatter } from "./model.js";
import { normalizeTalkCandidate } from "./validation.js";

/** Current stored representation of an API-authored talk record. */
export const API_TALK_RECORD_SCHEMA_VERSION = 1 as const;

/** Validated PDF facts recorded when a pending deck becomes approved. */
export type ApiTalkDeckFacts = Readonly<{
  byteLength: number;
  pageCount: number;
}>;

type ApiTalkRecordBase = Readonly<{
  schemaVersion: typeof API_TALK_RECORD_SCHEMA_VERSION;
  talkIdentity: TalkIdentity;
  recordKey: TalkRecordKey;
  createdAt: string;
  updatedAt: string;
  frontmatter: TalkFrontmatter;
}>;

/** Record whose talk is presented by one approved PDF deck. */
export type ApiDeckTalkRecord = ApiTalkRecordBase &
  Readonly<{
    deckId: DeckId;
    deck: ApiTalkDeckFacts;
  }>;

/**
 * Record whose talk is presented by one page on this site. It owns no deck, so
 * it carries neither `deckId` nor `deck`, and its frontmatter has
 * `presentation` instead of `slides`.
 */
export type ApiPresentationTalkRecord = ApiTalkRecordBase;

/** Versioned, self-consistent record stored beneath `talks/records/`. */
export type ApiTalkRecord = ApiDeckTalkRecord | ApiPresentationTalkRecord;

/** Narrows a record to the variant that owns an approved deck. */
export function isDeckTalkRecord(
  record: ApiTalkRecord,
): record is ApiDeckTalkRecord {
  return Object.hasOwn(record, "deckId");
}

type UnknownRecord = Readonly<Record<string, unknown>>;

const PRESENTATION_TOP_LEVEL_FIELDS = [
  "schemaVersion",
  "talkIdentity",
  "recordKey",
  "createdAt",
  "updatedAt",
  "frontmatter",
] as const;

const DECK_TOP_LEVEL_FIELDS = [
  "schemaVersion",
  "talkIdentity",
  "recordKey",
  "deckId",
  "deck",
  "createdAt",
  "updatedAt",
  "frontmatter",
] as const;

const DECK_FIELDS = ["byteLength", "pageCount"] as const;

const COMMON_REQUIRED_FRONTMATTER_FIELDS = [
  "title",
  "eventName",
  "date",
  "location",
  "eventUrl",
  "eventTypes",
  "draft",
] as const;

const DECK_REQUIRED_FRONTMATTER_FIELDS = [
  ...COMMON_REQUIRED_FRONTMATTER_FIELDS,
  "slides",
] as const;

const PRESENTATION_REQUIRED_FRONTMATTER_FIELDS = [
  ...COMMON_REQUIRED_FRONTMATTER_FIELDS,
  "presentation",
] as const;

const OPTIONAL_FRONTMATTER_FIELDS = [
  "tags",
  "videoUrl",
  "sourceCodeUrl",
] as const;

const CANONICAL_TIMESTAMP_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u;

/**
 * The existing verifier deliberately supports only a small frontmatter scalar
 * subset. Values requiring escapes other than quotes cannot round-trip through
 * it, so API-authored records reject those values before materialization.
 */
const UNSAFE_FRONTMATTER_TEXT_PATTERN = /[\\\p{Cc}\p{Zl}\p{Zp}]/u;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUnknownArray(value: unknown): value is readonly unknown[] {
  return Array.isArray(value);
}

function hasExactFields(
  value: UnknownRecord,
  required: readonly string[],
  optional: readonly string[] = [],
): boolean {
  const allowed = new Set([...required, ...optional]);
  const keys = Reflect.ownKeys(value);

  return (
    required.every((field) => Object.hasOwn(value, field)) &&
    keys.every((key) => typeof key === "string" && allowed.has(key))
  );
}

function isCanonicalTimestamp(value: unknown): value is string {
  if (typeof value !== "string" || !CANONICAL_TIMESTAMP_PATTERN.test(value)) {
    return false;
  }

  const timestamp = Date.parse(value);
  return (
    Number.isFinite(timestamp) && new Date(timestamp).toISOString() === value
  );
}

function hasRoundTripSafeText(value: string): boolean {
  return !UNSAFE_FRONTMATTER_TEXT_PATTERN.test(value);
}

function normalizedFrontmatter(talk: NormalizedTalk): TalkFrontmatter {
  const required = {
    title: talk.title,
    eventName: talk.eventName,
    date: talk.date,
    location: talk.location,
    eventUrl: talk.eventUrl,
    eventTypes: Object.freeze(
      talk.eventTypes.map((eventType) => eventType.label),
    ),
  };

  // Topical tags sit directly after eventTypes and are omitted when empty, so
  // an existing record without any topical tags produces byte-identical JSON.
  const withTags =
    talk.tags.length === 0
      ? required
      : {
          ...required,
          tags: Object.freeze(talk.tags.map((tag) => tag.label)),
        };

  // Exactly one of the two sits where `slides` always sat, so an existing deck
  // record still produces byte-identical JSON.
  const withSlides = {
    ...withTags,
    ...(talk.slidePath === null ? {} : { slides: talk.slidePath }),
    ...(talk.presentationPath === null
      ? {}
      : { presentation: talk.presentationPath }),
    draft: talk.draft,
  };

  const withVideo =
    talk.video === null
      ? withSlides
      : { ...withSlides, videoUrl: talk.video.sourceUrl };

  return Object.freeze(
    talk.sourceCodeUrl === null
      ? withVideo
      : { ...withVideo, sourceCodeUrl: talk.sourceCodeUrl },
  );
}

function frontmatterEquals(
  left: UnknownRecord,
  right: TalkFrontmatter,
): boolean {
  if (
    left.title !== right.title ||
    left.eventName !== right.eventName ||
    left.date !== right.date ||
    left.location !== right.location ||
    left.eventUrl !== right.eventUrl ||
    left.slides !== right.slides ||
    left.presentation !== right.presentation ||
    left.draft !== right.draft ||
    left.videoUrl !== right.videoUrl ||
    left.sourceCodeUrl !== right.sourceCodeUrl ||
    !isUnknownArray(left.eventTypes) ||
    left.eventTypes.length !== right.eventTypes.length
  ) {
    return false;
  }

  // Topical tags are canonical only when they match the normalized form. The
  // canonical record omits an empty list, so a stored `tags` present alongside
  // an absent canonical value (or vice versa) is a mismatch, and a present
  // pair must be identical element for element in order.
  if (right.tags === undefined) {
    if (Object.hasOwn(left, "tags")) return false;
  } else {
    if (
      !isUnknownArray(left.tags) ||
      left.tags.length !== right.tags.length ||
      !left.tags.every((tag, index) => tag === right.tags?.[index])
    ) {
      return false;
    }
  }

  return left.eventTypes.every(
    (eventType, index) => eventType === right.eventTypes[index],
  );
}

function isRoundTripSafeFrontmatter(frontmatter: TalkFrontmatter): boolean {
  const textValues = [
    frontmatter.title,
    frontmatter.eventName,
    frontmatter.location,
    frontmatter.eventUrl,
    ...frontmatter.eventTypes,
    ...(frontmatter.tags === undefined ? [] : frontmatter.tags),
    ...(frontmatter.videoUrl === undefined ? [] : [frontmatter.videoUrl]),
    ...(frontmatter.sourceCodeUrl === undefined
      ? []
      : [frontmatter.sourceCodeUrl]),
  ];

  return textValues.every(hasRoundTripSafeText);
}

function freezeFrontmatter(frontmatter: TalkFrontmatter): TalkFrontmatter {
  const required = {
    title: frontmatter.title,
    eventName: frontmatter.eventName,
    date: frontmatter.date,
    location: frontmatter.location,
    eventUrl: frontmatter.eventUrl,
    eventTypes: Object.freeze([...frontmatter.eventTypes]),
  };

  const withTags =
    frontmatter.tags === undefined
      ? required
      : { ...required, tags: Object.freeze([...frontmatter.tags]) };

  const withSlides = {
    ...withTags,
    ...(frontmatter.slides === undefined ? {} : { slides: frontmatter.slides }),
    ...(frontmatter.presentation === undefined
      ? {}
      : { presentation: frontmatter.presentation }),
    draft: frontmatter.draft,
  };

  const withVideo =
    frontmatter.videoUrl === undefined
      ? withSlides
      : { ...withSlides, videoUrl: frontmatter.videoUrl };

  return Object.freeze(
    frontmatter.sourceCodeUrl === undefined
      ? withVideo
      : { ...withVideo, sourceCodeUrl: frontmatter.sourceCodeUrl },
  );
}

/**
 * Strictly parses one stored API talk record. Unknown fields, invalid approved
 * talk values, non-canonical values, and inconsistent derived associations are
 * all rejected rather than repaired.
 */
export function parseApiTalkRecord(value: unknown): ApiTalkRecord | null {
  if (!isRecord(value)) return null;

  // The variant is decided by the presence of `deckId`; each variant then has
  // its own exact top-level and frontmatter field sets, so a record can never
  // carry both a deck and a presentation page.
  const hasDeck = Object.hasOwn(value, "deckId");
  if (
    !hasExactFields(
      value,
      hasDeck ? DECK_TOP_LEVEL_FIELDS : PRESENTATION_TOP_LEVEL_FIELDS,
    )
  ) {
    return null;
  }

  const frontmatter = value.frontmatter;
  if (
    !isRecord(frontmatter) ||
    !hasExactFields(
      frontmatter,
      hasDeck
        ? DECK_REQUIRED_FRONTMATTER_FIELDS
        : PRESENTATION_REQUIRED_FRONTMATTER_FIELDS,
      OPTIONAL_FRONTMATTER_FIELDS,
    )
  ) {
    return null;
  }

  if (
    value.schemaVersion !== API_TALK_RECORD_SCHEMA_VERSION ||
    typeof value.talkIdentity !== "string" ||
    typeof value.recordKey !== "string" ||
    !isTalkRecordKey(value.recordKey) ||
    !isCanonicalTimestamp(value.createdAt) ||
    !isCanonicalTimestamp(value.updatedAt) ||
    value.createdAt > value.updatedAt
  ) {
    return null;
  }

  const normalized = normalizeTalkCandidate(frontmatter, value.recordKey);
  if (!normalized.ok) return null;

  const canonicalFrontmatter = normalizedFrontmatter(normalized.talk);
  const talkIdentity = deriveTalkIdentity(
    canonicalFrontmatter.date,
    canonicalFrontmatter.title,
  );

  if (
    !frontmatterEquals(frontmatter, canonicalFrontmatter) ||
    !isRoundTripSafeFrontmatter(canonicalFrontmatter) ||
    value.talkIdentity !== talkIdentity ||
    value.recordKey !== deriveTalkRecordKey(talkIdentity)
  ) {
    return null;
  }

  const base = {
    schemaVersion: API_TALK_RECORD_SCHEMA_VERSION,
    talkIdentity,
    recordKey: value.recordKey,
  };
  const timestamps = {
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
    frontmatter: freezeFrontmatter(canonicalFrontmatter),
  };

  if (!hasDeck) {
    return Object.freeze({ ...base, ...timestamps });
  }

  const deck = value.deck;
  if (
    !isRecord(deck) ||
    !hasExactFields(deck, DECK_FIELDS) ||
    typeof value.deckId !== "string" ||
    !isDeckId(value.deckId) ||
    typeof deck.byteLength !== "number" ||
    !Number.isInteger(deck.byteLength) ||
    deck.byteLength < DECK_MIN_BYTES ||
    deck.byteLength > DECK_MAX_BYTES ||
    typeof deck.pageCount !== "number" ||
    !Number.isInteger(deck.pageCount) ||
    deck.pageCount < 1 ||
    canonicalFrontmatter.slides !== deckSlidePath(value.deckId)
  ) {
    return null;
  }

  // Field order matches the stored JSON of every existing deck record.
  return Object.freeze({
    ...base,
    deckId: value.deckId,
    deck: Object.freeze({
      byteLength: deck.byteLength,
      pageCount: deck.pageCount,
    }),
    ...timestamps,
  });
}

/**
 * Builds a new record for a talk presented by one page on this site. The
 * frontmatter must already be normalized and carry `presentation`; the result
 * is parsed back so only a valid, canonical record is ever returned.
 */
export function createPresentationTalkRecord(
  frontmatter: TalkFrontmatter,
  now: Date,
): ApiPresentationTalkRecord | null {
  if (frontmatter.presentation === undefined) return null;
  if (frontmatter.slides !== undefined) return null;

  const talkIdentity = deriveTalkIdentity(frontmatter.date, frontmatter.title);
  const timestamp = now.toISOString();
  const parsed = parseApiTalkRecord({
    schemaVersion: API_TALK_RECORD_SCHEMA_VERSION,
    talkIdentity,
    recordKey: deriveTalkRecordKey(talkIdentity),
    createdAt: timestamp,
    updatedAt: timestamp,
    frontmatter,
  });

  return parsed === null || isDeckTalkRecord(parsed) ? null : parsed;
}

function requireApiTalkRecord(record: ApiTalkRecord): ApiTalkRecord {
  const parsed = parseApiTalkRecord(record);
  if (parsed === null) {
    throw new TypeError("Cannot serialize an invalid API talk record");
  }
  return parsed;
}

/** Serializes a valid API talk record with stable field ordering and spacing. */
export function serializeApiTalkRecord(record: ApiTalkRecord): string {
  return `${JSON.stringify(requireApiTalkRecord(record), null, 2)}\n`;
}

function quoted(value: string): string {
  return JSON.stringify(value);
}

/**
 * Emits frontmatter-only Markdown accepted by both Astro's strict talks schema
 * and the static verifier's intentionally small frontmatter parser.
 */
export function toTalkFrontmatterDocument(record: ApiTalkRecord): string {
  const { frontmatter } = requireApiTalkRecord(record);
  const lines = [
    "---",
    `title: ${quoted(frontmatter.title)}`,
    `eventName: ${quoted(frontmatter.eventName)}`,
    `date: ${quoted(frontmatter.date)}`,
    `location: ${quoted(frontmatter.location)}`,
    `eventUrl: ${quoted(frontmatter.eventUrl)}`,
    "eventTypes:",
    ...frontmatter.eventTypes.map((eventType) => `  - ${quoted(eventType)}`),
    ...(frontmatter.tags === undefined
      ? []
      : ["tags:", ...frontmatter.tags.map((tag) => `  - ${quoted(tag)}`)]),
    ...(frontmatter.slides === undefined
      ? []
      : [`slides: ${quoted(frontmatter.slides)}`]),
    ...(frontmatter.presentation === undefined
      ? []
      : [`presentation: ${quoted(frontmatter.presentation)}`]),
  ];

  if (frontmatter.videoUrl !== undefined) {
    lines.push(`videoUrl: ${quoted(frontmatter.videoUrl)}`);
  }

  if (frontmatter.sourceCodeUrl !== undefined) {
    lines.push(`sourceCodeUrl: ${quoted(frontmatter.sourceCodeUrl)}`);
  }

  lines.push(`draft: ${frontmatter.draft}`, "---", "");
  return lines.join("\n");
}
