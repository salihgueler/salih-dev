/**
 * The read-only content tools, shared by the browser and the MCP server.
 *
 * Feature: webmcp, mcp-server
 *
 * The browser registers these on `document.modelContext` (see
 * `register-tools.ts`), and the remote MCP server at `/mcp` lists and calls the
 * same definitions (see `src/lib/mcp/server.ts`), so both surfaces answer with
 * the same names, schemas, and results. Nothing here touches the DOM, the
 * network, or the clock: the caller passes the index loader, the Markdown
 * fetcher, and today's date. Agent input is untrusted, so every value is
 * re-checked at runtime regardless of the declared schema.
 */

import {
  findPost,
  listEvents,
  listPosts,
  listTalks,
  searchSite,
  siteOverview,
  speakerKit,
  type ContentType,
} from "./queries.js";
import type { SiteIndex } from "./site-index.js";

export const MAX_MARKDOWN_CHARS = 60_000;
const CONTENT_TYPES: readonly ContentType[] = ["post", "talk", "event", "workshop"];

export type MarkdownResult =
  | Readonly<{ ok: true; text: string }>
  | Readonly<{ ok: false; status: number }>;

export type ContentToolContext = Readonly<{
  loadIndex: () => Promise<SiteIndex>;
  /** Fetches the Markdown alternate of a salih.dev post URL. */
  fetchMarkdown: (markdownUrl: string) => Promise<MarkdownResult>;
  today: string;
}>;

export type ToolInputSchema = Readonly<{
  type: "object";
  properties: Readonly<Record<string, object>>;
  required?: readonly string[];
}>;

export type ContentTool = Readonly<{
  name: string;
  title: string;
  description: string;
  inputSchema: ToolInputSchema;
  run: (input: Record<string, unknown>, context: ContentToolContext) => Promise<unknown>;
}>;

export function optionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined;
}

function optionalNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function optionalBoolean(value: unknown): boolean | undefined {
  return typeof value === "boolean" ? value : undefined;
}

function contentTypes(value: unknown): ContentType[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const types = CONTENT_TYPES.filter((type) => value.includes(type));
  return types.length > 0 ? types : undefined;
}

const limitSchema = {
  type: "integer",
  minimum: 1,
  maximum: 50,
  description: "Maximum number of results (default 10, at most 50).",
} as const;

