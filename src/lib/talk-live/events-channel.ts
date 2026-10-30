import type { LiveChannel } from "./channel";
import { clientId, randomId } from "./channel";
import { EventsSocket, type EventsConfig } from "./events-socket";
import { INITIAL_STATE, parseState, reduce } from "./state";
import type {
  CheckinNumber,
  LiveCommand,
  LiveState,
  Mood,
  ReactionEvent,
  ReactionKind,
} from "./types";
import { CHECKINS, MOODS, REACTIONS } from "./types";

/**
 * The live channel for a real room, over the talk's AppSync Event API.
 *
 * Feature: talk-live (DEPLOY.md section 14).
 *
 * - Every page holds one WebSocket. `/slides/<talk>` carries where the talk
 *   is; the presenter's laptop publishes it on every move and again every
 *   few seconds, so a phone that joins late catches up within seconds.
 * - Phones publish answers to `/answers/<talk>` and reactions to
 *   `/reactions/<talk>`. AppSync checks and stores each answer, then pushes it
 *   to the screens, which count them.
 * - Only the presenter's laptop moves the slides: `npm run talk:present`
 *   serves the pages on 127.0.0.1 and signs each move. On salih.dev the pages
 *   only follow.
 *
 * Every position carries a session id (a new one per Reset) and a `seq` that
 * only grows, so an old position that arrives late never moves a page back.
 */

export type Role = "phone" | "viewer" | "presenter";

/** Where the talk is, as published on `/slides/<talk>`. */
export type Position = Readonly<{
  session: string;
  seq: number;
  slide: number;
  step: number;
  reactionsOn: boolean;
  openCheckin: CheckinNumber | null;
}>;

/** The laptop's `GET .../snapshot`: the position plus this session's stored answers. */
export type Snapshot = Readonly<{
  position: Position;
  votes: Readonly<Record<string, Readonly<Record<string, Mood>>>>;
}>;

type Votes = Record<CheckinNumber, Record<string, Mood>>;

type ControlBody =
  | Readonly<{ type: "position"; slide: number; step: number; reactionsOn: boolean; openCheckin: CheckinNumber | null }>
  | Readonly<{ type: "reset" }>
  | Readonly<{ type: "simulate"; checkin: CheckinNumber; moods: readonly Mood[] }>;

type BusMessage = Readonly<{ type: "position"; position: Position }> | Readonly<{ type: "snapshot"; snapshot: Snapshot }>;

/** No position for this long means the laptop has stopped: phones close any open check-in. */
const QUIET_MS = 20000;
/** Answers arrive in bursts; redraw at most this often. */
const EMIT_EVERY_MS = 150;
/** At most this many floating reactions per second, so a burst stays readable. */
const MAX_FLOATS_PER_SECOND = 15;
const ANSWER_ATTEMPTS = 4;
const SESSION_CHARS = /^[a-z0-9]{8,32}$/;
const CLIENT_ID = /^[0-9a-f]{16}$/;

function isInt(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
}

export function parsePosition(value: unknown): Position | null {
  if (typeof value !== "object" || value === null) return null;
  const v = value as Record<string, unknown>;
  if (typeof v.session !== "string" || !SESSION_CHARS.test(v.session)) return null;
  // Integer from the laptop server; a laptop tab's own provisional move ends in .5.
  if (typeof v.seq !== "number" || !Number.isFinite(v.seq) || v.seq < 0) return null;
  if (!isInt(v.slide, 1, 99) || !isInt(v.step, 0, 19) || typeof v.reactionsOn !== "boolean") return null;
  const open = v.openCheckin;
  if (open !== null && !CHECKINS.includes(open as CheckinNumber)) return null;
  return {
    session: v.session,
    seq: v.seq as number,
    slide: v.slide,
    step: v.step,
    reactionsOn: v.reactionsOn,
    openCheckin: (open as CheckinNumber | null) ?? null,
  };
}

