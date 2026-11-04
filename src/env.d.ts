/// <reference types="astro/client" />
/// <reference types="webmcp-types" />

interface ImportMetaEnv {
  /** The live talk's AppSync Event API (talk-live). Set by the publisher build. */
  readonly PUBLIC_TALK_LIVE_HTTP_URL?: string;
  readonly PUBLIC_TALK_LIVE_REALTIME_URL?: string;
  /** Public by design: it ships in the join page. */
  readonly PUBLIC_TALK_LIVE_API_KEY?: string;
  /** The presenter sign-in (Cognito hosted page) and its public client id. */
  readonly PUBLIC_TALK_LIVE_AUTH_URL?: string;
  readonly PUBLIC_TALK_LIVE_CLIENT_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare namespace App {
  interface Locals {
    /**
     * Whether the `readerCounts` flag is on for this visitor. Set by the
     * render middleware on request-time renders of a blog post; absent (off)
     * in the static build and on baked pages.
     */
    readerCounts?: boolean;
    /** Whether the `comments` flag is on for this visitor. Same rules. */
    comments?: boolean;
  }
}