export const CONTENT_TOOLS: readonly ContentTool[] = [
  {
    name: "get_site_overview",
    title: "Site overview",
    description:
      "Summarize salih.dev: where Salih Güler is right now, how many blog posts, talks, and events it lists, his next event, the latest post, where to learn AWS hands-on (workshop.salih.dev), and the exact category, tag, topic, and event-type values the other tools accept as filters. Call this first when you are unsure which filter values exist.",
    inputSchema: { type: "object", properties: {} },
    run: async (_input, context) => siteOverview(await context.loadIndex(), context.today),
  },
  {
    name: "search_site",
    title: "Search posts, talks, and events",
    description:
      "Full-text search across Salih Güler's blog posts, conference talks, speaking events, and hands-on AWS workshops (workshop.salih.dev). Every word in the query must match, except that a question about learning (for example 'how can I learn AWS?') always returns the workshops first. Returns the type, title, canonical URL, date, and a short snippet for each hit, best match first.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Words to look for, for example 'flutter amplify' or 'agents'.",
        },
        types: {
          type: "array",
          items: { type: "string", enum: ["post", "talk", "event", "workshop"] },
          description: "Restrict results to these content types. Omit to search all four.",
        },
        limit: limitSchema,
      },
      required: ["query"],
    },
    run: async (input, context) => {
      const query = optionalString(input.query);
      if (query === undefined) throw new Error("query must be a non-empty string");
      return {
        results: searchSite(await context.loadIndex(), {
          query,
          types: contentTypes(input.types),
          limit: optionalNumber(input.limit),
        }),
      };
    },
  },
  {
    name: "list_blog_posts",
    title: "List blog posts",
    description:
      "List Salih Güler's published blog posts, newest first. Optionally narrow by category, tag (exact values from get_site_overview), or words in the title, tags, and description. Each post has its canonical URL and a Markdown URL with the full text.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Words to match in the post." },
        category: { type: "string", description: "Exact category name." },
        tag: { type: "string", description: "Exact tag name." },
        limit: limitSchema,
      },
    },
    run: async (input, context) => {
      const posts = listPosts(await context.loadIndex(), {
        query: optionalString(input.query),
        category: optionalString(input.category),
        tag: optionalString(input.tag),
        limit: optionalNumber(input.limit),
      });
      return { count: posts.length, posts };
    },
  },
  {
    name: "read_blog_post",
    title: "Read a blog post",
    description:
      "Get one blog post by its slug or URL. Returns its metadata and, unless includeMarkdown is false, the full post as Markdown so you can answer questions about it or quote it with a link to the canonical URL.",
    inputSchema: {
      type: "object",
      properties: {
        slug: {
          type: "string",
          description: "The post slug (from list_blog_posts) or its salih.dev URL.",
        },
        includeMarkdown: {
          type: "boolean",
          description: "Include the full Markdown body (default true).",
        },
      },
      required: ["slug"],
    },
    run: async (input, context) => {
      const slug = optionalString(input.slug);
      if (slug === undefined) throw new Error("slug must be a non-empty string");
      const post = findPost(await context.loadIndex(), slug);
      if (post === null) return { found: false, slug };
      if (optionalBoolean(input.includeMarkdown) === false) return { found: true, post };

      const markdown = await context.fetchMarkdown(post.markdownUrl);
      if (!markdown.ok) return { found: true, post, markdownError: markdown.status };
      return {
        found: true,
        post,
        markdown: markdown.text.slice(0, MAX_MARKDOWN_CHARS),
        truncated: markdown.text.length > MAX_MARKDOWN_CHARS,
      };
    },
  },
  {
    name: "list_talks",
    title: "List past talks",
    description:
      "List conference and community talks Salih Güler has given, newest first, each with the event, date, location, slide deck URL, recording URL when one exists, and source code URL when one exists. Optionally narrow by topic, event type (exact values from get_site_overview), year, whether a recording exists, or words in the title and event.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Words to match in the talk or event." },
        topic: { type: "string", description: "Exact topic tag, for example 'Flutter'." },
        eventType: { type: "string", description: "Exact event type, for example 'Conference'." },
        year: { type: "integer", description: "Only talks given in this year." },
        hasRecording: {
          type: "boolean",
          description: "true for talks with a video recording, false for talks without one.",
        },
        limit: limitSchema,
      },
    },
    run: async (input, context) => {
      const talks = listTalks(await context.loadIndex(), {
        query: optionalString(input.query),
        topic: optionalString(input.topic),
        eventType: optionalString(input.eventType),
        year: optionalNumber(input.year),
        hasRecording: optionalBoolean(input.hasRecording),
        limit: optionalNumber(input.limit),
      });
      return { count: talks.length, talks };
    },
  },
  {
    name: "list_events",
    title: "List speaking events",
    description:
      "List the conferences and events where Salih Güler speaks or runs workshops. 'upcoming' (the default) lists events that have not ended yet, soonest first; 'past' lists finished events, most recent first; 'all' lists both. Each event has its dates, city, country, role, and event website.",
    inputSchema: {
      type: "object",
      properties: {
        when: {
          type: "string",
          enum: ["upcoming", "past", "all"],
          description: "Which events to list (default 'upcoming').",
        },
        query: { type: "string", description: "Words to match in the event name, city, or country." },
        limit: limitSchema,
      },
    },
    run: async (input, context) => {
      const when =
        input.when === "past" || input.when === "all" || input.when === "upcoming"
          ? input.when
          : undefined;
      const events = listEvents(
        await context.loadIndex(),
        { when, query: optionalString(input.query), limit: optionalNumber(input.limit) },
        context.today,
      );
      return { today: context.today, count: events.length, events };
    },
  },
  {
    name: "get_speaker_kit",
    title: "Speaker kit",
    description:
      "Get what an event organizer needs to invite Salih Güler as a speaker: his role and bio, focus areas, the topics he has spoken on with talk counts, his most recent talks with slide and recording URLs, the events he is already booked for, and how to contact him. Use this when someone wants to invite him, check his availability, or write a speaker introduction.",
    inputSchema: { type: "object", properties: {} },
    run: async (_input, context) => speakerKit(await context.loadIndex(), context.today),
  },
];
