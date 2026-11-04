import { SITE_ORIGIN } from "../../config/site-origin";
import { drawDrawing, drawFace, drawQr, drawReaction, ACCENT, FAINT, INK } from "./drawings";
import { answersText, ui } from "./i18n";
import { JOIN_PATH, SLIDES, slidesFor } from "./slides";
import { stats } from "./state";
import type { CheckinAnswers, Lang, LiveState, ReactionKind, Screen } from "./types";
import { MOODS } from "./types";

/**
 * Renders the audience screen: a 1920x1080 stage scaled to the window.
 * Design: full-bleed drawing with a one-line caption strip (direction C),
 * with one big number for data slides (from direction B).
 */

const SVG_NS = "http://www.w3.org/2000/svg";

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function svg(className: string): SVGSVGElement {
  const node = document.createElementNS(SVG_NS, "svg");
  node.setAttribute("class", className);
  return node;
}

/**
 * The join link in the QR code always points at salih.dev, because the screen
 * may be served from the presenter's laptop (127.0.0.1), which phones can't reach.
 */
export function joinUrl(): string {
  return new URL(JOIN_PATH, SITE_ORIGIN).toString();
}

function caption(text: string, meta: string): HTMLElement {
  const strip = el("div", "tl-caption");
  strip.append(el("p", "tl-caption-text", text), el("p", "tl-caption-meta", meta));
  return strip;
}

function qrBlock(href: string, label: string): HTMLElement {
  const box = el("div", "tl-qr");
  const code = svg("tl-qr-code");
  drawQr(code, href);
  box.append(code, el("p", "tl-qr-label", label));
  return box;
}

function meta(slideNumber: number): string {
  return `${slideNumber} / ${SLIDES.length}`;
}

/** Dots stacking under each face. `baseline` answers show as hollow dots. */
export function drawDots(
  target: SVGSVGElement,
  answers: CheckinAnswers,
  baseline: CheckinAnswers | null,
): void {
  while (target.firstChild) target.removeChild(target.firstChild);
  const width = 1600;
  const height = 560;
  target.setAttribute("viewBox", `0 0 ${width} ${height}`);
  const now = stats(answers);
  const before = baseline ? stats(baseline) : null;
  const biggest = Math.max(1, ...MOODS.map((m) => Math.max(now.counts[m], before?.counts[m] ?? 0)));
  const colWidth = width / 5;
  const floor = height - 40;
  // Small rooms get fewer, bigger dots per row; big rooms pack in and, past
  // what fits, one dot stands for several answers.
  const perRow = biggest <= 25 ? 5 : 10;
  const maxRows = perRow === 5 ? 9 : 18;
  const perDot = Math.max(1, Math.ceil(biggest / (perRow * maxRows)));
  const rowsNeeded = Math.max(1, Math.ceil(biggest / perDot / perRow));
  const byWidth = (colWidth - 40) / (perRow * 2);
  const byHeight = (floor - 20) / (rowsNeeded * 2);
  const r = Math.max(9, Math.min(26, byWidth, byHeight));

  const ground = document.createElementNS(SVG_NS, "line");
  ground.setAttribute("x1", "0");
  ground.setAttribute("x2", String(width));
  ground.setAttribute("y1", String(floor + 6));
  ground.setAttribute("y2", String(floor + 6));
  ground.setAttribute("stroke", INK);
  ground.setAttribute("stroke-width", "3");
  target.appendChild(ground);

  for (const mood of MOODS) {
    const cx = mood * colWidth + colWidth / 2;
    const filled = Math.round(now.counts[mood] / perDot);
    const hollow = before ? Math.round(before.counts[mood] / perDot) : 0;
    const total = Math.max(filled, hollow);
    for (let i = 0; i < total; i++) {
      const col = i % perRow;
      const row = Math.floor(i / perRow);
      const x = cx - (perRow - 1) * r + col * r * 2;
      const y = floor - r - row * r * 2;
      const dot = document.createElementNS(SVG_NS, "circle");
      // A little wobble so the dots look placed by hand.
      const wobble = ((i * 37 + mood * 11) % 7) - 3;
      dot.setAttribute("cx", String(x + wobble * 0.4));
      dot.setAttribute("cy", String(y + wobble * 0.3));
      dot.setAttribute("r", String(r * 0.85 + (wobble % 2) * 0.6));
      if (i < filled) {
        dot.setAttribute("fill", mood >= 3 ? ACCENT : INK);
      } else {
        dot.setAttribute("fill", "none");
        dot.setAttribute("stroke", FAINT);
        dot.setAttribute("stroke-width", "2.4");
      }
      target.appendChild(dot);
    }
  }
}

function faceRow(): HTMLElement {
  const row = el("div", "tl-faces");
  for (const mood of MOODS) {
    const face = svg("tl-face");
    drawFace(face, mood);
    row.appendChild(face);
  }
  return row;
}

