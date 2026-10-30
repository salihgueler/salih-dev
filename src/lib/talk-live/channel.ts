import { INITIAL_STATE, parseState, reduce } from "./state";
import type { CheckinNumber, LiveCommand, LiveState, Mood, ReactionEvent, ReactionKind } from "./types";
import { REACTIONS } from "./types";

/**
 * How the screen, presenter and audience pages talk to each other.
 *
 * - `LocalChannel` (this file): every tab in one browser shares state through
 *   localStorage and a BroadcastChannel. It is what `npm run dev` uses, for
 *   rehearsing on one laptop.
 * - `EventsChannel` (events-channel.ts): on salih.dev, every page joins the
 *   talk's AppSync Event API. The signed-in presenter moves the slides from any
 *   device; everyone else follows.
 *
 * `connectChannel` (connect.ts) picks one. The pages only see this interface.
 */
export interface LiveChannel {
  /** Whether this page may move the slides. */
  readonly canControl: boolean;
  /** Whether this page can offer a presenter sign-in. */
  readonly canSignIn: boolean;
  state(): LiveState;
  send(command: LiveCommand): void;
  react(kind: ReactionKind): void;
  /** This browser's answer to a check-in, if it sent one. */
  myAnswer(checkin: CheckinNumber): Mood | undefined;
  /** Rehearsal only: add made-up answers to a check-in. */
  simulate(checkin: CheckinNumber, moods: readonly Mood[]): void;
  onState(listener: (state: LiveState) => void): () => void;
  onReaction(listener: (event: ReactionEvent) => void): () => void;
  /** A problem the presenter should see (null when it clears). */
  onProblem(listener: (message: string | null) => void): () => void;
  /** Goes to the presenter sign-in, and comes back to this page. */
  signIn(): void;
  signOut(): void;
}

const STORAGE_KEY = "talk-live:who-teaches-the-developers:v1";
const CHANNEL_NAME = "talk-live:who-teaches-the-developers";

type Message =
  | Readonly<{ type: "state"; state: LiveState }>
  | Readonly<{ type: "reaction"; event: ReactionEvent }>;

function randomId(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export class LocalChannel implements LiveChannel {
  readonly canControl = true;
  /** Rehearsal in one browser needs no sign-in. */
  readonly canSignIn = false;
  private current: LiveState;
  private readonly bus: BroadcastChannel;
  private readonly stateListeners = new Set<(state: LiveState) => void>();
  private readonly reactionListeners = new Set<(event: ReactionEvent) => void>();

  constructor() {
    this.current = this.load();
    this.bus = new BroadcastChannel(CHANNEL_NAME);
    this.bus.addEventListener("message", (event: MessageEvent<unknown>) => {
      this.receive(event.data);
    });
    // Another tab may write storage while this one was in the background.
    window.addEventListener("storage", (event) => {
      if (event.key !== STORAGE_KEY) return;
      this.current = this.load();
      this.emitState();
    });
  }

  state(): LiveState {
    return this.current;
  }

  send(command: LiveCommand): void {
    // Re-read storage first so two tabs writing close together do not drop
    // each other's answers.
    const next = reduce(this.load(), command);
    this.current = next;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    this.bus.postMessage({ type: "state", state: next } satisfies Message);
    this.emitState();
  }

  react(kind: ReactionKind): void {
    if (!this.current.reactionsOn) return;
    const event: ReactionEvent = { kind, id: randomId() };
    this.bus.postMessage({ type: "reaction", event } satisfies Message);
    // The sending tab sees its own reaction too.
    for (const listener of this.reactionListeners) listener(event);
  }

  onState(listener: (state: LiveState) => void): () => void {
    this.stateListeners.add(listener);
    return () => this.stateListeners.delete(listener);
  }

  onReaction(listener: (event: ReactionEvent) => void): () => void {
    this.reactionListeners.add(listener);
    return () => this.reactionListeners.delete(listener);
  }

  myAnswer(checkin: CheckinNumber): Mood | undefined {
    return this.current.answers[checkin][clientId()];
  }

  simulate(checkin: CheckinNumber, moods: readonly Mood[]): void {
    for (const mood of moods) {
      this.send({ type: "answer", checkin, client: `sim-${randomId()}`, mood });
    }
  }

  onProblem(): () => void {
    // Nothing between tabs of one browser can fail in a way worth showing.
    return () => undefined;
  }

  signIn(): void {
    // Not needed: every tab of one browser may move the slides.
  }

  signOut(): void {
    // Not needed: see signIn.
  }

  private load(): LiveState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return (raw && parseState(JSON.parse(raw))) || INITIAL_STATE;
    } catch {
      return INITIAL_STATE;
    }
  }

  private receive(data: unknown): void {
    if (typeof data !== "object" || data === null) return;
    const message = data as Record<string, unknown>;
    if (message.type === "state") {
      const state = parseState(message.state);
      if (!state) return;
      this.current = state;
      this.emitState();
    } else if (message.type === "reaction") {
      const event = message.event as Record<string, unknown> | undefined;
      const kind = event?.kind;
      const id = event?.id;
      if (!REACTIONS.includes(kind as ReactionKind) || typeof id !== "string") return;
      if (!this.current.reactionsOn) return;
      for (const listener of this.reactionListeners) {
        listener({ kind: kind as ReactionKind, id });
      }
    }
  }

  private emitState(): void {
    for (const listener of this.stateListeners) listener(this.current);
  }
}

/** A stable anonymous id for this browser, used to count one answer per person. */
export function clientId(): string {
  const key = "talk-live:client";
  let id = localStorage.getItem(key);
  if (!id) {
    id = randomId();
    localStorage.setItem(key, id);
  }
  return id;
}

export { randomId };
