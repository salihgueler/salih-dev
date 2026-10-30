import type { LiveChannel } from "./channel";
import { randomId } from "./channel";
import { INITIAL_STATE, parseState, reduce } from "./state";
import type {
  CheckinAnswers,
  CheckinNumber,
  LiveCommand,
  LiveState,
  Mood,
  ReactionEvent,
  ReactionKind,
} from "./types";
import { CHECKINS, MOODS, REACTIONS } from "./types";

/**
 * The live channel for a real room, over the `/api/live/<talk>` endpoint.
 *
 * Feature: talk-live (DEPLOY.md section 14).
 *
 * - Every page polls `GET .../state` once a second. CloudFront caches it for
 *   one second, so the room costs the backend about one call per second.
 * - Phones POST answers and reactions to the same origin.
 * - Only the presenter's laptop can move the slides: `npm run talk:present`
 *   serves the site on 127.0.0.1 and signs `POST .../control` for the IAM
 *   content API. On salih.dev that path doesn't exist, so `canControl` is false.
 *
 * Moves are optimistic. The page shows the new slide at once, tells the other
 * laptop tabs through a BroadcastChannel (so the projector follows the
 * presenter view without waiting for a poll), and holds that position briefly
 * so a poll answered from the one-second cache can't jump it back.
 */

const POLL_MS = 1000;
const HIDDEN_POLL_MS = 5000;
/** How long a local move wins over polled positions. */
const HOLD_MS = 2500;
/** At most this many floating reactions per kind per poll, so a burst stays readable. */
const MAX_FLOATS_PER_POLL = 8;
const FAILURES_BEFORE_PROBLEM = 3;

type Tally = readonly [number, number, number, number, number];

/** The `/state` response (infra/functions/talk-live-store.ts `PublicState`). */
export type ServerState = Readonly<{
  version: 1;
  session: number;
  live: boolean;
  slide: number;
  step: number;
  reactionsOn: boolean;
  openCheckin: CheckinNumber | null;
  tallies: Readonly<Record<CheckinNumber, Tally>>;
  reactions: readonly Readonly<{ at: number; kind: ReactionKind; count: number }>[];
  now: number;
}>;

type Position = Pick<LiveState, "slide" | "step" | "reactionsOn" | "openCheckin">;

type ControlBody =
  | Readonly<{ type: "position" } & Position>
  | Readonly<{ type: "reset" }>
  | Readonly<{ type: "simulate"; checkin: CheckinNumber; counts: Tally }>;

type BusMessage = Readonly<{ type: "position"; position: Position }>;

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function parseTally(value: unknown): Tally | null {
  if (!Array.isArray(value) || value.length !== 5 || !value.every(isCount)) return null;
  const [a, b, c, d, e] = value as number[];
  return [a ?? 0, b ?? 0, c ?? 0, d ?? 0, e ?? 0];
}

/** Defensive parse of a `/state` or `/control` response. */
export function parseServerState(value: unknown): ServerState | null {
  if (typeof value !== "object" || value === null) return null;
  const v = value as Record<string, unknown>;
  if (v.version !== 1) return null;
  if (!isCount(v.session) || !isCount(v.slide) || !isCount(v.step) || !isCount(v.now)) return null;
  if (typeof v.live !== "boolean" || typeof v.reactionsOn !== "boolean") return null;
  const open = v.openCheckin;
  if (open !== null && !CHECKINS.includes(open as CheckinNumber)) return null;
  if (typeof v.tallies !== "object" || v.tallies === null) return null;
  const rawTallies = v.tallies as Record<string, unknown>;
  const empty: Tally = [0, 0, 0, 0, 0];
  const tallies: Record<CheckinNumber, Tally> = { 1: empty, 2: empty, 3: empty, 4: empty };
  for (const n of CHECKINS) tallies[n] = parseTally(rawTallies[String(n)]) ?? empty;
  const reactions: { at: number; kind: ReactionKind; count: number }[] = [];
  if (Array.isArray(v.reactions)) {
    for (const raw of v.reactions as unknown[]) {
      if (typeof raw !== "object" || raw === null) continue;
      const r = raw as Record<string, unknown>;
      if (isCount(r.at) && isCount(r.count) && REACTIONS.includes(r.kind as ReactionKind)) {
        reactions.push({ at: r.at, kind: r.kind as ReactionKind, count: r.count });
      }
    }
  }
  return {
    version: 1,
    session: v.session,
    live: v.live,
    slide: v.slide,
    step: v.step,
    reactionsOn: v.reactionsOn,
    openCheckin: (open as CheckinNumber | null) ?? null,
    tallies,
    reactions,
    now: v.now,
  };
}

