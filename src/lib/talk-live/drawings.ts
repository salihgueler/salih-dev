import rough from "roughjs";
import type { Options } from "roughjs/bin/core";
import type { RoughSVG } from "roughjs/bin/svg";
import qrcode from "qrcode-generator";

import { word, type WordKey } from "./i18n";
import type { DrawingId, Lang, Mood, ReactionKind } from "./types";
import { NOISE_HEADLINES, QUIET_HEADLINES } from "./slides";
import type { Headline } from "./slides";

/**
 * Hand-drawn visuals for the talk, drawn with rough.js so every slide shares
 * one sketch style. Ink on white, with the salih.dev accent reserved for the
 * one thing the audience should look at. Every drawing uses fixed seeds, so
 * it looks the same each time it is drawn.
 */

export const INK = "#11110f";
export const ACCENT = "#b83b23";
export const MUTED = "#8a8a82";
export const FAINT = "#d6d6cf";
const FONT = "'IBM Plex Mono', ui-monospace, monospace";
const SVG_NS = "http://www.w3.org/2000/svg";

/** The language of the words inside the drawing being drawn (set by drawDrawing). */
let lang: Lang = "en";
const w = (key: WordKey): string => word(lang, key);

type Point = [number, number];

type TextOptions = Readonly<{
  fill?: string;
  anchor?: "start" | "middle" | "end";
  weight?: number;
}>;

class Sketch {
  private readonly rc: RoughSVG;
  private seed: number;

  constructor(
    private readonly svg: SVGSVGElement,
    baseSeed: number,
    private readonly parent: SVGElement = svg,
  ) {
    this.rc = rough.svg(svg);
    this.seed = baseSeed;
  }

  private opts(o: Options = {}): Options {
    this.seed += 7;
    return { stroke: INK, strokeWidth: 2.4, roughness: 1.2, bowing: 1, seed: this.seed, ...o };
  }

  private put(el: SVGElement): SVGElement {
    this.parent.appendChild(el);
    return el;
  }

  group(attrs: Record<string, string> = {}): Sketch {
    const g = document.createElementNS(SVG_NS, "g");
    for (const [k, v] of Object.entries(attrs)) g.setAttribute(k, v);
    this.parent.appendChild(g);
    return new Sketch(this.svg, this.seed + 1000, g);
  }

  rect(x: number, y: number, w: number, h: number, o?: Options): void {
    this.put(this.rc.rectangle(x, y, w, h, this.opts(o)));
  }
  line(x1: number, y1: number, x2: number, y2: number, o?: Options): void {
    this.put(this.rc.line(x1, y1, x2, y2, this.opts(o)));
  }
  circle(cx: number, cy: number, d: number, o?: Options): void {
    this.put(this.rc.circle(cx, cy, d, this.opts(o)));
  }
  ellipse(cx: number, cy: number, w: number, h: number, o?: Options): void {
    this.put(this.rc.ellipse(cx, cy, w, h, this.opts(o)));
  }
  polygon(points: Point[], o?: Options): void {
    this.put(this.rc.polygon(points, this.opts(o)));
  }
  curve(points: Point[], o?: Options): void {
    this.put(this.rc.curve(points, this.opts(o)));
  }
  path(d: string, o?: Options): void {
    this.put(this.rc.path(d, this.opts(o)));
  }
  arc(x: number, y: number, w: number, h: number, start: number, stop: number, o?: Options): void {
    this.put(this.rc.arc(x, y, w, h, start, stop, false, this.opts(o)));
  }

  arrow(x1: number, y1: number, x2: number, y2: number, o: Options = {}): void {
    this.line(x1, y1, x2, y2, o);
    const a = Math.atan2(y2 - y1, x2 - x1);
    const len = 18;
    this.line(x2, y2, x2 - len * Math.cos(a - 0.45), y2 - len * Math.sin(a - 0.45), o);
    this.line(x2, y2, x2 - len * Math.cos(a + 0.45), y2 - len * Math.sin(a + 0.45), o);
  }

  text(x: number, y: number, content: string, size: number, o: TextOptions = {}): void {
    const t = document.createElementNS(SVG_NS, "text");
    t.setAttribute("x", String(x));
    t.setAttribute("y", String(y));
    t.setAttribute("font-family", FONT);
    t.setAttribute("font-size", String(size));
    t.setAttribute("font-weight", String(o.weight ?? 500));
    t.setAttribute("fill", o.fill ?? INK);
    t.setAttribute("text-anchor", o.anchor ?? "middle");
    t.setAttribute("dominant-baseline", "middle");
    const lines = content.split("\n");
    lines.forEach((line, i) => {
      const span = document.createElementNS(SVG_NS, "tspan");
      span.setAttribute("x", String(x));
      span.setAttribute("dy", String(i === 0 ? -((lines.length - 1) * size * 0.62) : size * 1.25));
      span.textContent = line;
      t.appendChild(span);
    });
    this.parent.appendChild(t);
  }