function checkinScreen(state: LiveState, n: 1 | 2 | 3 | 4, slideNumber: number): HTMLElement {
  const lang = state.lang;
  // Check-in 1 is where the room joins, so its QR code leads the slide.
  const root = el("div", `tl-screen tl-checkin${n === 1 ? " tl-checkin-first" : ""}`);
  const plot = svg("tl-dots");
  plot.dataset.live = "dots";
  drawDots(plot, state.answers[n], n > 1 ? state.answers[1] : null);
  const count = el("p", "tl-count");
  count.dataset.live = "count";
  root.append(
    plot,
    faceRow(),
    qrBlock(joinUrl(), ui(lang, "scanToJoin")),
    count,
    caption(ui(lang, "checkinQuestion"), `${ui(lang, "checkinOf", { n })} · ${meta(slideNumber)}`),
  );
  updateLive(root, state);
  return root;
}

function compareScreen(state: LiveState, slideNumber: number): HTMLElement {
  const lang = state.lang;
  const root = el("div", "tl-screen tl-compare");
  const first = stats(state.answers[1]);
  const last = stats(state.answers[4]);
  const delta = Math.round(last.steadyShare - first.steadyShare);
  const figure = el("p", "tl-figure", `${delta > 0 ? "+" : ""}${delta}`);
  const line = el(
    "p",
    "tl-figure-line",
    delta >= 0 ? ui(lang, "compareUp") : ui(lang, "compareDown"),
  );
  const pair = el("div", "tl-compare-pair");
  for (const [label, answers] of [
    [ui(lang, "compareLabel", { n: 1 }), state.answers[1]],
    [ui(lang, "compareLabel", { n: 4 }), state.answers[4]],
  ] as const) {
    const side = el("div", "tl-compare-side");
    const plot = svg("tl-dots tl-dots-small");
    drawDots(plot, answers, null);
    side.append(el("p", "tl-compare-label", `${label} · ${answersText(lang, stats(answers).total)}`), plot);
    pair.appendChild(side);
  }
  root.append(figure, line, pair, caption(ui(lang, "compareCaption"), meta(slideNumber)));
  return root;
}

/** A paragraph where text between backticks shows as inline code. */
function withInlineCode(className: string, text: string): HTMLElement {
  const p = el("p", className);
  text.split("`").forEach((part, i) => {
    if (part === "") return;
    p.appendChild(i % 2 === 1 ? el("code", "tl-chat-inline", part) : document.createTextNode(part));
  });
  return p;
}

type ChatScreen = Extract<Screen, { kind: "chat" }>;

/** A chat assistant answering a question, drawn like a chat app. */
function chatScreen(screen: ChatScreen, lang: Lang, m: string): HTMLElement {
  const root = el("div", "tl-screen tl-chat");
  const win = el("div", "tl-chat-window");
  const bar = el("div", "tl-chat-bar");
  bar.appendChild(el("p", "tl-chat-brand", "ChatGPT"));
  const body = el("div", "tl-chat-body");
  const reply = el("div", "tl-chat-reply");
  const code = el("div", "tl-chat-code");
  const head = el("div", "tl-chat-code-head");
  head.append(el("span", "", screen.codeLang), el("span", "", ui(lang, "chatCopy")));
  const pre = el("pre", "tl-chat-pre");
  pre.appendChild(el("code", "", screen.code));
  code.append(head, pre);
  reply.append(withInlineCode("tl-chat-text", screen.answer), code, withInlineCode("tl-chat-text", screen.answerAfter));
  body.appendChild(el("p", "tl-chat-user", screen.question));
  if (screen.answered) body.appendChild(reply);
  const composer = el("div", "tl-chat-composer");
  composer.append(el("span", "tl-chat-placeholder", ui(lang, "chatPlaceholder")), el("span", "tl-chat-send", "↑"));
  win.append(bar, body, composer);
  root.append(win, caption(screen.caption, m));
  return root;
}

