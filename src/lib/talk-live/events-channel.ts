import type { PresenterAuth } from "./auth";
import type { LiveChannel } from "./channel";
import { clientId, randomId } from "./channel";
import { EventsSocket, type EventsConfig } from "./events-socket";
import { INITIAL_STATE, parseState, reduce } from "./state";
import type {
  CheckinNumber,
  Lang,
  LiveCommand,
  LiveState,
  Mood,
  ReactionEvent,
  ReactionKind,
} from "./types";
import { CHECKINS, MOODS, REACTIONS, isLang } from "./types";

/**
 * The live channel for a real room, over the talk's AppSync Event API.
 *
 * Feature: talk-live (DEPLOY.md section 14).
 *
 * - Every page holds one WebSocket. `/slides/<talk>` carries where the talk is.
 * - The presenter signs in on any device (Cognito) and moves the slides from
 *   the screen, the presenter view or the clicker on salih.dev. Each move is
 *   published with the sign-in token and stored as the talk's state.
 * - A signed-in page also repeats the position every few seconds (a
 *   heartbeat), so a phone that joins late catches up. When several are open,
 *   whoever hears another's heartbeat waits, so about one goes out every 3 s.
 * - Phones publish answers and reactions with the public key. AppSync checks
 *   and stores each answer, then pushes it to the screens, which count them.
 * - A page that opens reads the stored state (and a screen, the session's
 *   answers) through `/sync/<talk>/<request>`.
 *
 * Every position carries a session id (new per Reset) and a `seq` that only
 * grows, so an old position that arrives late never moves a page back.
 */

export type Role = "phone" | "viewer";

/** Where the talk is, as published on `/slides/<talk>`. */
export type Position = Readonly<{
  session: string;
  seq: number;
  /** The talk language. Older positions have none: English. */
  lang: Lang;
  slide: number;
  step: number;
  reactionsOn: boolean;
  openCheckin: CheckinNumber | null;
}>;

type Votes = Record<CheckinNumber, Record<string, Mood>>;

type BusMessage = Readonly<{ type: "position"; position: Position }>;

/** No position for this long means nobody is presenting: phones close any open check-in. */
const QUIET_MS = 20000;
const HEARTBEAT_MS = 3000;
/** Answers arrive in bursts; redraw at most this often. */
const EMIT_EVERY_MS = 150;
/**
 * Reactions from a phone are queued: the first tap goes at once, and taps
 * after it go out together, up to five per publish (AppSync's batch limit),
 * at most one publish per interval. A tap beyond the queue's size is dropped.
 */
const REACTION_BATCH = 5;
const REACTION_EVERY_MS = 800;
const MAX_QUEUED_REACTIONS = 20;
/** The screen floats reactions one after another, this far apart... */
const FLOAT_SPACING_MS = 70;
/** ...and drops one that would have to wait longer than this, so a flood stays readable. */
const MAX_FLOAT_BACKLOG_MS = 1500;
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
  if (!isInt(v.seq, 0, Number.MAX_SAFE_INTEGER)) return null;
  if (!isInt(v.slide, 1, 99) || !isInt(v.step, 0, 19) || typeof v.reactionsOn !== "boolean") return null;
  const open = v.openCheckin;
  if (open !== null && !CHECKINS.includes(open as CheckinNumber)) return null;
  return {
    session: v.session,
    seq: v.seq,
    lang: isLang(v.lang) ? v.lang : "en",
    slide: v.slide,
    step: v.step,
    reactionsOn: v.reactionsOn,
    openCheckin: (open as CheckinNumber | null) ?? null,
  };
}