export function parseSnapshot(value: unknown): Snapshot | null {
  if (typeof value !== "object" || value === null) return null;
  const v = value as Record<string, unknown>;
  const position = parsePosition(v.position);
  if (!position) return null;
  const votes: Record<string, Record<string, Mood>> = {};
  const raw = typeof v.votes === "object" && v.votes !== null ? (v.votes as Record<string, unknown>) : {};
  for (const n of CHECKINS) {
    const entry = raw[String(n)];
    const clean: Record<string, Mood> = {};
    if (typeof entry === "object" && entry !== null) {
      for (const [client, mood] of Object.entries(entry as Record<string, unknown>)) {
        if (MOODS.includes(mood as Mood)) clean[client] = mood as Mood;
      }
    }
    votes[String(n)] = clean;
  }
  return { position, votes };
}

function emptyVotes(): Votes {
  return { 1: {}, 2: {}, 3: {}, 4: {} };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export class EventsChannel implements LiveChannel {
  readonly canControl: boolean;
  private readonly role: Role;
  private readonly talk: string;
  private readonly api: string;
  private readonly socket: EventsSocket;
  private position: Position | null = null;
  private votes: Votes = emptyVotes();
  private current: LiveState = INITIAL_STATE;
  private lastHeard = 0;
  private problem: string | null = null;
  private emitTimer: number | null = null;
  private floatsThisSecond = 0;
  private floatWindow = 0;
  private readonly queue: ControlBody[] = [];
  private sending = false;
  private readonly bus: BroadcastChannel | null;
  private readonly stateListeners = new Set<(state: LiveState) => void>();
  private readonly reactionListeners = new Set<(event: ReactionEvent) => void>();
  private readonly problemListeners = new Set<(message: string | null) => void>();

  constructor(
    options: Readonly<{
      config: EventsConfig;
      role: Role;
      talk: string;
      /** The laptop server's base path for snapshot and control (presenter only). */
      api: string;
      snapshot: Snapshot | null;
    }>,
  ) {
    this.role = options.role;
    this.canControl = options.role === "presenter";
    this.talk = options.talk;
    this.api = options.api;
    this.socket = new EventsSocket(options.config);
    if (options.snapshot) this.adoptSnapshot(options.snapshot);

    this.socket.subscribe(`/slides/${this.talk}`, (payload) => this.receivePosition(payload));
    if (this.role !== "phone") {
      this.socket.subscribe(`/answers/${this.talk}`, (payload) => this.receiveAnswer(payload));
      this.socket.subscribe(`/reactions/${this.talk}`, (payload) => this.receiveReaction(payload));
    }

    let downSince: number | null = null;
    this.socket.onStatus((connected) => {
      downSince = connected ? null : Date.now();
      if (connected && this.problem?.startsWith("Reconnecting")) this.setProblem(null);
    });
    window.setInterval(() => {
      if (downSince !== null && Date.now() - downSince > 3000) this.setProblem("Reconnecting to the live check-ins.");
      // A phone stops showing an open check-in once the laptop goes quiet.
      if (!this.canControl && this.position && Date.now() - this.lastHeard > QUIET_MS) this.rebuild();
    }, 1000);

    // Laptop tabs (screen, presenter view, clicker window) share moves at once.
    this.bus = this.canControl ? new BroadcastChannel(`talk-live-events:${this.talk}`) : null;
    this.bus?.addEventListener("message", (event: MessageEvent<unknown>) => this.receiveBus(event.data));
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
        if (this.canControl) this.enqueue({ type: "reset" });
        return;
      case "go":
      case "reactions":
      case "open-checkin": {
        if (!this.canControl || !this.position) return;
        const next = reduce(this.current, command);
        // A provisional seq: newer than the last confirmed position, older
        // than whatever the laptop server confirms next.
        this.move({
          session: this.position.session,
          seq: Math.floor(this.position.seq) + 0.5,
          slide: next.slide,
          step: next.step,
          reactionsOn: next.reactionsOn,
          openCheckin: next.openCheckin,
        });
        this.enqueue({
          type: "position",
          slide: next.slide,
          step: next.step,
          reactionsOn: next.reactionsOn,
          openCheckin: next.openCheckin,
        });
        return;
      }
    }
  }

  react(kind: ReactionKind): void {
    if (!this.current.reactionsOn) return;
    void this.socket.publish(`/reactions/${this.talk}`, [{ kind }]);
  }

  myAnswer(checkin: CheckinNumber): Mood | undefined {
    if (!this.position) return undefined;
    const raw = localStorage.getItem(this.answerKey(this.position.session, checkin));
    const mood = Number(raw);
    return raw !== null && MOODS.includes(mood as Mood) ? (mood as Mood) : undefined;
  }

  simulate(checkin: CheckinNumber, moods: readonly Mood[]): void {
    if (this.canControl) this.enqueue({ type: "simulate", checkin, moods });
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

  // --- the room ---

  private answerKey(session: string, checkin: CheckinNumber): string {
    return `talk-live:answer:${session}:${checkin}`;
  }

  private async answer(checkin: CheckinNumber, mood: Mood): Promise<void> {
    const position = this.position;
    if (!position) return;
    const client = clientId();
    if (!CLIENT_ID.test(client)) return;
    for (let attempt = 0; attempt < ANSWER_ATTEMPTS; attempt++) {
      const [result] = await this.socket.publish(`/answers/${this.talk}`, [
        { session: position.session, checkin, mood, client },
      ]);
      if (result?.ok) {
        localStorage.setItem(this.answerKey(position.session, checkin), String(mood));
        if (this.problem?.startsWith("Couldn't send")) this.setProblem(null);
        // The state itself didn't change, but this phone's answer did: redraw.
        this.emitNow(true);
        return;
      }
      // A full room answering at once: wait a moment, at a random point so
      // the retries spread out.
      await sleep(400 + Math.random() * 1200 * (attempt + 1));
    }
    this.setProblem("Couldn't send your answer. Try again.");
    this.emitNow(true);
  }

  private receivePosition(payload: unknown): void {
    const position = parsePosition(payload);
    if (!position) return;
    this.lastHeard = Date.now();
    if (this.position && position.seq < this.position.seq) return;
    this.applyPosition(position);
  }

  private applyPosition(position: Position): void {
    const newSession = this.position?.session !== position.session;
    this.position = position;
    if (newSession) this.votes = emptyVotes();
    this.emitNow();
  }

  private receiveAnswer(payload: unknown): void {
    if (typeof payload !== "object" || payload === null || !this.position) return;
    const a = payload as Record<string, unknown>;
    if (a.session !== this.position.session) return;
    if (!CHECKINS.includes(a.checkin as CheckinNumber) || !MOODS.includes(a.mood as Mood)) return;
    if (typeof a.client !== "string" || a.client.length === 0 || a.client.length > 64) return;
    this.votes[a.checkin as CheckinNumber][a.client] = a.mood as Mood;
    this.emitSoon();
  }

  private receiveReaction(payload: unknown): void {
    if (typeof payload !== "object" || payload === null || !this.current.reactionsOn) return;
    const kind = (payload as Record<string, unknown>).kind;
    if (!REACTIONS.includes(kind as ReactionKind)) return;
    const second = Math.floor(Date.now() / 1000);
    if (second !== this.floatWindow) {
      this.floatWindow = second;
      this.floatsThisSecond = 0;
    }
    if (this.floatsThisSecond >= MAX_FLOATS_PER_SECOND) return;
    this.floatsThisSecond += 1;
    const event: ReactionEvent = { kind: kind as ReactionKind, id: randomId() };
    for (const listener of this.reactionListeners) listener(event);
  }

  // --- the presenter's laptop ---

  private move(position: Position): void {
    this.position = position;
    this.bus?.postMessage({ type: "position", position } satisfies BusMessage);
    this.emitNow();
  }

  private receiveBus(data: unknown): void {
    if (typeof data !== "object" || data === null) return;
    const message = data as Record<string, unknown>;
    if (message.type === "position") {
      const position = parsePosition(message.position);
      if (position && (!this.position || position.seq >= this.position.seq || position.session !== this.position.session)) {
        this.applyPosition(position);
      }
    } else if (message.type === "snapshot") {
      const snapshot = parseSnapshot(message.snapshot);
      if (snapshot) this.adoptSnapshot(snapshot);
    }
  }

  private adoptSnapshot(snapshot: Snapshot): void {
    this.position = snapshot.position;
    const votes = emptyVotes();
    for (const n of CHECKINS) Object.assign(votes[n], snapshot.votes[String(n)] ?? {});
    this.votes = votes;
    this.emitNow();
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
      const ok = await this.control(body);
      if (!ok) {
        // The move didn't happen: show where the talk really is.
        this.queue.length = 0;
        await this.resync();
      }
    }
    this.sending = false;
  }

  private async control(body: ControlBody): Promise<boolean> {
    try {
      const response = await fetch(`${this.api}/control`, {
        method: "POST",
        // The custom header makes this a non-simple request, so another site
        // open in the same browser can't send it to the laptop server.
        headers: { "content-type": "application/json", "x-talk-live": "1" },
        body: JSON.stringify(body),
      });
      const parsed: unknown = response.ok ? await response.json() : null;
      const snapshot = parseSnapshot(parsed);
      if (!snapshot) {
        const detail = parsed === null ? await response.text().catch(() => "") : "";
        this.setProblem(`Couldn't move the slides (${response.status}). ${detail.slice(0, 160)}`.trim());
        return false;
      }
      this.setProblem(null);
      if (body.type === "reset") {
        this.adoptSnapshot(snapshot);
        this.bus?.postMessage({ type: "snapshot", snapshot } satisfies BusMessage);
      } else if (this.queue.length === 0) {
        this.move(snapshot.position);
      }
      return true;
    } catch {
      this.setProblem("Couldn't reach the presenter server. Is `npm run talk:present` still running?");
      return false;
    }
  }

  private async resync(): Promise<void> {
    try {
      const response = await fetch(`${this.api}/snapshot`, { cache: "no-store" });
      const snapshot = response.ok ? parseSnapshot(await response.json()) : null;
      if (snapshot) {
        this.adoptSnapshot(snapshot);
        this.bus?.postMessage({ type: "snapshot", snapshot } satisfies BusMessage);
      }
    } catch {
      // The problem line already says what's wrong.
    }
  }

  // --- state for the pages ---

  private emitSoon(): void {
    if (this.emitTimer !== null) return;
    this.emitTimer = window.setTimeout(() => {
      this.emitTimer = null;
      this.emitNow();
    }, EMIT_EVERY_MS);
  }

  private emitNow(force = false): void {
    if (this.emitTimer !== null) {
      window.clearTimeout(this.emitTimer);
      this.emitTimer = null;
    }
    this.rebuild(force);
  }

  private rebuild(force = false): void {
    const p = this.position;
    const quiet = !this.canControl && p !== null && Date.now() - this.lastHeard > QUIET_MS;
    const next =
      p === null
        ? INITIAL_STATE
        : (parseState({
            version: 1,
            slide: p.slide,
            step: p.step,
            reactionsOn: p.reactionsOn && !quiet,
            openCheckin: quiet ? null : p.openCheckin,
            answers: this.votes,
          }) ?? INITIAL_STATE);
    // Heartbeats repeat the same position every few seconds: redraw only on a change.
    if (!force && JSON.stringify(next) === JSON.stringify(this.current)) return;
    this.current = next;
    for (const listener of this.stateListeners) listener(next);
  }

  private setProblem(message: string | null): void {
    if (message === this.problem) return;
    this.problem = message;
    for (const listener of this.problemListeners) listener(message);
  }
}
