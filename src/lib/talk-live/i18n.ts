import type { Lang, Mood, ReactionKind } from "./types";

/**
 * The talk's fixed texts in each language (talk-live feature): what the screen
 * and the phones show around the slides, and the words inside the drawings.
 * Slide text and notes are in slides.ts (English) and slides-tr.ts (Turkish).
 *
 * Every entry must have every language; TypeScript checks it.
 */

type Texts = Readonly<Record<Lang, string>>;

export const LANG_NAMES: Readonly<Record<Lang, string>> = { en: "English", tr: "Türkçe" };

const UI = {
  talkTitle: {
    en: "Who teaches the developers when the educators stop?",
    tr: "Bütün eğitmenler öğretmeyi bıraktığında, yazılımcılar nasıl öğrenecekler?",
  },
  checkinQuestion: {
    en: "How do you feel about the future of the software industry?",
    tr: "Yazılım sektörünün geleceği hakkında ne hissediyorsunuz?",
  },
  scanToJoin: { en: "Scan to join", tr: "Katılmak için kodu okutun" },
  checkinOf: { en: "Check-in {n} of 4", tr: "Nabız yoklaması {n}/4" },
  answersOne: { en: "1 answer", tr: "1 cevap" },
  answersMany: { en: "{n} answers", tr: "{n} cevap" },
  hollowDots: { en: "hollow dots are check-in 1", tr: "içi boş noktalar ilk yoklama" },
  compareUp: {
    en: "points more of the room feels calm or hopeful than at the start",
    tr: "puan: başlangıçtan bu yana salonda kendini sakin ya da umutlu hissedenlerin payındaki artış",
  },
  compareDown: {
    en: "points fewer of the room feels calm or hopeful than at the start",
    tr: "puan: başlangıçtan bu yana salonda kendini sakin ya da umutlu hissedenlerin payındaki düşüş",
  },
  compareLabel: { en: "Check-in {n}", tr: "{n}. yoklama" },
  compareCaption: { en: "Where we started, where we are", tr: "Nereden başladık, nereye geldik" },
  applause: { en: "The work still matters. Thank you.", tr: "Bu iş hâlâ önemli. Teşekkürler." },
  clapsOne: { en: "1 clap", tr: "1 alkış" },
  clapsMany: { en: "{n} claps", tr: "{n} alkış" },
  takeawayToday: {
    en: "Today: talk to someone you don't know in the hallway.",
    tr: "Bugün: Koridorda tanımadığınız biriyle konuşun.",
  },
  problemReconnecting: { en: "Reconnecting to the live room.", tr: "Sunuma yeniden bağlanılıyor." },
  problemAnswer: { en: "Couldn't send your answer. Try again.", tr: "Cevabınız gönderilemedi. Tekrar deneyin." },
  chatCopy: { en: "Copy", tr: "Kopyala" },
  chatPlaceholder: { en: "Ask anything", tr: "Herhangi bir şey sor" },
} as const satisfies Readonly<Record<string, Texts>>;

export type UiKey = keyof typeof UI;

/** A fixed text in a language, with `{n}`-style values filled in. */
export function ui(lang: Lang, key: UiKey, values: Readonly<Record<string, string | number>> = {}): string {
  return UI[key][lang].replace(/\{(\w+)\}/g, (match, name: string) => String(values[name] ?? match));
}

export function answersText(lang: Lang, total: number): string {
  return total === 1 ? ui(lang, "answersOne") : ui(lang, "answersMany", { n: total });
}

/** The channel reports problems in English; phones show them in their language. */
export function problemText(lang: Lang, message: string): string {
  for (const key of ["problemReconnecting", "problemAnswer"] as const) {
    if (UI[key].en === message) return UI[key][lang];
  }
  return message;
}

export const MOOD_NAMES: Readonly<Record<Lang, Readonly<Record<Mood, string>>>> = {
  en: { 0: "scared", 1: "worried", 2: "unsure", 3: "calm", 4: "hopeful" },
  tr: { 0: "korkmuş", 1: "endişeli", 2: "kararsız", 3: "sakin", 4: "umutlu" },
};

export const REACTION_NAMES: Readonly<Record<Lang, Readonly<Record<ReactionKind, string>>>> = {
  en: { clap: "Yes", bulb: "Got it", wow: "Wow", ha: "Ha", love: "Love" },
  tr: { clap: "Evet", bulb: "Anladım", wow: "Vay", ha: "Haha", love: "Bayıldım" },
};

/** Words drawn inside the sketches. Code and names stay as they are. */
const WORDS = {
  translateComment: { en: "// translate to Japanese", tr: "// Japoncaya çevir" },
  peak: { en: "2022 peak", tr: "2022 zirvesi" },
  codingAgent: { en: "2026  Coding agent", tr: "2026  Kodlama ajanı" },
  question: { en: "Question", tr: "Soru" },
  acceptedAnswer: { en: "Accepted\nanswer", tr: "Kabul edilen\ncevap" },
  prompt: { en: "Prompt", tr: "Prompt" },
  wholeFeature: { en: "Whole\nfeature", tr: "Koca bir\nözellik" },
  acceptAll: { en: "Accept\nall", tr: "Hepsini\nkabul et" },
  sameRisk: { en: "Same risk:\nshipping code\nnobody\nunderstood", tr: "Aynı risk:\nkimsenin\nanlamadığı kodu\nyayınlamak" },
  seconds: { en: "3s", tr: "3 sn" },
  copiedLine1: { en: "copied from", tr: "Stack Overflow'dan" },
  copiedLine2: { en: "Stack Overflow", tr: "kopyalandı" },
  specRule: { en: "- You MUST use Astro.", tr: "- Astro KULLANMALISIN." },
  specGoals: { en: "# Goals", tr: "# Hedefler" },
  specNonGoals: { en: "# Non-goals", tr: "# Kapsam dışı" },
  specOrPrd: { en: "Spec\nor PRD", tr: "Spec\nya da PRD" },
  agentPlans: { en: "Agent\nplans", tr: "Ajan\nplan yapar" },
  approve: { en: "I approve", tr: "Onaylarım" },
  agentBuilds: { en: "Agent\nbuilds", tr: "Ajan\ngeliştirir" },
  check: { en: "I check", tr: "Kontrol ederim" },
  updateSpec: { en: "update the spec", tr: "spec'i güncelle" },
  rungPrompt: { en: "Prompt", tr: "Prompt" },
  rungSpec: { en: "Spec", tr: "Spec" },
  rungPrd: { en: "PRD", tr: "PRD" },
  rungGrill: { en: "Grill me", tr: "Grill me" },
  rungSteering: { en: "Steering + skills", tr: "Steering + skill'ler" },
  workshops: { en: "Workshops", tr: "Atölyeler" },
  talks: { en: "Talks", tr: "Konuşmalar" },
  videos: { en: "Videos", tr: "Videolar" },
  blogs: { en: "Blogs", tr: "Bloglar" },
} as const satisfies Readonly<Record<string, Texts>>;

export type WordKey = keyof typeof WORDS;

export function word(lang: Lang, key: WordKey): string {
  return WORDS[key][lang];
}