  /** A stick figure; `accent` draws it in the accent color. */
  person(cx: number, top: number, scale = 1, color = INK, seated = false): void {
    const s = scale;
    const o: Options = { stroke: color, strokeWidth: 2.6 };
    this.circle(cx, top + 22 * s, 44 * s, o);
    this.line(cx, top + 44 * s, cx, top + (seated ? 100 : 120) * s, o);
    this.line(cx, top + 66 * s, cx - 30 * s, top + 96 * s, o);
    this.line(cx, top + 66 * s, cx + 30 * s, top + 96 * s, o);
    if (seated) {
      this.line(cx, top + 100 * s, cx + 36 * s, top + 104 * s, o);
      this.line(cx + 36 * s, top + 104 * s, cx + 36 * s, top + 150 * s, o);
    } else {
      this.line(cx, top + 120 * s, cx - 24 * s, top + 170 * s, o);
      this.line(cx, top + 120 * s, cx + 24 * s, top + 170 * s, o);
    }
  }

  /** A squiggly line standing in for text. */
  squiggle(x: number, y: number, w: number, color = MUTED): void {
    const pts: Point[] = [];
    for (let i = 0; i <= 8; i++) pts.push([x + (w * i) / 8, y + (i % 2 === 0 ? -3 : 3)]);
    this.curve(pts, { stroke: color, strokeWidth: 1.8, roughness: 0.8 });
  }

  bubble(x: number, y: number, w: number, h: number, o: Options = {}): void {
    this.rect(x, y, w, h, o);
    this.polygon(
      [
        [x + 26, y + h],
        [x + 18, y + h + 26],
        [x + 50, y + h],
      ],
      { ...o, fill: undefined },
    );
  }
}

const hatch = (color: string, gap = 10): Options => ({
  fill: color,
  fillStyle: "hachure",
  hachureGap: gap,
  fillWeight: 1.3,
});

function clear(svg: SVGSVGElement, width: number, height: number): void {
  while (svg.firstChild) svg.removeChild(svg.firstChild);
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.setAttribute("aria-hidden", "true");
}

/* ------------------------------------------------------------------------ */
/* Drawings                                                                  */
/* ------------------------------------------------------------------------ */

function smallLadder(k: Sketch, x: number, y: number, h: number): void {
  const w = h * 0.38;
  k.line(x, y, x, y + h, { strokeWidth: 2 });
  k.line(x + w, y, x + w, y + h, { strokeWidth: 2 });
  for (let i = 1; i <= 5; i++) {
    const ry = y + h - (h / 6) * i;
    k.line(x, ry, x + w, ry, { strokeWidth: 2, stroke: i === 5 ? ACCENT : INK });
  }
}

function night(svg: SVGSVGElement, together: boolean): void {
  clear(svg, 1000, 520);
  const k = new Sketch(svg, together ? 500 : 100);
  // desk
  k.line(60, 430, 940, 430, { strokeWidth: 3 });
  // lamp and its light
  k.polygon(
    [
      [252, 150],
      [130, 430],
      [470, 430],
    ],
    { stroke: "none", ...hatch(ACCENT, 14), fillWeight: 1 },
  );
  k.line(200, 430, 200, 330, { strokeWidth: 3 });
  k.line(200, 330, 250, 170, { strokeWidth: 3 });
  k.polygon(
    [
      [225, 165],
      [285, 135],
      [300, 175],
    ],
    { fill: INK, fillStyle: "solid" },
  );
  k.ellipse(200, 432, 90, 18);
  // laptop
  k.polygon(
    [
      [430, 250],
      [640, 250],
      [660, 410],
      [410, 410],
    ],
  );
  k.squiggle(460, 300, 120);
  k.squiggle(460, 335, 160);
  k.squiggle(460, 370, 90, ACCENT);
  k.polygon(
    [
      [380, 410],
      [690, 410],
      [710, 430],
      [360, 430],
    ],
  );
  // clock at 11
  k.circle(820, 130, 120);
  k.line(820, 130, 820, 88, { strokeWidth: 3 });
  k.line(820, 130, 797, 92, { strokeWidth: 3, stroke: ACCENT });
  k.text(820, 215, "11:00", 22, { fill: MUTED });
  // the developer(s)
  if (together) {
    k.person(760, 240, 1.05, INK, true);
    k.person(880, 240, 1.05, ACCENT, true);
    smallLadder(k, 40, 300, 120);
  } else {
    k.person(780, 240, 1.05, INK, true);
  }
}