function emptyVotes(): Votes {
  return { 1: {}, 2: {}, 3: {}, 4: {} };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function newSession(): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

export class EventsChannel implements LiveChannel {
  readonly canControl: boolean;
  private readonly role: Role;
  private readonly talk: string;
  private readonly auth: PresenterAuth | null;
  private readonly socket: EventsSocket;
  private position: Position | null = null;
  private votes: Votes = emptyVotes();
  private current: LiveState = INITIAL_STATE;
  private lastHeard = 0;
  private problem: string | null = null;
  private emitTimer: number | null = null;
  private beatTimer: number | null = null;
  private nextFloatAt = 0;
  private reactionQueue: ReactionKind[] = [];
  private reactionTimer: number | null = null;
  private lastReactionSend = 0;
  private moving: Promise<void> = Promise.resolve();
  private readonly bus: BroadcastChannel | null;
  private readonly stateListeners = new Set<(state: LiveState) => void>();
  private readonly reactionListeners = new Set<(event: ReactionEvent) => void>();
  private readonly problemListeners = new Set<(message: string | null) => void>();

  constructor(options: Readonly<{ config: EventsConfig; role: Role; talk: string; auth: PresenterAuth | null }>) {
    this.role = options.role;
    this.talk = options.talk;
    this.auth = options.auth;
    this.canControl = options.role !== "phone" && options.auth !== null && options.auth.signedIn();
    this.socket = new EventsSocket(options.config);

    this.socket.subscribe(`/slides/${this.talk}`, (payload) => this.receivePosition(payload));
    if (this.role !== "phone") {
      this.socket.subscribe(`/answers/${this.talk}`, (payload) => this.receiveAnswer(payload));
      this.socket.subscribe(`/reactions/${this.talk}`, (payload) => this.receiveReaction(payload));
    }

    let downSince: number | null = null;
    this.socket.onStatus((connected) => {
      downSince = connected ? null : Date.now();
      if (connected) {
        if (this.problem?.startsWith("Reconnecting")) this.setProblem(null);
        // Anything may have changed while the connection was down.
        void this.syncState();
      }
    });
    window.setInterval(() => {
      if (downSince !== null && Date.now() - downSince > 3000) this.setProblem("Reconnecting to the live room.");
      // A phone stops showing an open check-in once nobody is presenting.
      if (!this.canControl && this.position && Date.now() - this.lastHeard > QUIET_MS) this.rebuild();
    }, 1000);

    // Pages in one browser (screen, presenter view, clicker) share moves at once.
    this.bus = this.canControl ? new BroadcastChannel(`talk-live-events:${this.talk}`) : null;
    this.bus?.addEventListener("message", (event: MessageEvent<unknown>) => this.receiveBus(event.data));
    if (this.canControl) this.scheduleBeat();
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
        // A new session keeps the talk language.
        if (this.canControl) {
          this.move({ session: newSession(), lang: this.position?.lang ?? "en", slide: 1, step: 0, reactionsOn: true, openCheckin: null });
        }
        return;
      case "go":
      case "reactions":
      case "language":
      case "open-checkin": {
        if (!this.canControl || !this.position) return;
        const next = reduce(this.current, command);
        this.move({
          session: this.position.session,
          lang: next.lang,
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
    if (!this.current.reactionsOn || this.reactionQueue.length >= MAX_QUEUED_REACTIONS) return;
    this.reactionQueue.push(kind);
    this.sendReactionsSoon();
  }

  private sendReactionsSoon(): void {
    if (this.reactionTimer !== null) return;
    const wait = Math.max(0, this.lastReactionSend + REACTION_EVERY_MS - Date.now());
    this.reactionTimer = window.setTimeout(() => {
      this.reactionTimer = null;
      // Reactions turned off while these waited: drop them.
      if (!this.current.reactionsOn) {
        this.reactionQueue = [];
        return;
      }
      const batch = this.reactionQueue.splice(0, REACTION_BATCH);
      if (batch.length === 0) return;
      this.lastReactionSend = Date.now();
      void this.socket.publish(`/reactions/${this.talk}`, batch.map((kind) => ({ kind })));
      if (this.reactionQueue.length > 0) this.sendReactionsSoon();
    }, wait);
  }

  myAnswer(checkin: CheckinNumber): Mood | undefined {
    if (!this.position) return undefined;
    const raw = localStorage.getItem(this.answerKey(this.position.session, checkin));
    const mood = Number(raw);
    return raw !== null && MOODS.includes(mood as Mood) ? (mood as Mood) : undefined;
  }

  /** Rehearsal: made-up answers, sent the way phones send them. */
  simulate(checkin: CheckinNumber, moods: readonly Mood[]): void {
    const position = this.position;
    if (!this.canControl || !position) return;
    void (async () => {
      const answers = moods.map((mood) => ({ session: position.session, checkin, mood, client: randomId() }));
      const batches: (typeof answers)[] = [];
      for (let i = 0; i < answers.length; i += 5) batches.push(answers.slice(i, i + 5));
      // All at once, like a room answering.
      await Promise.all(batches.map((batch) => this.socket.publish(`/answers/${this.talk}`, batch)));
    })();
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
    // Someone else is keeping the room up to date: wait before repeating it.
    if (this.canControl) this.scheduleBeat();
    if (this.position && position.seq < this.position.seq) return;
    this.applyPosition(position);
  }

  private applyPosition(position: Position): void {
    const newSession = this.position !== null && this.position.session !== position.session;
    const first = this.position === null;
    this.position = position;
    if (newSession) this.votes = emptyVotes();
    if ((first || newSession) && this.role !== "phone") void this.syncVotes(position.session);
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
    // A batch arrives at once: float its reactions one after another.
    const now = Date.now();
    const due = Math.max(now, this.nextFloatAt);
    if (due - now > MAX_FLOAT_BACKLOG_MS) return;
    this.nextFloatAt = due + FLOAT_SPACING_MS;
    const event: ReactionEvent = { kind: kind as ReactionKind, id: randomId() };
    window.setTimeout(() => {
      for (const listener of this.reactionListeners) listener(event);
    }, due - now);
  }

  // --- reading what is stored ---

  /** One request on a private `/sync` channel: subscribe, publish, wait for the reply. */
  private async request(payload: Readonly<Record<string, string>>): Promise<Record<string, unknown> | null> {
    const id = newSession();
    const channel = `/sync/${this.talk}/${id}`;
    let resolveReply: (value: Record<string, unknown> | null) => void = () => undefined;
    const reply = new Promise<Record<string, unknown> | null>((resolve) => {
      resolveReply = resolve;
      window.setTimeout(() => resolve(null), 8000);
    });
    const unsubscribe = await this.socket.subscribeConfirmed(channel, (data) => {
      if (typeof data === "object" && data !== null) resolveReply(data as Record<string, unknown>);
    });
    const [result] = await this.socket.publish(channel, [payload]);
    const value = result?.ok ? await reply : null;
    unsubscribe();
    return value;
  }

  private async syncState(): Promise<void> {
    const reply = await this.request({ want: "state" });
    const position = parsePosition(reply?.state ?? null);
    if (position && (!this.position || position.seq >= this.position.seq)) {
      // When the presenter last published, by AppSync's clock (so a phone's
      // wrong clock doesn't matter): a recent one means someone is presenting.
      const ago = Number(reply?.now) - Number(reply?.updatedAt);
      if (Number.isFinite(ago) && ago >= 0) this.lastHeard = Math.max(this.lastHeard, Date.now() - ago * 1000);
      this.applyPosition(position);
    } else if (!this.position && this.canControl && reply !== null && reply.state === null) {
      // Nothing stored yet: start the first session.
      this.move({ session: newSession(), lang: "en", slide: 1, step: 0, reactionsOn: true, openCheckin: null });
    }
  }

  private async syncVotes(session: string): Promise<void> {
    const reply = await this.request({ want: "votes", session });
    if (!reply || reply.session !== session || this.position?.session !== session || !Array.isArray(reply.votes)) return;
    for (const entry of reply.votes as unknown[]) {
      if (!Array.isArray(entry) || typeof entry[0] !== "string") continue;
      const [checkinText, client] = entry[0].split("#");
      const checkin = Number(checkinText) as CheckinNumber;
      const mood = entry[1] as Mood;
      if (!CHECKINS.includes(checkin) || !MOODS.includes(mood) || !client) continue;
      // An answer that arrived live after the sync started is newer: keep it.
      this.votes[checkin][client] ??= mood;
    }
    this.emitNow();
  }

  // --- the presenter ---

  private move(next: Omit<Position, "seq">): void {
    const previous = this.position;
    const seq = Math.max((previous?.seq ?? 0) + 1, Date.now());
    const position: Position = { ...next, seq };
    if (previous && previous.session !== position.session) this.votes = emptyVotes();
    this.position = position;
    this.bus?.postMessage({ type: "position", position } satisfies BusMessage);
    this.emitNow();
    // Publish in order, one at a time.
    this.moving = this.moving.then(() => this.publishMove(position, false));
  }

  private async publishMove(position: Position, beat: boolean): Promise<void> {
    const token = await this.auth?.idToken();
    if (!token) {
      this.setProblem("You're signed out. Sign in again to move the slides.");
      return;
    }
    const payload = beat ? { ...position, beat: true } : position;
    const [result] = await this.socket.publish(`/slides/${this.talk}`, [payload], { Authorization: token });
    if (result?.ok) {
      if (this.problem?.startsWith("Couldn't move") || this.problem?.startsWith("You're signed out")) this.setProblem(null);
      return;
    }
    if (beat) return;
    this.setProblem(`Couldn't move the slides (${result?.error ?? "no answer"}). Showing where the talk is.`);
    await this.syncState();
  }

  private scheduleBeat(): void {
    if (this.beatTimer !== null) window.clearTimeout(this.beatTimer);
    // A little random, so two open presenter pages don't beat together.
    this.beatTimer = window.setTimeout(() => {
      this.beatTimer = null;
      const position = this.position;
      if (position && document.visibilityState === "visible") {
        this.moving = this.moving.then(() => this.publishMove(position, true));
      }
      this.scheduleBeat();
    }, HEARTBEAT_MS + Math.random() * 1000);
  }

  private receiveBus(data: unknown): void {
    if (typeof data !== "object" || data === null) return;
    const message = data as Record<string, unknown>;
    if (message.type === "position") {
      const position = parsePosition(message.position);
      if (position && (!this.position || position.seq >= this.position.seq)) this.applyPosition(position);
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
            lang: p.lang,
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

  get canSignIn(): boolean {
    return this.auth !== null && this.role !== "phone";
  }

  signIn(): void {
    void this.auth?.signIn();
  }

  signOut(): void {
    this.auth?.signOut();
    window.location.reload();
  }
}
