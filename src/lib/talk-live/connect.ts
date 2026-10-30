import { LocalChannel, type LiveChannel } from "./channel";
import { EventsChannel, parseSnapshot, type Role, type Snapshot } from "./events-channel";
import type { EventsConfig } from "./events-socket";
import { TALK_ID } from "./slides";

/** The laptop server's routes for this talk (snapshot and control). */
export const PRESENTER_API = `/api/live/${TALK_ID}`;

const PRODUCTION_HOSTS = new Set(["salih.dev", "www.salih.dev"]);

function meta(name: string): string | null {
  return document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`)?.content ?? null;
}

/** The public AppSync config the page was built (or served) with. */
function eventsConfig(): EventsConfig | null {
  const raw = meta("talk-live-config");
  if (raw === null) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null) return null;
    const v = value as Record<string, unknown>;
    if (typeof v.http !== "string" || typeof v.realtime !== "string" || typeof v.apiKey !== "string") return null;
    if (v.http === "" || v.realtime === "" || v.apiKey === "") return null;
    return { http: v.http, realtime: v.realtime, apiKey: v.apiKey };
  } catch {
    return null;
  }
}

async function fetchSnapshot(): Promise<Snapshot | null> {
  try {
    const response = await fetch(`${PRESENTER_API}/snapshot`, { cache: "no-store" });
    return response.ok ? parseSnapshot(await response.json()) : null;
  } catch {
    return null;
  }
}

/**
 * Picks how this page talks to the others:
 *
 * - `<meta name="talk-live" content="presenter">`, which only the local
 *   `npm run talk:present` server adds: the live room, and this page may move
 *   the slides (the join page stays a phone);
 * - on salih.dev (or `content="network"` for a local test server): the live
 *   room, following only;
 * - otherwise (`npm run dev`, `astro preview`): one browser's tabs, for rehearsing.
 */
export async function connectChannel(role: Exclude<Role, "presenter">): Promise<LiveChannel> {
  const mode = meta("talk-live");
  const config = eventsConfig();
  if (config && mode === "presenter" && role !== "phone") {
    return new EventsChannel({ config, role: "presenter", talk: TALK_ID, api: PRESENTER_API, snapshot: await fetchSnapshot() });
  }
  if (config && (mode === "presenter" || mode === "network" || PRODUCTION_HOSTS.has(window.location.hostname))) {
    return new EventsChannel({ config, role, talk: TALK_ID, api: PRESENTER_API, snapshot: null });
  }
  if (PRODUCTION_HOSTS.has(window.location.hostname)) {
    console.error("talk-live: this page was built without the live config, so it can't join the room.");
  }
  return new LocalChannel();
}