function hand(k: Sketch, cx: number, base: number, scale: number, color: string): void {
  const s = scale;
  const o: Options = { stroke: color, strokeWidth: 2.6 * Math.max(s, 0.7) };
  // forearm
  k.line(cx - 22 * s, base, cx - 26 * s, base - 120 * s, o);
  k.line(cx + 22 * s, base, cx + 26 * s, base - 120 * s, o);
  // palm
  k.rect(cx - 34 * s, base - 200 * s, 68 * s, 84 * s, { ...o, ...(color === ACCENT ? hatch(ACCENT, 9) : {}) });
  // fingers
  const fingers = [-26, -9, 9, 26];
  fingers.forEach((dx, i) => {
    const len = [44, 58, 56, 46][i] ?? 50;
    k.line(cx + dx * s, base - 200 * s, cx + dx * s, base - (200 + len) * s, o);
  });
  // thumb
  k.line(cx - 34 * s, base - 150 * s, cx - 66 * s, base - 186 * s, o);
}

function hands(svg: SVGSVGElement): void {
  clear(svg, 1000, 520);
  const k = new Sketch(svg, 200);
  hand(k, 250, 520, 0.8, MUTED);
  hand(k, 380, 520, 0.95, MUTED);
  hand(k, 690, 520, 0.85, MUTED);
  hand(k, 820, 520, 0.7, MUTED);
  hand(k, 530, 520, 1.6, ACCENT);
}

function helloTokyo(svg: SVGSVGElement): void {
  clear(svg, 1000, 520);
  const k = new Sketch(svg, 300);
  k.rect(40, 50, 560, 420);
  k.line(40, 100, 600, 100);
  [70, 95, 120].forEach((x) => k.circle(x, 75, 14, { strokeWidth: 2 }));
  k.text(70, 150, w("translateComment"), 24, { anchor: "start", fill: MUTED });
  k.text(70, 220, 'print("Hello World")', 28, { anchor: "start" });
  k.arrow(160, 260, 160, 320);
  k.text(70, 370, 'print("こんにちは世界")', 30, { anchor: "start", fill: ACCENT, weight: 600 });
  k.line(70, 395, 470, 397, { stroke: ACCENT, strokeWidth: 2 });
}

const bubbleSpots: readonly Readonly<[number, number, number, number]>[] = [
  [60, 60, 230, 110],
  [330, 40, 200, 100],
  [100, 250, 200, 100],
  [360, 220, 220, 120],
];

function bubbles(k: Sketch, filled: readonly number[]): void {
  bubbleSpots.forEach(([x, y, w, h], i) => {
    if (filled.includes(i)) {
      k.bubble(x, y, w, h, { stroke: ACCENT, strokeWidth: 2.6, ...hatch(ACCENT, 11) });
      k.squiggle(x + 24, y + h / 2 - 12, w - 60, INK);
      k.squiggle(x + 24, y + h / 2 + 16, w - 100, INK);
    } else {
      k.bubble(x, y, w, h, { stroke: FAINT, strokeWidth: 2.2, strokeLineDash: [8, 9] });
    }
  });
}

function pageStack(k: Sketch, x: number, y: number, count: number): void {
  for (let i = count - 1; i >= 0; i--) {
    const px = x + i * 14;
    const py = y - i * 16;
    k.rect(px, py, 220, 280, { fill: "#ffffff", fillStyle: "solid", strokeWidth: 2 });
    if (i === 0) {
      for (let r = 0; r < 7; r++) k.squiggle(px + 24, py + 40 + r * 32, 170);
    }
  }
}

function quiet(svg: SVGSVGElement): void {
  clear(svg, 1000, 520);
  const k = new Sketch(svg, 400);
  bubbles(k, []);
  pageStack(k, 660, 200, 8);
}

function back(svg: SVGSVGElement): void {
  clear(svg, 1000, 520);
  const k = new Sketch(svg, 400);
  bubbles(k, [0, 3]);
  pageStack(k, 660, 200, 8);
}

function megaphone(k: Sketch, x: number, y: number, s: number): void {
  k.polygon([
    [x, y - 24 * s],
    [x + 40 * s, y - 24 * s],
    [x + 150 * s, y - 80 * s],
    [x + 150 * s, y + 80 * s],
    [x + 40 * s, y + 24 * s],
    [x, y + 24 * s],
  ]);
  k.line(x + 40 * s, y + 24 * s, x + 54 * s, y + 80 * s);
  for (let i = 1; i <= 3; i++) {
    k.arc(x + 150 * s, y, 60 * s * i, 120 * s * i, -0.9, 0.9, { stroke: i === 3 ? MUTED : INK });
  }
}

