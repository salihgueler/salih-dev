/**
 * Live talk slides: shared types.
 *
 * Feature: talk-slides (DevBCN keynote "Who teaches the developers when the
 * educators stop?"). The screen, presenter and audience pages all read the
 * same slide list and the same live state, so these types are the contract
 * between them and, later, the real-time backend.
 */

/** The five check-in moods, from scared (0) to excited (4). */
export type Mood = 0 | 1 | 2 | 3 | 4;

/** The languages the talk can be shown in. */
export type Lang = "en" | "tr";

export const LANGS: readonly Lang[] = ["en", "tr"];

export function isLang(value: unknown): value is Lang {
  return LANGS.includes(value as Lang);
}

export const MOODS: readonly Mood[] = [0, 1, 2, 3, 4];

export const MOOD_LABELS: Readonly<Record<Mood, string>> = {
  0: "scared",
  1: "worried",
  2: "unsure",
  3: "calm",
  4: "hopeful",
};

/** The five drawn live reactions. */
export type ReactionKind = "clap" | "bulb" | "wow" | "ha" | "love";

export const REACTIONS: readonly ReactionKind[] = [
  "clap",
  "bulb",
  "wow",
  "ha",
  "love",
];

export const REACTION_LABELS: Readonly<Record<ReactionKind, string>> = {
  clap: "Yes",
  bulb: "Got it",
  wow: "Wow",
  ha: "Ha",
  love: "Love",
};

export type CheckinNumber = 1 | 2 | 3 | 4;

export const CHECKINS: readonly CheckinNumber[] = [1, 2, 3, 4];

export type DrawingId =
  | "night"
  | "night-together"
  | "hands"
  | "hello-tokyo"
  | "quiet"
  | "back"
  | "megaphones"
  | "postings"
  | "copy-paste"
  | "doubt"
  | "headlines-noise"
  | "headlines-quiet"
  | "open-lock"
  | "site"
  | "spec"
  | "loop"
  | "ladder"
  | "ladder-climber"
  | "formats"
  | "map"
  | "slop";

/** What the audience sees for one step of a slide. */
export type Screen =
  | Readonly<{ kind: "title"; title: string; byline: string; drawing: DrawingId }>
  | Readonly<{
      kind: "drawing";
      drawing: DrawingId;
      caption?: string;
      /** Drawing-specific step, e.g. how many ladder rungs are visible. */
      reveal?: number;
      /** Show the join QR code (or another link) in the corner. */
      qr?: Readonly<{ href: string; label: string }>;
      /** A photo next to the drawing. `src` is a path under the site. */
      photo?: Readonly<{ src: string; alt: string }>;
    }>
  | Readonly<{
      kind: "number";
      figure: string;
      line: string;
      source: string;
      /** Link for the source, clickable from the presenter's screen. */
      sourceHref?: string;
      drawing?: DrawingId;
      /** The drawing leads and the number supports it (used for charts). */
      drawingFirst?: boolean;
      /** One short accent line: what to do with the number. */
      ask?: string;
    }>
  | Readonly<{ kind: "statement"; text: string }>
  /**
   * A chat assistant's answer, drawn like a chat app. Text between backticks
   * in `answer` and `answerAfter` shows as inline code.
   */
  | Readonly<{
      kind: "chat";
      question: string;
      /** False shows only the question; the next step shows the answer. */
      answered: boolean;
      answer: string;
      code: string;
      codeLang: string;
      answerAfter: string;
      caption: string;
    }>
  | Readonly<{ kind: "checkin"; checkin: CheckinNumber }>
  | Readonly<{ kind: "compare" }>
  /** The closing round of applause: a big clap and a live clap count. */
  | Readonly<{ kind: "applause" }>;

export type Slide = Readonly<{
  /** 1-based slide number, matching the outline. */
  number: number;
  act: string;
  /** Short name for the presenter view. */
  name: string;
  steps: readonly Screen[];
  /** Presenter-only notes. Never shown to the audience. */
  notes: readonly string[];
  /** Live reactions start hidden on this slide (the presenter can override). */
  quiet?: boolean;
}>;

/** Answers for one check-in, keyed by anonymous client id. */
export type CheckinAnswers = Readonly<Record<string, Mood>>;

export type LiveState = Readonly<{
  version: 1;
  /** The language the talk is shown in. The presenter picks it; phones may override. */
  lang: Lang;
  slide: number;
  step: number;
  reactionsOn: boolean;
  /** The check-in currently accepting answers, if any. */
  openCheckin: CheckinNumber | null;
  answers: Readonly<Record<CheckinNumber, CheckinAnswers>>;
}>;

export type LiveCommand =
  | Readonly<{ type: "go"; slide: number; step: number }>
  | Readonly<{ type: "reactions"; on: boolean }>
  | Readonly<{ type: "language"; lang: Lang }>
  | Readonly<{ type: "open-checkin"; checkin: CheckinNumber | null }>
  | Readonly<{ type: "answer"; checkin: CheckinNumber; client: string; mood: Mood }>
  | Readonly<{ type: "reset" }>;

export type ReactionEvent = Readonly<{ kind: ReactionKind; id: string }>;
