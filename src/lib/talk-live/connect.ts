import { LocalChannel, type LiveChannel } from "./channel";
import { NetworkChannel, parseServerState, type ServerState } from "./network-channel";
import { TALK_ID } from "./slides";

/** The talk's live endpoint, on the same origin as the page. */
export const LIVE_API = `/api/live/${TALK_ID}`;

const PRODUCTION_HOSTS = new Set(["salih.dev", "www.salih.dev"]);

async function fetchState(): Promise<ServerState | null> {
  try {
    const response = await fetch(`${LIVE_API}/state`, { cache: "no-store" });
    return response.ok ? parseServerState(await response.json()) : null;
  } catch {
    return null;
  }
}

/**
 * Picks how this page talks to the others:
 *
 * - `<meta name="talk-live" content="presenter">`, which only the local
 *   `npm run talk:present` server adds: the network, and this page may move
 *   the slides;
 * - on salih.dev (or `content="network"` for a local test server): the
 *   network, read-only, for phones and anyone following along;
 * - otherwise (`npm run dev`, `astro preview`): one browser's tabs, for rehearsing.
 */
export async function connectChannel(): Promise<LiveChannel> {
  const mode = document.querySelector<HTMLMetaElement>('meta[name="talk-live"]')?.content;
  if (mode === "presenter") {
    return new NetworkChannel({ api: LIVE_API, canControl: true, initial: await fetchState() });
  }
  if (mode === "network" || PRODUCTION_HOSTS.has(window.location.hostname)) {
    // Even if the first poll fails, keep trying: a phone in the room must never
    // fall back to a channel nobody else is on.
    return new NetworkChannel({ api: LIVE_API, canControl: false, initial: await fetchState() });
  }
  return new LocalChannel();
}