function megaphones(svg: SVGSVGElement): void {
  clear(svg, 1000, 520);
  const k = new Sketch(svg, 600);
  megaphone(k, 40, 140, 1.1);
  megaphone(k, 380, 330, 1.35);
  megaphone(k, 600, 110, 0.85);
}

function postings(svg: SVGSVGElement): void {
  clear(svg, 1000, 520);
  const k = new Sketch(svg, 700);
  const x0 = 80;
  const x1 = 960;
  const base = 440;
  k.line(x0, base, x1, base, { strokeWidth: 2.2 });
  k.line(x0, 60, x0, base, { strokeWidth: 2.2 });
  const years = [2020, 2021, 2022, 2023, 2024, 2025, 2026];
  const xAt = (year: number): number => x0 + ((year - 2020) / 6.5) * (x1 - x0 - 30);
  years.forEach((y) => k.text(xAt(y), base + 34, String(y), 20, { fill: MUTED }));
  const points: Point[] = [
    [xAt(2020), 300],
    [xAt(2020.5), 330],
    [xAt(2021.2), 180],
    [xAt(2022.3), 90],
    [xAt(2023), 250],
    [xAt(2024), 345],
    [xAt(2024.8), 360],
    [xAt(2025.6), 320],
    [xAt(2026.4), 300],
  ];
  k.curve(points, { strokeWidth: 3.2 });
  k.circle(xAt(2022.3), 90, 22, { stroke: ACCENT, fill: ACCENT, fillStyle: "solid" });
  k.text(xAt(2022.3) - 30, 52, w("peak"), 22, { anchor: "end", fill: MUTED });
  // ChatGPT flag, after the fall began
  const fx = xAt(2022.9);
  k.line(fx, base, fx, 120, { stroke: ACCENT, strokeWidth: 2.4 });
  k.polygon(
    [
      [fx, 120],
      [fx + 130, 120],
      [fx + 130, 166],
      [fx, 166],
    ],
    { stroke: ACCENT, ...hatch(ACCENT, 9) },
  );
  k.text(fx + 65, 143, "ChatGPT", 20, { weight: 600 });
}

function copyPaste(svg: SVGSVGElement): void {
  clear(svg, 1000, 460);
  const k = new Sketch(svg, 800);
  k.text(20, 30, "2014  Stack Overflow", 22, { anchor: "start", fill: MUTED });
  const row1: readonly [string, number][] = [
    [w("question"), 20],
    [w("acceptedAnswer"), 220],
    ["Ctrl+C\nCtrl+V", 420],
  ];
  row1.forEach(([label, x], i) => {
    k.rect(x, 60, 160, 90);
    k.text(x + 80, 105, label, 20);
    if (i < row1.length - 1) k.arrow(x + 166, 105, x + 194, 105);
  });
  k.text(20, 240, w("codingAgent"), 22, { anchor: "start", fill: MUTED });
  const row2: readonly [string, number, number][] = [
    [w("prompt"), 20, 170],
    [w("wholeFeature"), 230, 230],
    [w("acceptAll"), 500, 170],
  ];
  row2.forEach(([label, x, w], i) => {
    k.rect(x, 270, w, 150);
    k.text(x + w / 2, 345, label, 26, { weight: 600 });
    const nextX = row2[i + 1]?.[1];
    if (nextX !== undefined) k.arrow(x + w + 6, 345, nextX - 6, 345);
  });
  k.rect(760, 160, 220, 170, { stroke: ACCENT, strokeWidth: 2.8, ...hatch(ACCENT, 12), fillWeight: 0.8 });
  k.text(870, 245, w("sameRisk"), 20, { weight: 600 });
  k.arrow(586, 105, 752, 195);
  k.arrow(676, 345, 752, 290);
}

/** Break text into lines of at most `max` characters, on spaces. */
function wrap(text: string, max: number): string {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    if (line && (line + " " + word).length > max) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) lines.push(line);
  return lines.join("\n");
}

