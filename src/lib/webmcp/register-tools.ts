/**
 * Browser-side WebMCP tool registration.
 *
 * Feature: webmcp
 *
 * Registers read-only tools on `document.modelContext` so an in-browser agent
 * can find Salih's posts, talks, and events by calling declared tools instead
 * of scraping the page. It is a progressive enhancement: in a browser without
 * WebMCP this does nothing at all, and the page is unchanged.
 *
 * The content tools are defined once in `./content-tools.ts` and shared with
 * the remote MCP server. Data comes from the baked `/api/webmcp-index.json`
 * (fetched lazily on the first tool call, then reused). Agent input is treated
 * as untrusted: each value is re-checked at runtime regardless of the declared
 * schema, because the platform does not promise schema validation.
 */

import {
  CONTENT_TOOLS,
  optionalString,
  type ContentToolContext,
  type MarkdownResult,
} from "./content-tools";
import { normalize } from "./queries";
import type { SiteIndex } from "./site-index";

const INDEX_PATH = "/api/webmcp-index.json";

let indexPromise: Promise<SiteIndex> | null = null;

/** Fetches the index once per page; a failed fetch is retried on the next call. */
function loadIndex(signal: AbortSignal): Promise<SiteIndex> {
  indexPromise ??= fetch(INDEX_PATH, { signal, credentials: "omit" })
    .then(async (response) => {
      if (!response.ok) throw new Error(`Index request failed (${response.status})`);
      return (await response.json()) as SiteIndex;
    })
    .catch((error: unknown) => {
      indexPromise = null;
      throw error;
    });
  return indexPromise;
}

async function fetchMarkdown(markdownUrl: string, signal: AbortSignal): Promise<MarkdownResult> {
  // Same-origin path of the Markdown alternate; the canonical URL stays in the post.
  const response = await fetch(new URL(markdownUrl).pathname, {
    signal,
    credentials: "omit",
    headers: { Accept: "text/markdown" },
  });
  if (!response.ok) return { ok: false, status: response.status };
  return { ok: true, text: await response.text() };
}

/** Today's date in UTC, the same clock the home page classifies events with. */
function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function toolContext(signal: AbortSignal): ContentToolContext {
  return {
    loadIndex: () => loadIndex(signal),
    fetchMarkdown: (url) => fetchMarkdown(url, signal),
    today: today(),
  };
}

const readOnly = { readOnlyHint: true } as const;

async function registerContentTools(context: WebMCP.ModelContext): Promise<void> {
  for (const tool of CONTENT_TOOLS) {
    await context.registerTool({
      name: tool.name,
      title: tool.title,
      description: tool.description,
      inputSchema: tool.inputSchema,
      annotations: readOnly,
      execute: (input, { signal }) => tool.run(input, toolContext(signal)),
    });
  }
}

/**
 * On the Talks page, lets the agent drive the visible filter so the person
 * watching sees the same talks the agent is talking about. It clicks the real
 * filter button, so the page's own controller, status message, and
 * `aria-pressed` state stay the single source of truth.
 */
async function registerTalksPageTool(context: WebMCP.ModelContext): Promise<void> {
  const filter = document.querySelector<HTMLElement>("[data-talks-filter]");
  if (filter === null) return;

  await context.registerTool({
    name: "show_talks_on_page",
    title: "Filter the Talks page",
    description:
      "Apply one of the Talks page's own filters so the visitor sees only matching talks. Pass a topic or event type label exactly as the page shows it (get_site_overview lists them), or 'All talks' to reset. Changes only what is shown on this page.",
    inputSchema: {
      type: "object",
      properties: {
        filter: { type: "string", description: "Filter label, for example 'Flutter' or 'All talks'." },
      },
      required: ["filter"],
    },
    execute: (input) => {
      const wanted = optionalString(input.filter);
      if (wanted === undefined) throw new Error("filter must be a non-empty string");

      const buttons = [
        ...filter.querySelectorAll<HTMLButtonElement>("[data-talk-filter-option]"),
      ];
      const available = buttons.map((button) => (button.textContent ?? "").trim());
      const button = buttons.find(
        (candidate) => normalize(candidate.textContent ?? "") === normalize(wanted),
      );
      if (filter.hidden || button === undefined) {
        return { applied: false, reason: "No filter with that label on this page.", available };
      }

      button.click();
      const result = document.querySelector<HTMLElement>("[data-talks-result]");
      const noMatch = document.querySelector<HTMLElement>("[data-talks-no-match]");
      const visible = document.querySelectorAll("[data-talk-card]:not([hidden])").length;
      return {
        applied: true,
        filter: (button.textContent ?? "").trim(),
        visibleTalks: visible,
        message: (result?.hidden === false ? result.textContent : noMatch?.textContent)?.trim() ?? "",
      };
    },
  });
}

/** Registers every tool this page offers. A no-op without WebMCP support. */
export async function registerWebMcpTools(): Promise<void> {
  const context = document.modelContext;
  if (context === undefined) return;

  try {
    await registerContentTools(context);
    await registerTalksPageTool(context);
  } catch (error: unknown) {
    // A registration failure must never break the page for the human visitor.
    console.warn("WebMCP tool registration failed", error);
  }
}
