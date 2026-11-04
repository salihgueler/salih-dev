import type {
  CheckinAnswers,
  CheckinNumber,
  LiveCommand,
  LiveState,
  Mood,
} from "./types";
import { CHECKINS, MOODS, isLang } from "./types";
import { SLIDES, stepCount } from "./slides";

export const INITIAL_STATE: LiveState = {
  version: 1,
  lang: "en",
  slide: 1,
  step: 0,
  reactionsOn: true,
  openCheckin: null,
  answers: { 1: {}, 2: {}, 3: {}, 4: {} },
};

const MAX_ANSWERS_PER_CHECKIN = 5000;

function clampPosition(slide: number, step: number): { slide: number; step: number } {
  const s = Math.min(Math.max(Math.trunc(slide), 1), SLIDES.length);
  const steps = stepCount(s);
  return { slide: s, step: Math.min(Math.max(Math.trunc(step), 0), steps - 1) };
}
/** The check-in a slide step shows, if it shows one. */
export function checkinOn(slide: number, step: number): CheckinNumber | null {
  const screen = SLIDES[slide - 1]?.steps[step];
  return screen?.kind === "checkin" ? screen.checkin : null;
}

function isQuiet(slide: number): boolean {
  return SLIDES[slide - 1]?.quiet === true;
}

/**
 * Apply one command. Pure, so the local channel and the future backend can
 * share it and get the same result for the same command sequence.
 */
export function reduce(state: LiveState, command: LiveCommand): LiveState {
  switch (command.type) {
    case "go": {
      const position = clampPosition(command.slide, command.step);
      const slideChanged = position.slide !== state.slide;
      return {
        ...state,
        ...position,
        // Arriving on a check-in opens it; leaving a check-in closes it.
        openCheckin: checkinOn(position.slide, position.step),
        reactionsOn: slideChanged ? !isQuiet(position.slide) : state.reactionsOn,
      };
    }
    case "reactions":
      return { ...state, reactionsOn: command.on };
    case "language":
      return { ...state, lang: command.lang };
    case "open-checkin":
      return { ...state, openCheckin: command.checkin };
    case "answer": {
      if (state.openCheckin !== command.checkin) return state;
      if (!MOODS.includes(command.mood)) return state;
      if (command.client.length === 0 || command.client.length > 64) return state;
      const current = state.answers[command.checkin];
      if (
        !(command.client in current) &&
        Object.keys(current).length >= MAX_ANSWERS_PER_CHECKIN
      ) {
        return state;
      }
      return {
        ...state,
        answers: {
          ...state.answers,
          [command.checkin]: { ...current, [command.client]: command.mood },
        },
      };
    }
    case "reset":
      // A new session keeps the talk's language.
      return { ...INITIAL_STATE, lang: state.lang };
  }
}

/** Defensive parse of a stored or received state. */
export function parseState(value: unknown): LiveState | null {
  if (typeof value !== "object" || value === null) return null;
  const v = value as Record<string, unknown>;
  if (v.version !== 1) return null;
  if (typeof v.slide !== "number" || typeof v.step !== "number") return null;
  if (typeof v.reactionsOn !== "boolean") return null;
  const open = v.openCheckin;
  if (open !== null && !CHECKINS.includes(open as CheckinNumber)) return null;
  if (typeof v.answers !== "object" || v.answers === null) return null;
  const rawAnswers = v.answers as Record<string, unknown>;
  const answers: Record<CheckinNumber, CheckinAnswers> = { 1: {}, 2: {}, 3: {}, 4: {} };
  for (const n of CHECKINS) {
    const raw = rawAnswers[String(n)];
    if (typeof raw !== "object" || raw === null) continue;
    const clean: Record<string, Mood> = {};
    for (const [client, mood] of Object.entries(raw as Record<string, unknown>)) {
      if (MOODS.includes(mood as Mood)) clean[client] = mood as Mood;
    }
    answers[n] = clean;
  }
  return {
    version: 1,
    // Positions from before the Turkish version have no language: English.
    lang: isLang(v.lang) ? v.lang : "en",
    ...clampPosition(v.slide, v.step),
    reactionsOn: v.reactionsOn,
    openCheckin: (open as CheckinNumber | null) ?? null,
    answers,
  };
}

export type CheckinStats = Readonly<{
  total: number;
  counts: Readonly<Record<Mood, number>>;
  /** Share of answers that are calm or excited, 0 to 100. */
  steadyShare: number;
}>;

export function stats(answers: CheckinAnswers): CheckinStats {
  const counts: Record<Mood, number> = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0 };
  for (const mood of Object.values(answers)) counts[mood] += 1;
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const steady = counts[3] + counts[4];
  return { total, counts, steadyShare: total === 0 ? 0 : (steady / total) * 100 };
}