function headlineWall(svg: SVGSVGElement, items: readonly Headline[], seed: number, big: boolean): void {
  clear(svg, 1000, 520);
  const k = new Sketch(svg, seed);
  const cols = 2;
  const rows = Math.ceil(items.length / cols);
  const gap = 24;
  const w = (1000 - gap) / cols;
  const h = (520 - gap * (rows - 1)) / rows;
  const size = big ? 27 : 23;
  const maxChars = Math.floor((w - 56) / (size * 0.6));
  items.forEach((item, i) => {
    const x = (i % cols) * (w + gap);
    const y = Math.floor(i / cols) * (h + gap);
    const tilt = ((i * 37) % 5) - 2;
    const card = k.group({ transform: `rotate(${tilt * 0.6} ${x + w / 2} ${y + h / 2})` });
    const accent = i === 0;
    card.rect(x + 4, y + 4, w - 8, h - 8, {
      fill: "#ffffff",
      fillStyle: "solid",
      stroke: accent ? ACCENT : INK,
      strokeWidth: accent ? 3 : 2.2,
    });
    const lines = wrap(item.text, maxChars);
    const count = lines.split("\n").length;
    const textHeight = count * size * 1.25;
    const top = y + (h - textHeight - 34) / 2 + size * 0.6;
    card.text(x + 28, top + (count - 1) * size * 0.62, lines, size, {
      anchor: "start",
      weight: 700,
      fill: accent ? ACCENT : INK,
    });
    card.text(x + 28, top + textHeight + 10, `${item.outlet}, ${item.date}`, 17, {
      anchor: "start",
      fill: MUTED,
    });
  });
}

function doubt(svg: SVGSVGElement): void {
  clear(svg, 1000, 520);
  const k = new Sketch(svg, 950);
  // the person and their small whiteboard
  k.rect(40, 250, 170, 120, { strokeWidth: 2 });
  k.squiggle(60, 285, 120);
  k.squiggle(60, 315, 90);
  k.line(90, 370, 80, 420, { strokeWidth: 2 });
  k.line(160, 370, 170, 420, { strokeWidth: 2 });
  k.person(260, 300, 0.75, ACCENT);
  // the huge chat window
  k.rect(380, 20, 600, 470, { strokeWidth: 3 });
  k.line(380, 70, 980, 70, { strokeWidth: 2 });
  [410, 435, 460].forEach((x) => k.circle(x, 45, 14, { strokeWidth: 2 }));
  k.rect(420, 100, 300, 50, { stroke: MUTED, strokeWidth: 2 });
  k.squiggle(440, 125, 250);
  k.rect(520, 175, 420, 230, { strokeWidth: 2 });
  for (let r = 0; r < 6; r++) k.squiggle(545, 205 + r * 32, 360 - (r % 3) * 50, INK);
  k.rect(420, 425, 520, 44, { strokeWidth: 2 });
  k.text(930, 448, w("seconds"), 22, { anchor: "end", fill: MUTED, weight: 600 });
}

function openLock(svg: SVGSVGElement): void {
  clear(svg, 1000, 520);
  const k = new Sketch(svg, 850);
  // a phone
  k.rect(120, 20, 280, 480);
  k.line(220, 46, 300, 46, { strokeWidth: 2 });
  k.circle(260, 470, 22, { strokeWidth: 2 });
  for (let i = 0; i < 5; i++) k.squiggle(150, 90 + i * 34, 210, FAINT);
  // the pasted snippet, stuck on at an angle
  const snippet = k.group({ transform: "rotate(-6 300 330)" });
  snippet.rect(170, 260, 300, 150, { fill: "#ffffff", fillStyle: "solid" });
  snippet.text(190, 290, w("copiedLine1"), 18, { anchor: "start", fill: MUTED });
  snippet.text(190, 314, w("copiedLine2"), 18, { anchor: "start", fill: MUTED });
  snippet.squiggle(190, 350, 240, INK);
  snippet.squiggle(190, 380, 180, INK);
  // an open padlock
  k.rect(620, 250, 220, 170, { stroke: ACCENT, strokeWidth: 3, ...hatch(ACCENT, 11) });
  k.path("M 660 250 L 660 170 Q 660 100 730 100 Q 800 100 800 170 L 800 190", { stroke: ACCENT, strokeWidth: 4 });
  k.circle(730, 320, 30, { stroke: INK, fill: INK, fillStyle: "solid" });
  k.line(730, 330, 730, 370, { strokeWidth: 5 });
  k.arrow(470, 320, 600, 320, { stroke: MUTED });
}

function site(svg: SVGSVGElement): void {
  clear(svg, 1000, 520);
  const k = new Sketch(svg, 900);
  k.rect(40, 30, 760, 460);
  k.line(40, 84, 800, 84);
  [68, 92, 116].forEach((x) => k.circle(x, 57, 14, { strokeWidth: 2 }));
  k.rect(150, 44, 420, 28, { strokeWidth: 1.8 });
  k.text(170, 58, "salih.dev", 18, { anchor: "start", fill: MUTED });
  k.text(80, 130, "Salih Güler", 30, { anchor: "start", weight: 700 });
  k.rect(80, 170, 250, 220, { stroke: MUTED, ...hatch(FAINT, 12) });
  k.circle(205, 270, 26, { stroke: ACCENT, fill: ACCENT, fillStyle: "solid" });
  for (let i = 0; i < 4; i++) {
    k.rect(370, 170 + i * 70, 70, 50, { strokeWidth: 1.8 });
    k.squiggle(460, 185 + i * 70, 260);
    k.squiggle(460, 208 + i * 70, 180, FAINT);
  }
}

