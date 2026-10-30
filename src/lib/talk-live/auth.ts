/**
 * The presenter's sign-in for the live talk (talk-live feature).
 *
 * Cognito's hosted sign-in page with the authorization-code flow and PKCE,
 * for a public client (no secret in the page). The presenter signs in once on
 * each device; the refresh token keeps them signed in for 30 days.
 *
 * Tokens stay in this browser's localStorage, so the screen, presenter view
 * and clicker in one browser share one sign-in.
 */

export type AuthConfig = Readonly<{
  /** `https://<prefix>.auth.<region>.amazoncognito.com` */
  authUrl: string;
  clientId: string;
}>;

type Tokens = Readonly<{ idToken: string; refreshToken: string; expiresAt: number }>;
type Pending = Readonly<{ verifier: string; state: string; redirect: string }>;

const TOKENS_KEY = "talk-live:presenter";
const PENDING_KEY = "talk-live:sign-in";
/** Refresh this long before the ID token expires. */
const REFRESH_EARLY_MS = 5 * 60 * 1000;

function randomString(bytes: number): string {
  const values = new Uint8Array(bytes);
  crypto.getRandomValues(values);
  return base64Url(values);
}

function base64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function challengeFor(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return base64Url(new Uint8Array(digest));
}

/** The `exp` claim of a JWT, in milliseconds, or 0 when it can't be read. */
function expiryOf(jwt: string): number {
  const part = jwt.split(".")[1];
  if (!part) return 0;
  try {
    const json = atob(part.replace(/-/g, "+").replace(/_/g, "/"));
    const exp = (JSON.parse(json) as { exp?: unknown }).exp;
    return typeof exp === "number" ? exp * 1000 : 0;
  } catch {
    return 0;
  }
}

/**
 * This page's address as registered with Cognito: with a trailing slash.
 * salih.dev also serves `/clicker` without one, and Cognito refuses any return
 * address it doesn't know (`redirect_mismatch`), so never send the raw path.
 */
function redirectUri(): string {
  const path = window.location.pathname.replace(/index\.html$/, "");
  return `${window.location.origin}${path.endsWith("/") ? path : `${path}/`}`;
}

function readTokens(): Tokens | null {
  try {
    const raw = localStorage.getItem(TOKENS_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Record<string, unknown>;
    if (typeof v.idToken !== "string" || typeof v.refreshToken !== "string" || typeof v.expiresAt !== "number") {
      return null;
    }
    return { idToken: v.idToken, refreshToken: v.refreshToken, expiresAt: v.expiresAt };
  } catch {
    return null;
  }
}

export class PresenterAuth {
  private readonly config: AuthConfig;
  private refreshing: Promise<string | null> | null = null;

  constructor(config: AuthConfig) {
    this.config = config;
  }

  signedIn(): boolean {
    return readTokens() !== null;
  }

  /** Goes to the hosted sign-in page; it comes back to this page. */
  async signIn(): Promise<void> {
    const verifier = randomString(48);
    const state = randomString(16);
    const redirect = redirectUri();
    sessionStorage.setItem(PENDING_KEY, JSON.stringify({ verifier, state, redirect } satisfies Pending));
    const params = new URLSearchParams({
      response_type: "code",
      client_id: this.config.clientId,
      redirect_uri: redirect,
      scope: "openid",
      state,
      code_challenge: await challengeFor(verifier),
      code_challenge_method: "S256",
    });
    window.location.assign(`${this.config.authUrl}/oauth2/authorize?${params.toString()}`);
  }

  /** Finishes a sign-in, if this page load is the redirect back. True when it signed in. */
  async finishSignIn(): Promise<boolean> {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    const state = params.get("state");
    if (code === null && params.get("error") === null) return false;
    const raw = sessionStorage.getItem(PENDING_KEY);
    sessionStorage.removeItem(PENDING_KEY);
    // Drop the code from the address bar either way.
    window.history.replaceState(null, "", window.location.pathname);
    if (code === null || raw === null) return false;
    let pending: Pending;
    try {
      pending = JSON.parse(raw) as Pending;
    } catch {
      return false;
    }
    if (pending.state !== state) return false;
    const tokens = await this.token({
      grant_type: "authorization_code",
      code,
      redirect_uri: pending.redirect,
      code_verifier: pending.verifier,
    });
    return tokens !== null;
  }

  /** A valid ID token for publishing, refreshed when it is close to expiring. Null when signed out. */
  async idToken(): Promise<string | null> {
    const tokens = readTokens();
    if (!tokens) return null;
    if (tokens.expiresAt - Date.now() > REFRESH_EARLY_MS) return tokens.idToken;
    this.refreshing ??= this.token({ grant_type: "refresh_token", refresh_token: tokens.refreshToken })
      .then((fresh) => fresh?.idToken ?? null)
      .finally(() => {
        this.refreshing = null;
      });
    return this.refreshing;
  }

  signOut(): void {
    localStorage.removeItem(TOKENS_KEY);
  }

  private async token(body: Record<string, string>): Promise<Tokens | null> {
    try {
      const response = await fetch(`${this.config.authUrl}/oauth2/token`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ client_id: this.config.clientId, ...body }).toString(),
      });
      if (!response.ok) {
        // A refresh token that no longer works means signing in again.
        if (body.grant_type === "refresh_token") this.signOut();
        return null;
      }
      const value = (await response.json()) as Record<string, unknown>;
      if (typeof value.id_token !== "string") return null;
      const previous = readTokens();
      const refreshToken =
        typeof value.refresh_token === "string" ? value.refresh_token : (previous?.refreshToken ?? "");
      if (refreshToken === "") return null;
      const tokens: Tokens = { idToken: value.id_token, refreshToken, expiresAt: expiryOf(value.id_token) };
      localStorage.setItem(TOKENS_KEY, JSON.stringify(tokens));
      return tokens;
    } catch {
      return null;
    }
  }
}
