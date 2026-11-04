/**
 * A small client for an AppSync Event API's WebSocket, with the public API
 * key (talk-live feature).
 *
 * One connection carries every subscription. It reconnects with jittered
 * exponential backoff, re-subscribes after a reconnect, and treats a missing
 * keep-alive (`ka`) as a dead connection. Publishing waits for the
 * connection and resolves with AppSync's per-event answer.
 */

export type EventsConfig = Readonly<{
  /** `https://<id>.appsync-api.<region>.amazonaws.com/event` */
  http: string;
  /** `wss://<id>.appsync-realtime-api.<region>.amazonaws.com/event/realtime` */
  realtime: string;
  apiKey: string;
  /** The presenter sign-in (Cognito hosted page), when the site has one. */
  authUrl?: string;
  clientId?: string;
}>;

export type PublishResult = Readonly<{ ok: boolean; error?: string }>;

type Subscription = {
  readonly channel: string;
  readonly onEvent: (payload: unknown) => void;
  id: string;
};

type Pending = {
  readonly resolve: (result: PublishResult[]) => void;
  readonly count: number;
  readonly timer: number;
};

const PUBLISH_TIMEOUT_MS = 8000;
const MAX_BACKOFF_MS = 15000;

function base64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function newId(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** A data message's `event` is a JSON string, or a list of them. */
function eventPayloads(event: unknown): unknown[] {
  const raw = Array.isArray(event) ? event : [event];
  const out: unknown[] = [];
  for (const item of raw) {
    if (typeof item !== "string") {
      out.push(item);
      continue;
    }
    try {
      out.push(JSON.parse(item) as unknown);
    } catch {
      // Not JSON: ignore it.
    }
  }
  return out;
}

export class EventsSocket {
  private readonly config: EventsConfig;
  private readonly host: string;
  private socket: WebSocket | null = null;
  private open = false;
  private attempt = 0;
  private kaTimer: number | null = null;
  private kaTimeoutMs = 300000;
  private readonly subscriptions = new Set<Subscription>();
  private readonly confirmations = new Map<string, () => void>();
  private readonly pending = new Map<string, Pending>();
  private readonly waiting: (() => void)[] = [];
  private readonly statusListeners = new Set<(connected: boolean) => void>();

  constructor(config: EventsConfig) {
    this.config = config;
    this.host = new URL(config.http).host;
    this.connect();
    // A phone coming back from the lock screen reconnects at once.
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && !this.open) this.reconnectSoon(0);
    });
    window.addEventListener("online", () => {
      if (!this.open) this.reconnectSoon(0);
    });
  }

  get connected(): boolean {
    return this.open;
  }

  onStatus(listener: (connected: boolean) => void): () => void {
    this.statusListeners.add(listener);
    return () => this.statusListeners.delete(listener);
  }

  subscribe(channel: string, onEvent: (payload: unknown) => void): () => void {
    const subscription: Subscription = { channel, onEvent, id: newId() };
    this.subscriptions.add(subscription);
    if (this.open) this.sendSubscribe(subscription);
    return () => {
      this.subscriptions.delete(subscription);
      if (this.open) this.send({ type: "unsubscribe", id: subscription.id });
    };
  }

  /** Subscribes and resolves once AppSync confirms, so a reply can't be missed. */
  async subscribeConfirmed(channel: string, onEvent: (payload: unknown) => void): Promise<() => void> {
    await this.whenOpen();
    const subscription: Subscription = { channel, onEvent, id: newId() };
    const confirmed = new Promise<void>((resolve) => {
      this.confirmations.set(subscription.id, resolve);
      window.setTimeout(resolve, PUBLISH_TIMEOUT_MS);
    });
    this.subscriptions.add(subscription);
    this.send({
      type: "subscribe",
      id: subscription.id,
      channel,
      authorization: { "x-api-key": this.config.apiKey, host: this.host },
    });
    await confirmed;
    this.confirmations.delete(subscription.id);
    return () => {
      this.subscriptions.delete(subscription);
      if (this.open) this.send({ type: "unsubscribe", id: subscription.id });
    };
  }

  /**
   * Publishes up to five events. Resolves with one result per event; never
   * rejects. `authorization` defaults to the public API key; the presenter
   * passes their sign-in token.
   */
  async publish(
    channel: string,
    payloads: readonly unknown[],
    authorization?: Readonly<Record<string, string>>,
  ): Promise<PublishResult[]> {
    await this.whenOpen();
    const id = newId();
    return new Promise((resolve) => {
      const timer = window.setTimeout(() => {
        this.pending.delete(id);
        resolve(payloads.map(() => ({ ok: false, error: "timeout" })));
      }, PUBLISH_TIMEOUT_MS);
      this.pending.set(id, { resolve, count: payloads.length, timer });
      this.send({
        type: "publish",
        id,
        channel,
        events: payloads.map((payload) => JSON.stringify(payload)),
        authorization: { ...(authorization ?? { "x-api-key": this.config.apiKey }), host: this.host },
      });
    });
  }

  // --- internals ---

  private whenOpen(): Promise<void> {
    if (this.open) return Promise.resolve();
    return new Promise((resolve) => this.waiting.push(resolve));
  }

  private connect(): void {
    const header = base64Url(JSON.stringify({ host: this.host, "x-api-key": this.config.apiKey }));
    let socket: WebSocket;
    try {
      socket = new WebSocket(this.config.realtime, ["aws-appsync-event-ws", `header-${header}`]);
    } catch {
      this.reconnectSoon();
      return;
    }
    this.socket = socket;
    socket.addEventListener("open", () => {
      socket.send(JSON.stringify({ type: "connection_init" }));
    });
    socket.addEventListener("message", (event: MessageEvent<unknown>) => {
      if (typeof event.data === "string") this.receive(event.data);
    });
    socket.addEventListener("close", () => {
      if (this.socket !== socket) return;
      this.socket = null;
      this.setOpen(false);
      this.failPending("disconnected");
      this.reconnectSoon();
    });
    socket.addEventListener("error", () => {
      // "close" follows and handles the reconnect.
    });
  }

  private reconnectSoon(delay?: number): void {
    if (this.socket !== null) return;
    const backoff = Math.min(MAX_BACKOFF_MS, 500 * 2 ** this.attempt);
    const wait = delay ?? Math.round(backoff / 2 + Math.random() * (backoff / 2));
    this.attempt += 1;
    window.setTimeout(() => {
      if (this.socket === null) this.connect();
    }, wait);
  }

  private receive(text: string): void {
    let message: Record<string, unknown>;
    try {
      const parsed: unknown = JSON.parse(text);
      if (typeof parsed !== "object" || parsed === null) return;
      message = parsed as Record<string, unknown>;
    } catch {
      return;
    }
    switch (message.type) {
      case "connection_ack": {
        const timeout = Number(message.connectionTimeoutMs);
        if (Number.isFinite(timeout) && timeout > 0) this.kaTimeoutMs = timeout;
        this.attempt = 0;
        this.setOpen(true);
        this.armKeepAlive();
        for (const subscription of this.subscriptions) this.sendSubscribe(subscription);
        for (const resolve of this.waiting.splice(0)) resolve();
        return;
      }
      case "ka":
        this.armKeepAlive();
        return;
      case "data": {
        const subscription = [...this.subscriptions].find((s) => s.id === message.id);
        if (!subscription) return;
        for (const payload of eventPayloads(message.event)) subscription.onEvent(payload);
        return;
      }
      case "publish_success": {
        const id = typeof message.id === "string" ? message.id : "";
        const pending = this.pending.get(id);
        if (!pending) return;
        this.pending.delete(id);
        window.clearTimeout(pending.timer);
        const results: PublishResult[] = Array.from({ length: pending.count }, () => ({ ok: true }));
        const failed = Array.isArray(message.failed) ? (message.failed as unknown[]) : [];
        for (const item of failed) {
          const f = item as Record<string, unknown>;
          const index = Number(f.index);
          if (Number.isInteger(index) && index >= 0 && index < results.length) {
            results[index] = { ok: false, error: typeof f.message === "string" ? f.message : "rejected" };
          }
        }
        pending.resolve(results);
        return;
      }
      case "publish_error": {
        const id = typeof message.id === "string" ? message.id : "";
        const pending = this.pending.get(id);
        if (!pending) return;
        this.pending.delete(id);
        window.clearTimeout(pending.timer);
        pending.resolve(Array.from({ length: pending.count }, () => ({ ok: false, error: "rejected" })));
        return;
      }
      case "subscribe_success": {
        const id = typeof message.id === "string" ? message.id : "";
        this.confirmations.get(id)?.();
        return;
      }
      case "subscribe_error": {
        // A rejected subscription is retried after the next reconnect.
        const id = typeof message.id === "string" ? message.id : "";
        this.confirmations.get(id)?.();
        return;
      }
      default:
        return;
    }
  }

  private sendSubscribe(subscription: Subscription): void {
    subscription.id = newId();
    this.send({
      type: "subscribe",
      id: subscription.id,
      channel: subscription.channel,
      authorization: { "x-api-key": this.config.apiKey, host: this.host },
    });
  }

  private send(message: Readonly<Record<string, unknown>>): void {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(message));
  }

  private armKeepAlive(): void {
    if (this.kaTimer !== null) window.clearTimeout(this.kaTimer);
    this.kaTimer = window.setTimeout(() => {
      // No keep-alive in time: the connection is dead even if it looks open.
      this.socket?.close();
    }, this.kaTimeoutMs);
  }

  private failPending(error: string): void {
    for (const [id, pending] of this.pending) {
      window.clearTimeout(pending.timer);
      pending.resolve(Array.from({ length: pending.count }, () => ({ ok: false, error })));
      this.pending.delete(id);
    }
  }

  private setOpen(open: boolean): void {
    if (this.open === open) return;
    this.open = open;
    for (const listener of this.statusListeners) listener(open);
  }
}