function spec(svg: SVGSVGElement): void {
  clear(svg, 1000, 520);
  const k = new Sketch(svg, 1000);
  k.polygon([
    [260, 20],
    [700, 20],
    [740, 60],
    [740, 500],
    [260, 500],
  ]);
  k.line(700, 20, 700, 60);
  k.line(700, 60, 740, 60);
  k.text(300, 70, "# spec.md", 28, { anchor: "start", weight: 700 });
  k.text(300, 135, w("specRule"), 22, { anchor: "start" });
  k.squiggle(300, 175, 360);
  k.text(300, 230, w("specGoals"), 24, { anchor: "start", weight: 600 });
  k.squiggle(300, 270, 380);
  k.squiggle(300, 300, 300);
  k.text(300, 360, w("specNonGoals"), 24, { anchor: "start", weight: 700, fill: ACCENT });
  k.line(300, 382, 470, 384, { stroke: ACCENT });
  k.squiggle(300, 420, 340);
  k.squiggle(300, 450, 240);
}

function loop(svg: SVGSVGElement): void {
  clear(svg, 1000, 460);
  const k = new Sketch(svg, 1100);
  // spec page
  k.polygon([
    [10, 150],
    [150, 150],
    [170, 170],
    [170, 300],
    [10, 300],
  ]);
  k.text(90, 225, w("specOrPrd"), 22, { weight: 600 });
  k.arrow(178, 225, 220, 225);
  k.rect(226, 180, 150, 90);
  k.text(301, 225, w("agentPlans"), 22);
  k.arrow(382, 225, 420, 225);
  k.person(470, 140, 0.9, ACCENT);
  k.text(470, 320, w("approve"), 20, { fill: ACCENT, weight: 600 });
  k.arrow(520, 225, 568, 225);
  k.rect(574, 180, 150, 90);
  k.text(649, 225, w("agentBuilds"), 22);
  k.arrow(730, 225, 772, 225);
  k.person(830, 140, 0.9, ACCENT);
  k.text(830, 320, w("check"), 20, { fill: ACCENT, weight: 600 });
  k.curve(
    [
      [830, 130],
      [640, 50],
      [300, 40],
      [100, 140],
    ],
    { strokeLineDash: [10, 10], stroke: MUTED, strokeWidth: 2.2 },
  );
  k.arrow(118, 120, 98, 146, { stroke: MUTED });
  k.text(470, 30, w("updateSpec"), 20, { fill: MUTED });
}

const RUNGS: readonly WordKey[] = ["rungPrompt", "rungSpec", "rungPrd", "rungGrill", "rungSteering"];

function ladder(svg: SVGSVGElement, reveal: number, climber: boolean): void {
  clear(svg, 1000, 520);
  const k = new Sketch(svg, 1200);
  const left = 300;
  const right = 440;
  const top = 20;
  const bottom = 500;
  k.line(left, top, left - 10, bottom, { strokeWidth: 3 });
  k.line(right, top, right + 10, bottom, { strokeWidth: 3 });
  RUNGS.forEach((label, i) => {
    const y = bottom - 70 - i * 92;
    const visible = climber || i < reveal;
    if (!visible) {
      k.line(left, y, right, y, { stroke: FAINT, strokeWidth: 2, strokeLineDash: [6, 8] });
      return;
    }
    const current = !climber && i === reveal - 1;
    k.line(left - 4, y, right + 4, y, { strokeWidth: current ? 4 : 3, stroke: current ? ACCENT : INK });
    k.text(right + 50, y, w(label), current ? 34 : 28, {
      anchor: "start",
      weight: current ? 700 : 500,
      fill: current ? ACCENT : climber ? MUTED : INK,
    });
  });
  if (climber) k.person(372, bottom - 70 - 170, 0.95, ACCENT);
}