export function renderScreen(state: LiveState): HTMLElement {
  const slide = slidesFor(state.lang)[state.slide - 1];
  const screen: Screen | undefined = slide?.steps[state.step];
  if (!slide || !screen) return el("div", "tl-screen");
  const lang = state.lang;
  const m = meta(slide.number);

  switch (screen.kind) {
    case "title": {
      const root = el("div", "tl-screen tl-title");
      const art = svg("tl-art tl-art-title");
      drawDrawing(art, screen.drawing, 5, lang);
      const text = el("div", "tl-title-text");
      text.append(el("h1", "tl-title-heading", screen.title), el("p", "tl-title-byline", screen.byline));
      root.append(text, art);
      return root;
    }
    case "drawing": {
      const root = el("div", "tl-screen tl-drawing");
      const art = svg("tl-art");
      drawDrawing(art, screen.drawing, screen.reveal, lang);
      root.appendChild(art);
      if (screen.photo) {
        const photo = document.createElement("img");
        photo.className = "tl-photo";
        photo.src = screen.photo.src;
        photo.alt = screen.photo.alt;
        photo.decoding = "async";
        root.appendChild(photo);
      }
      if (screen.qr) {
        const href = screen.qr.href.startsWith("/")
          ? new URL(screen.qr.href, SITE_ORIGIN).toString()
          : screen.qr.href;
        root.appendChild(qrBlock(href, screen.qr.label));
      }
      if (screen.caption) root.appendChild(caption(screen.caption, m));
      return root;
    }
    case "number": {
      const layout = screen.drawingFirst ? " tl-number-chart" : screen.drawing ? " tl-number-art" : "";
      const root = el("div", `tl-screen tl-number${layout}`);
      const text = el("div", "tl-number-text");
      text.append(
        el("p", `tl-figure${screen.figure.length > 6 ? " tl-figure-long" : ""}`, screen.figure),
        el("p", "tl-figure-line", screen.line),
      );
      if (screen.ask) text.appendChild(el("p", "tl-ask", screen.ask));
      if (screen.sourceHref) {
        const source = el("p", "tl-source");
        const link = document.createElement("a");
        link.href = screen.sourceHref;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = screen.source;
        source.appendChild(link);
        text.appendChild(source);
      } else {
        text.appendChild(el("p", "tl-source", screen.source));
      }
      root.appendChild(text);
      if (screen.drawing) {
        const art = svg("tl-art tl-art-side");
        drawDrawing(art, screen.drawing, 5, lang);
        root.appendChild(art);
      }
      root.appendChild(el("p", "tl-corner", m));
      return root;
    }
    case "statement": {
      const root = el("div", "tl-screen tl-statement");
      const long = screen.text.length > 60 ? " tl-statement-long" : "";
      root.append(el("p", `tl-statement-text${long}`, screen.text), el("p", "tl-corner", m));
      return root;
    }
    case "chat":
      return chatScreen(screen, lang, m);
    case "checkin":
      return checkinScreen(state, screen.checkin, slide.number);
    case "compare":
      return compareScreen(state, slide.number);
    case "applause": {
      const root = el("div", "tl-screen tl-applause");
      root.dataset.lang = lang;
      const art = svg("tl-art tl-art-clap");
      drawReaction(art, "clap");
      const count = el("p", "tl-clap-count", "");
      count.dataset.live = "claps";
      root.append(
        art,
        el("p", "tl-statement-text tl-applause-text", ui(lang, "applause")),
        count,
        el("p", "tl-corner", m),
      );
      return root;
    }
  }
}

/** Count a clap on the applause slide. */
export function countClap(root: HTMLElement): void {
  const count = root.querySelector<HTMLElement>('[data-live="claps"]');
  if (!count) return;
  const next = Number(count.dataset.count ?? "0") + 1;
  count.dataset.count = String(next);
  const lang = root.dataset.lang === "tr" ? "tr" : "en";
  count.textContent = next === 1 ? ui(lang, "clapsOne") : ui(lang, "clapsMany", { n: next });
}

/** Refresh only the live parts (dots, counts) without redrawing the slide. */
export function updateLive(root: HTMLElement, state: LiveState): void {
  const screen = SLIDES[state.slide - 1]?.steps[state.step];
  if (screen?.kind !== "checkin") return;
  const n = screen.checkin;
  const plot = root.querySelector<SVGSVGElement>('[data-live="dots"]');
  if (plot) drawDots(plot, state.answers[n], n > 1 ? state.answers[1] : null);
  const count = root.querySelector<HTMLElement>('[data-live="count"]');
  if (count) {
    const total = stats(state.answers[n]).total;
    count.textContent = `${answersText(state.lang, total)}${n > 1 ? ` · ${ui(state.lang, "hollowDots")}` : ""}`;
  }
}

/** A drawn reaction floating up from the bottom of the stage. */
export function floatReaction(layer: HTMLElement, kind: ReactionKind): void {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const node = svg("tl-float");
  drawReaction(node, kind);
  const x = 8 + Math.random() * 84;
  node.style.left = `${x}%`;
  layer.appendChild(node);
  if (reduced) {
    node.classList.add("tl-float-still");
    window.setTimeout(() => node.remove(), 1600);
    return;
  }
  const drift = (Math.random() - 0.5) * 120;
  const animation = node.animate(
    [
      { transform: "translate(-50%, 0) scale(0.6)", opacity: 0 },
      { transform: "translate(-50%, -120px) scale(1)", opacity: 1, offset: 0.15 },
      { transform: `translate(calc(-50% + ${drift}px), -760px) scale(1)`, opacity: 0 },
    ],
    { duration: 3200 + Math.random() * 800, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
  );
  animation.addEventListener("finish", () => node.remove());
}
