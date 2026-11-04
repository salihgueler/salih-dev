import { PresenterAuth } from "./auth";
import { LocalChannel, type LiveChannel } from "./channel";
import { EventsChannel, type Role } from "./events-channel";
import type { EventsConfig } from "./events-socket";
import { TALK_ID } from "./slides";

const PRODUCTION_HOSTS = new Set(["salih.dev", "www.salih.dev"]);

function meta(name: string): string | null {
  return document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`)?.content ?? null;
}

/** The public AppSync and sign-in config the page was built with. */
function eventsConfig(): EventsConfig | null {
  const raw = meta("talk-live-config");
  if (raw === null) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null) return null;
    const v = value as Record<string, unknown>;
    if (typeof v.http !== "string" || typeof v.realtime !== "string" || typeof v.apiKey !== "string") return null;
    if (v.http === "" || v.realtime === "" || v.apiKey === "") return null;
    return {
      http: v.http,
      realtime: v.realtime,
      apiKey: v.apiKey,
      ...(typeof v.authUrl === "string" && v.authUrl !== "" ? { authUrl: v.authUrl } : {}),
      ...(typeof v.clientId === "string" && v.clientId !== "" ? { clientId: v.clientId } : {}),
    };
  } catch {
    return null;
  }
}

/**
 * Picks how this page talks to the others:
 *
 * - with the live config (salih.dev, or a page marked `talk-live=network` for
 *   a local test server): the live room. A presenter page that is signed in
 *   may move the slides; the join page is always a phone.
 * - otherwise (`npm run dev`, `astro preview`): one browser's tabs, for rehearsing.
 */
export async function connectChannel(role: Role): Promise<LiveChannel> {
  const config = eventsConfig();
  const live = meta("talk-live") === "network" || PRODUCTION_HOSTS.has(window.location.hostname);
  if (config && live) {
    const auth =
      config.authUrl !== undefined && config.clientId !== undefined
        ? new PresenterAuth({ authUrl: config.authUrl, clientId: config.clientId })
        : null;
    // Coming back from the sign-in page: finish it before joining.
    if (auth && role !== "phone") await auth.finishSignIn();
    return new EventsChannel({ config, role, talk: TALK_ID, auth });
  }
  if (PRODUCTION_HOSTS.has(window.location.hostname)) {
    console.error("talk-live: this page was built without the live config, so it can't join the room.");
  }
  return new LocalChannel();
}