function formats(svg: SVGSVGElement): void {
  clear(svg, 1000, 520);
  const k = new Sketch(svg, 1300);
  const labels = [w("workshops"), w("talks"), w("videos"), w("blogs")];
  const cx = [130, 380, 630, 880];
  // workbench
  k.line(40, 300, 220, 300, { strokeWidth: 3 });
  k.line(60, 300, 60, 390);
  k.line(200, 300, 200, 390);
  k.rect(80, 230, 26, 70, { strokeWidth: 2 });
  k.line(120, 290, 175, 225, { strokeWidth: 3 });
  k.rect(160, 205, 40, 26, { fill: INK, fillStyle: "solid" });
  // stage and mic
  k.ellipse(380, 370, 200, 50);
  k.line(380, 360, 380, 230, { strokeWidth: 3 });
  k.ellipse(380, 215, 40, 56, { stroke: ACCENT, ...hatch(ACCENT, 7) });
  // play button
  k.rect(540, 220, 180, 130);
  k.polygon(
    [
      [605, 250],
      [605, 320],
      [665, 285],
    ],
    { fill: INK, fillStyle: "solid" },
  );
  // page with pen
  k.rect(815, 200, 130, 170);
  for (let r = 0; r < 4; r++) k.squiggle(835, 235 + r * 32, 90);
  k.line(960, 220, 900, 350, { strokeWidth: 4 });
  labels.forEach((label, i) => k.text(cx[i] ?? 0, 450, label, 26, { weight: 600 }));
}

function map(svg: SVGSVGElement): void {
  clear(svg, 1000, 520);
  const k = new Sketch(svg, 1400);
  // rough continents
  k.ellipse(220, 200, 260, 170, { stroke: FAINT });
  k.ellipse(300, 390, 130, 170, { stroke: FAINT });
  k.ellipse(520, 180, 160, 120, { stroke: FAINT });
  k.ellipse(560, 350, 150, 200, { stroke: FAINT });
  k.ellipse(760, 210, 300, 190, { stroke: FAINT });
  k.ellipse(860, 410, 130, 80, { stroke: FAINT });
  const hellos: readonly [string, number, number, boolean][] = [
    ["Hola", 470, 120, true],
    ["Hallo", 560, 60, false],
    ["Merhaba", 640, 150, false],
    ["नमस्ते", 720, 270, false],
    ["こんにちは", 860, 140, false],
    ["Olá", 260, 330, false],
  ];
  hellos.forEach(([word, x, y, accent]) => {
    const w = Math.max(110, word.length * 24);
    k.bubble(x - w / 2, y - 30, w, 60, accent ? { stroke: ACCENT, strokeWidth: 2.8, ...hatch(ACCENT, 10) } : { strokeWidth: 2 });
    k.text(x, y, word, 24, { weight: accent ? 700 : 500 });
  });
}

function slop(svg: SVGSVGElement): void {
  clear(svg, 1000, 520);
  const k = new Sketch(svg, 1500);
  k.line(60, 430, 420, 430, { strokeWidth: 3 });
  k.line(90, 430, 90, 500);
  k.line(390, 430, 390, 500);
  k.person(240, 250, 1.05, INK, true);
  for (let i = 0; i < 11; i++) {
    const x = 520 + (i % 2) * 12;
    const y = 450 - i * 40;
    k.rect(x, y, 380, 34, { fill: "#ffffff", fillStyle: "solid", strokeWidth: 2 });
    k.text(x + 18, y + 17, `PR #${4120 + i * 7}`, 16, { anchor: "start", fill: i === 1 ? INK : MUTED });
  }
  // the one good PR, with a check mark
  k.path("M 880 382 L 900 402 L 940 352", { stroke: ACCENT, strokeWidth: 5 });
}

export function drawDrawing(svg: SVGSVGElement, id: DrawingId, reveal = 5, drawLang: Lang = "en"): void {
  lang = drawLang;
  switch (id) {
    case "night":
      return night(svg, false);
    case "night-together":
      return night(svg, true);
    case "hands":
      return hands(svg);
    case "hello-tokyo":
      return helloTokyo(svg);
    case "quiet":
      return quiet(svg);
    case "back":
      return back(svg);
    case "megaphones":
      return megaphones(svg);
    case "postings":
      return postings(svg);
    case "copy-paste":
      return copyPaste(svg);
    case "open-lock":
      return openLock(svg);
    case "doubt":
      return doubt(svg);
    case "headlines-noise":
      return headlineWall(svg, NOISE_HEADLINES, 1600, false);
    case "headlines-quiet":
      return headlineWall(svg, QUIET_HEADLINES, 1700, true);
    case "site":
      return site(svg);
    case "spec":
      return spec(svg);
    case "loop":
      return loop(svg);
    case "ladder":
      return ladder(svg, reveal, false);
    case "ladder-climber":
      return ladder(svg, 5, true);
    case "formats":
      return formats(svg);
    case "map":
      return map(svg);
    case "slop":
      return slop(svg);
  }
}

/* ------------------------------------------------------------------------ */
/* Faces and reactions                                                       */
/* ------------------------------------------------------------------------ */