/**
 * The pages draw answers as one entry per person. The server only sends
 * counts, so stand in one anonymous entry per answer.
 */
function answersFromTally(tally: Tally): CheckinAnswers {
  const answers: Record<string, Mood> = {};
  MOODS.forEach((mood) => {
    for (let i = 0; i < tally[mood]; i++) answers[`n${mood}-${i}`] = mood;
  });
  return answers;
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export class NetworkChannel implements LiveChannel {
  readonly canControl: boolean;
  private readonly api: string;
  private server: ServerState | null;
  private current: LiveState = INITIAL_STATE;
  private position: Position | null = null;
  private holdUntil = 0;
  private inFlight = 0;
  private failures = 0;
  private problem: string | null = null;
  private primed = false;
  private readonly seen = new Map<string, number>();
  private readonly queue: ControlBody[] = [];
  private sending = false;
  private timer: number | null = null;
  private readonly bus: BroadcastChannel | null;
  private readonly stateListeners = new Set<(state: LiveState) => void>();
  private readonly reactionListeners = new Set<(event: ReactionEvent) => void>();
  private readonly problemListeners = new Set<(message: string | null) => void>();

  constructor(options: Readonly<{ api: string; canControl: boolean; initial: ServerState | null }>) {
    this.api = options.api;
    this.canControl = options.canControl;
    this.server = options.initial;
    if (options.initial) {
      this.current = this.toLiveState(options.initial);
      this.primeReactions(options.initial);
    }
    // Laptop tabs (screen, presenter view, clicker window) share moves at once.
    this.bus = this.canControl ? new BroadcastChannel(`talk-live-net:${options.api}`) : null;
    this.bus?.addEventListener("message", (event: MessageEvent<unknown>) => this.receive(event.data));
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") this.schedule(0);
    });
    this.schedule(options.initial ? POLL_MS : 0);
  }

  state(): LiveState {
    return this.current;
  }

  send(command: LiveCommand): void {
    switch (command.type) {
      case "answer":
        void this.answer(command.checkin, command.mood);
        return;
      case "reset":
        if (!this.canControl) return;
        this.move({ slide: 1, step: 0, reactionsOn: true, openCheckin: null }, false);
        this.enqueue({ type: "reset" });
        return;
      case "go":
      case "reactions":
      case "open-checkin": {
        if (!this.canControl) return;
        const next = reduce(this.current, command);
        const position: Position = {
          slide: next.slide,
          step: next.step,
          reactionsOn: next.reactionsOn,
          openCheckin: next.openCheckin,
        };
        this.move(position, true);
        this.enqueue({ type: "position", ...position });
        return;
      }
    }
  }

  react(kind: ReactionKind): void {
    if (!this.current.reactionsOn) return;
    void this.post("react", JSON.stringify({ kind })).catch(() => undefined);
  }

  myAnswer(checkin: CheckinNumber): Mood | undefined {
    if (!this.server) return undefined;
    const raw = localStorage.getItem(this.answerKey(this.server.session, checkin));
    const mood = Number(raw);
    return raw !== null && MOODS.includes(mood as Mood) ? (mood as Mood) : undefined;
  }

  simulate(checkin: CheckinNumber, moods: readonly Mood[]): void {
    if (!this.canControl) return;
    const counts = [0, 0, 0, 0, 0];
    for (const mood of moods) counts[mood] = (counts[mood] ?? 0) + 1;
    const [a, b, c, d, e] = counts;
    this.enqueue({ type: "simulate", checkin, counts: [a ?? 0, b ?? 0, c ?? 0, d ?? 0, e ?? 0] });
  }

  onState(listener: (state: LiveState) => void): () => void {
    this.stateListeners.add(listener);
    return () => this.stateListeners.delete(listener);
  }

  onReaction(listener: (event: ReactionEvent) => void): () => void {
    this.reactionListeners.add(listener);
    return () => this.reactionListeners.delete(listener);
  }

  onProblem(listener: (message: string | null) => void): () => void {
    this.problemListeners.add(listener);
    listener(this.problem);
    return () => this.problemListeners.delete(listener);
  }

  // --- internals ---

  private answerKey(session: number, checkin: CheckinNumber): string {
    return `talk-live:answer:${session}:${checkin}`;
  }

  private async answer(checkin: CheckinNumber, mood: Mood): Promise<void> {
    try {
      const response = await this.post("answer", JSON.stringify({ checkin, mood }));
      if (response.ok && this.server) {
        localStorage.setItem(this.answerKey(this.server.session, checkin), String(mood));
        this.setProblem(null);
      } else {
        this.setProblem(response.status === 409 ? "This check-in has closed." : "Couldn't send your answer. Try again.");
      }
    } catch {
      this.setProblem("Couldn't send your answer. Try again.");
    }
    this.emitState();
  }

  private async post(route: string, body: string): Promise<Response> {
    return fetch(`${this.api}/${route}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        // CloudFront signs the request to the function (OAC), and a signed
        // POST needs the body's hash.
        "x-amz-content-sha256": await sha256Hex(body),
      },
      body,
      credentials: "same-origin",
    });
  }

  /** Show a position now, and tell the other laptop tabs. */
  private move(position: Position, broadcast: boolean): void {
    this.position = position;
    this.holdUntil = Date.now() + HOLD_MS;
    this.current = { ...this.current, ...position };
    if (broadcast) this.bus?.postMessage({ type: "position", position } satisfies BusMessage);
    this.emitState();
  }

  private receive(data: unknown): void {
    if (typeof data !== "object" || data === null) return;
    const message = data as Record<string, unknown>;
    if (message.type !== "position") return;
    const p = message.position as Record<string, unknown> | undefined;
    const candidate = parseState({ ...INITIAL_STATE, ...p });
    if (!candidate) return;
    this.move(
      {
        slide: candidate.slide,
        step: candidate.step,
        reactionsOn: candidate.reactionsOn,
        openCheckin: candidate.openCheckin,
      },
      false,
    );
  }

  private enqueue(body: ControlBody): void {
    // A newer position replaces one still waiting, so quick clicks on a slow
    // network send only where the presenter ended up.
    const last = this.queue.at(-1);
    if (body.type === "position" && last?.type === "position") this.queue.pop();
    this.queue.push(body);
    void this.drain();
  }

  private async drain(): Promise<void> {
    if (this.sending) return;
    this.sending = true;
    while (this.queue.length > 0) {
      const body = this.queue.shift();
      if (!body) break;
      this.inFlight += 1;
      try {
        const response = await fetch(`${this.api}/control`, {
          method: "POST",
          // The custom header makes this a non-simple request, so another
          // site open in the same browser can't send it to the local server.
          headers: { "content-type": "application/json", "x-talk-live": "1" },
          body: JSON.stringify(body),
        });
        const parsed = response.ok ? parseServerState(await response.json()) : null;
        if (!parsed) {
          const detail = await response.text().catch(() => "");
          this.setProblem(`Couldn't move the slides (${response.status}). ${detail.slice(0, 160)}`.trim());
        } else {
          this.setProblem(null);
          this.adopt(parsed, this.queue.length === 0 ? "control-final" : "control");
        }
      } catch {
        this.setProblem("Couldn't reach the presenter server. Is `npm run talk:present` still running?");
      } finally {
        this.inFlight -= 1;
      }
    }
    this.sending = false;
  }

  private schedule(delay: number): void {
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void this.poll(), delay);
  }

  private async poll(): Promise<void> {
    try {
      const response = await fetch(`${this.api}/state`, { cache: "no-store" });
      const parsed = response.ok ? parseServerState(await response.json()) : null;
      if (parsed) {
        this.failures = 0;
        if (this.problem?.startsWith("Can't reach")) this.setProblem(null);
        this.adopt(parsed, "poll");
      } else {
        this.failed();
      }
    } catch {
      this.failed();
    }
    // Phones in a pocket poll slowly; the laptop always polls at full speed.
    const hidden = document.visibilityState === "hidden" && !this.canControl;
    this.schedule(hidden ? HIDDEN_POLL_MS : POLL_MS);
  }

  private failed(): void {
    this.failures += 1;
    if (this.failures >= FAILURES_BEFORE_PROBLEM) this.setProblem("Can't reach the live server. Retrying.");
  }

  /**
   * Take a server state. A confirmed control response sets the position and
   * holds it, because the next poll can still come from the one-second cache.
   * A poll's position wins only when no local move is newer.
   */
  private adopt(server: ServerState, source: "poll" | "control" | "control-final"): void {
    const previousSession = this.server?.session;
    this.server = server;
    if (source === "control-final") {
      const confirmed: Position = {
        slide: server.slide,
        step: server.step,
        reactionsOn: server.reactionsOn,
        openCheckin: server.openCheckin,
      };
      this.position = confirmed;
      this.holdUntil = Date.now() + HOLD_MS;
      this.bus?.postMessage({ type: "position", position: confirmed } satisfies BusMessage);
    } else if (this.inFlight === 0 && Date.now() >= this.holdUntil) {
      this.position = null;
    }
    const next = this.toLiveState(server);
    const changed = JSON.stringify(next) !== JSON.stringify(this.current);
    this.current = next;
    if (changed || previousSession !== server.session) this.emitState();
    if (source === "poll") this.floatReactions(server);
  }

  private toLiveState(server: ServerState): LiveState {
    // Phones see nothing open once the talk is over, whatever the last slide was.
    const live = this.canControl || server.live;
    const fromServer: Position = {
      slide: server.slide,
      step: server.step,
      reactionsOn: server.reactionsOn && live,
      openCheckin: live ? server.openCheckin : null,
    };
    const position = this.position ?? fromServer;
    const answers = {
      1: answersFromTally(server.tallies[1]),
      2: answersFromTally(server.tallies[2]),
      3: answersFromTally(server.tallies[3]),
      4: answersFromTally(server.tallies[4]),
    };
    return parseState({ version: 1, ...position, answers }) ?? INITIAL_STATE;
  }

  private primeReactions(server: ServerState): void {
    for (const r of server.reactions) this.seen.set(`${r.at}:${r.kind}`, r.count);
    this.primed = true;
  }

  private floatReactions(server: ServerState): void {
    if (!this.primed) {
      // The first poll's reactions happened before this page opened.
      this.primeReactions(server);
      return;
    }
    for (const r of server.reactions) {
      const key = `${r.at}:${r.kind}`;
      const delta = r.count - (this.seen.get(key) ?? 0);
      this.seen.set(key, r.count);
      for (let i = 0; i < Math.min(delta, MAX_FLOATS_PER_POLL); i++) {
        const event: ReactionEvent = { kind: r.kind, id: randomId() };
        for (const listener of this.reactionListeners) listener(event);
      }
    }
    for (const key of this.seen.keys()) {
      const at = Number(key.split(":")[0]);
      if (at < server.now - 30) this.seen.delete(key);
    }
  }

  private setProblem(message: string | null): void {
    if (message === this.problem) return;
    this.problem = message;
    for (const listener of this.problemListeners) listener(message);
  }

  private emitState(): void {
    for (const listener of this.stateListeners) listener(this.current);
  }
}