/** One check-in face on a 100x100 canvas. */
export function drawFace(svg: SVGSVGElement, mood: Mood, color = INK): void {
  clear(svg, 100, 100);
  const k = new Sketch(svg, 2000 + mood * 31);
  const o: Options = { stroke: color, strokeWidth: 3.2, roughness: 1 };
  k.circle(50, 50, 84, o);
  k.circle(36, 42, 7, { ...o, fill: color, fillStyle: "solid", roughness: 0.4 });
  k.circle(64, 42, 7, { ...o, fill: color, fillStyle: "solid", roughness: 0.4 });
  const my = 66;
  if (mood === 0) {
    k.ellipse(50, my, 16, 18, o);
    return;
  }
  const curve = [0, -9, 0, 8, 14][mood] ?? 0;
  if (mood === 2) {
    k.line(36, my, 64, my, o);
    return;
  }
  if (mood === 4) {
    k.path(`M 32 ${my - 4} Q 50 ${my + 24} 68 ${my - 4} Z`, { ...o, ...hatch(color === INK ? ACCENT : color, 6) });
    return;
  }
  k.path(`M 34 ${my} Q 50 ${my + curve * 1.6} 66 ${my}`, o);
}

/** One drawn reaction on a 100x100 canvas. */
export function drawReaction(svg: SVGSVGElement, kind: ReactionKind, color = INK): void {
  clear(svg, 100, 100);
  const k = new Sketch(svg, 3000 + REACTION_SEEDS[kind]);
  const o: Options = { stroke: color, strokeWidth: 3.4, roughness: 1 };
  const accent: Options = { stroke: ACCENT, strokeWidth: 3.4, roughness: 1 };
  switch (kind) {
    case "clap":
      k.path("M 18 84 L 26 34 Q 30 22 40 26 L 48 78 Z", { ...o, ...hatch(ACCENT, 8) });
      k.path("M 82 84 L 74 34 Q 70 22 60 26 L 52 78 Z", o);
      k.line(30, 16, 24, 6, accent);
      k.line(50, 14, 50, 2, accent);
      k.line(70, 16, 76, 6, accent);
      return;
    case "bulb":
      k.circle(50, 40, 50, { ...o, ...hatch(ACCENT, 8) });
      k.rect(40, 66, 20, 16, o);
      k.line(42, 88, 58, 88, o);
      k.line(50, 6, 50, 0, accent);
      k.line(16, 20, 10, 14, accent);
      k.line(84, 20, 90, 14, accent);
      return;
    case "wow":
      k.circle(50, 58, 56, o);
      k.circle(40, 52, 6, { ...o, fill: color, fillStyle: "solid" });
      k.circle(60, 52, 6, { ...o, fill: color, fillStyle: "solid" });
      k.ellipse(50, 72, 12, 14, o);
      k.line(50, 22, 50, 4, accent);
      k.line(30, 28, 18, 12, accent);
      k.line(70, 28, 82, 12, accent);
      k.line(22, 42, 6, 36, accent);
      k.line(78, 42, 94, 36, accent);
      return;
    case "ha":
      k.circle(50, 50, 84, o);
      k.arc(36, 42, 14, 12, Math.PI, Math.PI * 2, o);
      k.arc(64, 42, 14, 12, Math.PI, Math.PI * 2, o);
      k.path("M 30 58 L 70 58 Q 50 88 30 58 Z", { ...o, ...hatch(ACCENT, 6) });
      return;
    case "love":
      k.path("M 50 86 C 12 60 8 30 30 22 C 42 18 50 28 50 34 C 50 28 58 18 70 22 C 92 30 88 60 50 86 Z", {
        ...accent,
        ...hatch(ACCENT, 7),
      });
      return;
  }
}

const REACTION_SEEDS: Readonly<Record<ReactionKind, number>> = {
  clap: 1,
  bulb: 2,
  wow: 3,
  ha: 4,
  love: 5,
};

/** A real, scannable QR code. Drawn crisp, not sketched, so phones read it. */
export function drawQr(svg: SVGSVGElement, href: string): void {
  const qr = qrcode(0, "M");
  qr.addData(href);
  qr.make();
  const n = qr.getModuleCount();
  const quiet = 2;
  clear(svg, n + quiet * 2, n + quiet * 2);
  svg.setAttribute("shape-rendering", "crispEdges");
  let d = "";
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (qr.isDark(r, c)) d += `M${c + quiet} ${r + quiet}h1v1h-1z`;
    }
  }
  const bg = document.createElementNS(SVG_NS, "rect");
  bg.setAttribute("width", String(n + quiet * 2));
  bg.setAttribute("height", String(n + quiet * 2));
  bg.setAttribute("fill", "#ffffff");
  svg.appendChild(bg);
  const p = document.createElementNS(SVG_NS, "path");
  p.setAttribute("d", d);
  p.setAttribute("fill", INK);
  svg.appendChild(p);
}
