import type { Lang, Screen, Slide } from "./types";
import { TR_RESOURCE_TITLES, TR_SLIDES, TR_TAKEAWAYS, TR_TITLE, type SlideText } from "./slides-tr";

/** The talk's id in the live API, and its public base path under salih.dev's Talks section. */
export const TALK_ID = "who-teaches-the-developers";
export const TALK_BASE = `/talks/${TALK_ID}/`;
export const JOIN_PATH = `${TALK_BASE}join/`;
export const RESOURCES_PATH = `${JOIN_PATH}#resources`;

export const TALK_TITLE = "Who teaches the developers when the educators stop?";
export const CHECKIN_QUESTION = "How do you feel about the future of the software industry?";

/**
 * Real headlines, quoted word for word, for the noise slide (7) and the turn on
 * slide 11. Each was checked against its source page on 29 October 2026.
 */
export type Headline = Readonly<{ text: string; outlet: string; date: string; href: string }>;

export const NOISE_HEADLINES: readonly Headline[] = [
  {
    text: "Software engineers could go extinct this year, says Claude Code creator",
    outlet: "Fortune",
    date: "Feb 2026",
    href: "https://finance.yahoo.com/news/going-painful-lot-people-software-141309394.html",
  },
  {
    text: "Jensen Huang says AI is ending era of teaching kids to code",
    outlet: "The Register",
    date: "Feb 2024",
    href: "https://www.theregister.com/2024/02/27/jensen_huang_coders/",
  },
  {
    text: "AI is hitting UK harder than other big economies, study finds",
    outlet: "The Guardian",
    date: "Jan 2026",
    href: "https://www.theguardian.com/technology/2026/jan/26/ai-uk-jobs-us-japan-germany-australia",
  },
  {
    text: "Artificial intelligence will cost jobs, admits Liz Kendall",
    outlet: "The Guardian",
    date: "Jan 2026",
    href: "https://www.theguardian.com/technology/2026/jan/28/artificial-intelligence-will-cost-jobs-admits-liz-kendall",
  },
  {
    text: "AI may be denting computer science graduates' job prospects, UK data shows",
    outlet: "The Guardian",
    date: "Sep 2026",
    href: "https://www.theguardian.com/education/2026/sep/12/ai-computer-science-graduates-job-prospects-uk-data",
  },
  {
    text: "Anthropic manager says AI has made coding interviews obsolete",
    outlet: "Business Insider",
    date: "Oct 2026",
    href: "https://www.businessinsider.com/coding-interview-dead-ai-junior-developer-hiring-tips-anthropic-claude-2026-10",
  },
];

export const QUIET_HEADLINES: readonly Headline[] = [
  {
    text: "AI was supposed to kill engineering jobs, but new data suggests they're the most resilient",
    outlet: "TechCrunch",
    date: "Jun 2026",
    href: "https://techcrunch.com/2026/06/24/ai-was-supposed-to-kill-engineering-jobs-but-new-data-suggests-theyre-the-most-resilient/",
  },
  {
    text: "The demise of software engineering jobs has been greatly exaggerated",
    outlet: "CNN",
    date: "Apr 2026",
    href: "https://finance.yahoo.com/sectors/technology/articles/demise-software-engineering-jobs-greatly-093055382.html",
  },
  {
    text: "Banks and healthcare firms are outbidding tech for software talent, major recruiter says",
    outlet: "CNBC",
    date: "Oct 2026",
    href: "https://www.cnbc.com/2026/10/29/ai-jobs-software-engineers-tech-layoffs.html",
  },
  {
    text: "AI and Job Postings: From Destruction to Creation?",
    outlet: "Indeed Hiring Lab",
    date: "Jul 2026",
    href: "https://hiringlab.indeed.com/2026/07/08/ai-and-job-postings-from-destruction-to-creation/",
  },
];

const SRC = {
  graphite: "https://graphite.io/five-percent/research/ai-now-writes-as-many-online-articles-as-humans-do",
  indeedEurope: "https://hiringlab.indeed.com/uk/blog/2026/09/17/the-european-data-centre-build-out/",
  indeedUk: "https://hiringlab.indeed.com/uk/blog/2026/09/28/uk-labour-market-snapshot-september-2026/",
  indeedUs: "https://hiringlab.indeed.com/2026/07/08/ai-and-job-postings-from-destruction-to-creation/",
  indeedSeniority: "https://hiringlab.indeed.com/2026/07/23/the-labor-market-is-tilting-toward-seniority/",
  eurostatIct: "https://ec.europa.eu/eurostat/statistics-explained/index.php?title=ICT_specialists_in_employment",
  eurostatDigitalDecade: "https://ec.europa.eu/eurostat/statistics-explained/index.php?title=Towards_Digital_Decade_targets_for_Europe",
  stackOverflowCopy: "https://stackoverflow.blog/2021/12/30/how-often-do-people-actually-copy-and-paste-from-stack-overflow-now-we-know/",
  anthropic: "https://www.infoq.com/news/2026/02/ai-coding-skill-formation/",
  octoverse: "https://www.digit.in/features/general/github-octoverse-2026-india-is-the-second-largest-developer-hub-and-growing-faster-than-the-us.html",
  linuxFoundation: "https://www.linuxfoundation.org/press/new-lf-research-survey-shows-generative-ai-cuts-open-source-coding-time-in-half-but-25-of-incoming-pull-requests-are-considered-ai-slop",
  jetbrains2026: "https://blog.jetbrains.com/research/2026/04/which-ai-coding-tools-do-developers-actually-use-at-work/",
  jetbrains2025: "https://blog.jetbrains.com/research/2025/10/state-of-developer-ecosystem-2025/",
  sonar: "https://www.sonarsource.com/blog/state-of-code-developer-survey-report-the-current-reality-of-ai-coding/",
  stackOverflowAi: "https://survey.stackoverflow.co/2026/ai/data",
  crockford: "http://web.archive.org/web/20101204175304/http://developer.yahoo.com/yui/theater/video.php?v=crockonjs-1",
  wizMoltbook: "https://wiz.io/blog/exposed-moltbook-database-reveals-millions-of-api-keys",
  openaiAxios: "https://openai.com/index/axios-developer-tool-compromise",
} as const;

/**
 * The 37 slides, in the order of the v8 changes (v6 outline:
 * who-teaches-the-developers-v6-outline-tr.md). The audience sees one drawing, one line
 * or one number per step; everything else is in `notes`, which only the
 * presenter view and the clicker show.
 */
export const SLIDES: readonly Slide[] = [
  {
    number: 1,
    act: "Opening",
    name: "Title",
    steps: [
      {
        kind: "title",
        title: TALK_TITLE,
        byline: "Salih Güler, Senior Developer Advocate, AWS",
        drawing: "night",
      },
    ],
    notes: ["No QR code yet. Eyes up, not phones out.", "Walk to center and wait for the room to settle."],
  },
  {
    number: 2,
    act: "Opening",
    name: "A question first",
    steps: [
      {
        kind: "drawing",
        drawing: "hands",
        caption: "Have you wondered, this year, whether AI will take your job?",
      },
    ],
    notes: [
      "Ask them to raise a hand. Raise yours first and keep it up.",
      "Say what you see: \"That's most of you.\"",
      "\"Keep that feeling. I'm going to ask you how you feel four times today, and I want to see if we can move it.\"",
    ],
  },
  {
    number: 3,
    act: "Opening",
    name: "Check-in 1",
    steps: [{ kind: "checkin", checkin: 1 }],
    notes: [
      "Give them 60 seconds. This is the slowest check-in because people are joining.",
      "Read the result out loud and react honestly.",
      "\"If you picked one of the worried faces, that's fine. I was there too. You're allowed to be scared about this. You don't have to stay there.\"",
      "Reactions stay open all talk: \"If something lands, or annoys you, tap a drawing.\"",
    ],
  },
  {
    number: 4,
    act: "1. The noise",
    name: "Yokohama, 2023",
    steps: [
      {
        kind: "drawing",
        drawing: "hello-tokyo",
        caption: "Yokohama, 2023",
        photo: {
          src: `${TALK_BASE}salih-yokohama.webp`,
          alt: "Salih at DevRelCon Yokohama 2023, holding the event sign",
        },
      },
    ],
    notes: [
      "DevRelCon Yokohama, March 2023. Someone from GitHub showed Copilot autocomplete, then wrote a comment asking it to translate \"Hello World\" into Japanese.",
      "Your reaction: \"Oh my god, this is incredible.\" Start with the excitement.",
      "Copilot had been generally available since 21 June 2022 (GitHub blog).",
      "Turn: \"And a few months before that conference, ChatGPT had come out.\"",
    ],
  },
  {
    number: 5,
    act: "1. The noise",
    name: "Three seconds",
    steps: [false, true].map((answered) => ({
      kind: "chat" as const,
      question: "How do I center a button in CSS?",
      answered,
      answer: "Make its parent a flex container:",
      code: ".container {\n  display: flex;\n  justify-content: center;\n  align-items: center;\n}",
      codeLang: "css",
      answerAfter: "`justify-content` centers it horizontally, and `align-items` centers it vertically.",
      caption: "ChatGPT, November 2022",
    })),
    notes: [
      "ChatGPT came out on 30 November 2022 (OpenAI).",
      "Before you click: \"Raise your hand if you've ever searched how to center something in CSS.\" Raise yours first.",
      "Click: the answer appears. \"Three seconds.\"",
      "\"This question used to have a blog post or a Stack Overflow answer behind it, written by a person. Now the answer takes three seconds, and nobody leaves a comment.\"",
      "Turn: \"The same happened to articles.\"",
    ],
  },
  {
    number: 6,
    act: "1. The noise",
    name: "The noise is literal",
    steps: [
      {
        kind: "number",
        figure: "About half",
        line: "of new English articles online are now mostly written by AI",
        source: "Graphite, 2026",
        sourceHref: SRC.graphite,
        drawing: "quiet",
      },
    ],
    notes: [
      "This is why good educators feel drowned out.",
      "Say \"about half\": the study uses AI detectors, which make mistakes.",
      "Human-written articles still outrank AI ones in search (Graphite, AI content and search). The noise is loud, and it isn't winning.",
      "Turn: \"The loudest noise, though, is in the headlines.\"",
    ],
  },
  {
    number: 7,
    act: "1. The noise",
    name: "The noise",
    steps: [{ kind: "drawing", drawing: "headlines-noise", caption: "The noise" }],
    notes: [
      "Every headline is real and quoted word for word. Read two of them out loud, flatly, like headlines you are tired of.",
      "Pause on \"go extinct this year\". Let the room laugh or groan.",
      "\"None of these is helping the junior developer learning something new at 11pm tonight.\" Introduce that developer here. You come back to them at the end.",
      "Turn: \"And then I watched what all this did to the people who teach.\"",
    ],
  },
  {
    number: 8,
    act: "1. The noise",
    name: "The doubt",
    steps: [
      {
        kind: "drawing",
        drawing: "doubt",
        caption: "\"Why am I explaining this when AI can do it in three seconds?\"",
      },
    ],
    notes: [
      "Things educators told you: an identity crisis (the line on screen), imposter syndrome (the AI sounds more polished and confident every day), lost feedback (people ask a chat window instead of commenting), and AI slop getting the attention.",
      "\"Three seconds\" points back to the ChatGPT slide. Let the room make the link.",
      "The DM from a friend. Don't name them. Let it hang, and pause after \"I understood.\"",
      "Turn: \"Developers feel it too. Finding a job is hard right now.\"",
    ],
  },
  {
    number: 9,
    act: "1. The noise",
    name: "It is hard right now",
    quiet: true,
    steps: [
      {
        kind: "number",
        figure: "45%",
        line: "fewer UK tech job postings than before the pandemic. All UK postings are down 31%.",
        source: "Indeed Hiring Lab, September 2026",
        sourceHref: SRC.indeedEurope,
      },
      {
        kind: "number",
        figure: "27.5%",
        line: "fewer US software job postings than in February 2020. The fall began before ChatGPT.",
        source: "Indeed Hiring Lab, July 2026",
        sourceHref: SRC.indeedUs,
        drawing: "postings",
        drawingFirst: true,
      },
    ],
    notes: [
      "Reactions are off on this slide.",
      "Europe first: tech postings sit below their pre-pandemic level in all 10 European countries Indeed tracks. Data centre jobs are the exception, above it everywhere.",
      "The second sentence matters: the whole UK job market is weak, not only tech.",
      "Next click: the US. The drop started in 2022, before ChatGPT. Yale's Budget Lab finds no clear evidence yet that AI is causing labor market disruption.",
      "Be fair: Stanford finds a real AI signal for 22 to 25 year olds in the most exposed US jobs. Say \"mostly the economy\".",
      "Turn: \"It's hard, and AI alone isn't the reason. And this isn't the first time developers have argued about a new tool.\"",
    ],
  },
  {
    number: 10,
    act: "1. The noise",
    name: "A fad",
    steps: [{ kind: "statement", text: "New tools always get called a fad first" }],
    notes: [
      "Reactions come back on with this slide. Switch them on if they are still off.",
      "Douglas Crockford, author of \"JavaScript: The Good Parts\". As a student at San Francisco State University he wrote programs on punched cards.",
      "The campus had two ways to work: hand in a batch of cards, or use timesharing from a Teletype terminal. He argued with the programmers in the computer center basement about which was better.",
      "The batch side called timesharing a fad. Their reason was discipline: think the whole program through and hand in a flawless one.",
      "His conclusion: \"they had never tried it and they never understood it.\"",
      "Link it: \"You'll hear the same about AI: it isn't real programming, and you stop thinking. Crockford's point still holds. Try it before you judge it.\"",
      "Turn: \"Now the good news. Europe still needs developers.\" From here the talk turns positive.",
      "Source: \"Crockford on JavaScript, Volume One: The Early Years\", Yahoo! YUI Theater, 25 January 2010.",
    ],
  },
  {
    number: 11,
    act: "1. The noise",
    name: "Europe still needs us",
    steps: [
      {
        kind: "number",
        figure: "+59%",
        line: "more ICT specialists in the EU since 2015, against +9.8% for all jobs",
        source: "Eurostat, 2026",
        sourceHref: SRC.eurostatIct,
        ask: "Europe is still 9.6 million short of its 2030 goal",
      },
      { kind: "drawing", drawing: "headlines-quiet", caption: "The headlines that get fewer clicks" },
    ],
    notes: [
      "10.45 million ICT specialists in the EU in 2025. The EU's Digital Decade goal is 20 million by 2030 (Eurostat).",
      "In the US, software postings are up about 15% since February 2025, while all postings fell 7% (Indeed). 71% of that growth is senior roles.",
      "Next click: the headlines that get fewer clicks. All real.",
      "Turn: \"So the jobs are there. And the work itself feels familiar, because AI is copy-paste in a new form.\"",
    ],
  },
  {
    number: 12,
    act: "2. We always copy-pasted",
    name: "Copy-paste in a new form",
    steps: [{ kind: "drawing", drawing: "copy-paste", caption: "AI is copy-paste in a new form" }],
    notes: [
      "We used to copy one Stack Overflow answer. Now we accept a whole feature an agent wrote. Same habit, bigger copy.",
      "\"The developers who did well read the answer before they pasted it. Same skill now.\"",
      "Turn: \"Copying isn't new. Look at the numbers.\"",
    ],
  },
  {
    number: 13,
    act: "2. We always copy-pasted",
    name: "We have always copied",
    steps: [
      {
        kind: "number",
        figure: "1 in 4",
        line: "Stack Overflow visitors copied something within five minutes",
        source: "Stack Overflow blog, 2021",
        sourceHref: SRC.stackOverflowCopy,
      },
    ],
    notes: [
      "40.6 million copies in two weeks.",
      "\"Raise your hand if you have pasted a Stack Overflow answer you did not fully understand.\" Raise yours first.",
      "Ask someone in the front row what they pasted.",
      "Turn: \"Now the copying comes from AI. Here's how much we use it.\"",
    ],
  },
  {
    number: 14,
    act: "2. We always copy-pasted",
    name: "Everyone uses it",
    steps: [
      {
        kind: "number",
        figure: "90%",
        line: "of developers regularly use AI tools at work, up from 85% a year earlier",
        source: "JetBrains, 2025 and January 2026",
        sourceHref: SRC.jetbrains2026,
      },
      {
        kind: "number",
        figure: "42%",
        line: "of committed code is written by AI, by developers' own estimate",
        source: "Sonar State of Code, January 2026",
        sourceHref: SRC.sonar,
      },
      {
        kind: "number",
        figure: "9.6%",
        line: "of developers use AI answers as they are",
        source: "Stack Overflow Developer Survey 2026",
        sourceHref: SRC.stackOverflowAi,
      },
    ],
    notes: [
      "The message: use is high and rising, AI writes less than half of the code, and most people still check it.",
      "The 42% is developers' own estimate, not a measurement. They expect 65% by 2027 (Sonar).",
      "Last step: 76% of developers run an AI answer locally before using it (Stack Overflow 2026).",
      "If someone asks about Google: Sundar Pichai said in April 2026 that 75% of new code at Google is AI-generated. That is one company's claim, with no published method.",
      "Turn (Sonar): \"96% of us don't fully trust the code AI writes. Only 48% always check it before committing. When nobody checks, we pay for it.\"",
    ],
  },
  {
    number: 15,
    act: "2. We always copy-pasted",
    name: "We paid the price",
    steps: [{ kind: "drawing", drawing: "open-lock", caption: "Sometimes we paid the price" }],
    notes: [
      "Moltbook, February 2026. Its founder wrote: \"I didn't write a single line of code.\"",
      "Wiz researchers found its production database open within minutes. 1.5 million API keys and 35,000 email addresses were exposed (Wiz).",
      "axios, 31 March 2026: attackers took over the maintainer's npm account and published two backdoored versions, live for about three hours. OpenAI's Mac app-signing pipeline pulled one in automatically, and OpenAI had every Mac user update.",
      "The axios case had no AI in it. It was social engineering, so don't link it to AI on stage.",
      "In both cases, code nobody had read went to production.",
      "Turn: next slide is the question everyone in the room has. Ask it out loud.",
    ],
  },
  {
    number: 16,
    act: "3. The driver's seat",
    name: "Stay relevant",
    steps: [{ kind: "statement", text: "So what do I have to do to stay relevant?" }],
    notes: [
      "Ask it as your own question, because it was yours too. Pause for two seconds.",
      "\"Stay in the driver's seat. Here's what that looked like when I built my own site with AI.\"",
    ],
  },
  {
    number: 17,
    act: "3. The driver's seat",
    name: "One hour, one spec",
    steps: [
      {
        kind: "drawing",
        drawing: "site",
        caption: "A website in one hour, from one spec",
        qr: { href: "https://salih.dev/", label: "salih.dev" },
      },
    ],
    notes: [
      "Tell it as a story, under 90 seconds.",
      "For months salih.dev redirected somewhere else, and you never had a free day to build it. So you changed the question: what can I get done in one hour?",
      "After dropping your son at school, you sat in a cafe nearby. First you had AI make a design image, then you wrote a one-page spec.",
      "The assistant made a plan and asked for your approval. You watched it. At one point it was building something that made sense to it but not to you, and you corrected it.",
      "An hour later you had a working site with 19 blog posts imported. The import script required metadata you had reviewed for each post, so nothing went in unread.",
      "Never name the coding assistant on the slides.",
      "Turn: \"That hour worked because I went beyond a prompt.\"",
    ],
  },
  {
    number: 18,
    act: "3. The driver's seat",
    name: "Beyond prompting",
    steps: [1, 2, 3, 4, 5].map((reveal) => ({
      kind: "drawing" as const,
      drawing: "ladder" as const,
      caption: "Go beyond prompting",
      reveal,
    })),
    notes: [
      "One rung per click: prompt, spec, PRD, grill me, steering and skills.",
      "A spec says what done means. A PRD says who it is for. Grill me turns the agent around so it questions your plan (Matt Pocock's skills). Steering and skills keep the rules between sessions.",
      "This talk was planned in a grill-me session.",
      "Details: your post \"7 Tips to Make Your AI Agent More Predictable\".",
      "Turn: \"Here's what the spec for my site looked like.\"",
    ],
  },
  {
    number: 19,
    act: "3. The driver's seat",
    name: "What the spec did",
    steps: [{ kind: "drawing", drawing: "spec", caption: "Write the spec before the code" }],
    notes: [
      "Goals and non-goals before any code. Rules written as MUST and SHOULD NOT. The agent plans first and asks for approval.",
      "\"Your next side project, write these three things first.\"",
      "\"We're software engineers. Whatever we build is our responsibility.\"",
    ],
  },
  {
    number: 20,
    act: "3. The driver's seat",
    name: "Driver's seat loop",
    steps: [{ kind: "drawing", drawing: "loop", caption: "Stay in the driver's seat" }],
    notes: [
      "Walk the loop with your hand on the screen. You appear twice in it.",
      "Those two moments are the \"read the answer before pasting\" step.",
      "Turn: \"Staying in that loop also decides how much you learn.\"",
    ],
  },
  {
    number: 21,
    act: "3. The driver's seat",
    name: "When the struggle disappears",
    steps: [
      {
        kind: "number",
        figure: "67% vs 50%",
        line: "quiz scores after learning a new library on your own, and with AI",
        source: "Anthropic, January 2026, via InfoQ",
        sourceHref: SRC.anthropic,
      },
      {
        kind: "number",
        figure: "86% vs 39%",
        line: "top quiz scores: people who asked AI why, and people who only had it write the code",
        source: "Anthropic, January 2026, via InfoQ",
        sourceHref: SRC.anthropic,
      },
    ],
    notes: [
      "The AI group was not significantly faster. 52 developers, randomized. Deliver plainly.",
      "Next click. The full ranges are 65 to 86% for asking why, and 24 to 39% for only having it write the code. The slide shows the top of each range.",
      "The turning point. Slow down and smile.",
    ],
  },
  {
    number: 22,
    act: "3. The driver's seat",
    name: "Where it sticks",
    steps: [{ kind: "statement", text: "The struggle is where it sticks" }],
    notes: [
      "\"Desirable difficulty\" (Bjork and Bjork, UCLA, 2020).",
      "\"Think of a bug you still remember years later. Now think of one you pasted a fix for last week.\" Five seconds of silence.",
      "Turn: \"Time to check in with the room.\"",
    ],
  },
  {
    number: 23,
    act: "3. The driver's seat",
    name: "Check-in 2",
    steps: [{ kind: "checkin", checkin: 2 }],
    notes: ["30 seconds. React to the shift. If nothing moved: \"Fine, we're not done yet.\""],
  },
  {
    number: 24,
    act: "4. You",
    name: "Who teaches?",
    steps: [
      { kind: "statement", text: "So who teaches the developers when the educators stop?" },
      { kind: "statement", text: "You! You teach each other." },
    ],
    notes: [
      "Ask the room and wait two seconds.",
      "Next click: give the answer yourself, out loud.",
      "\"I have a job for each of you. Juniors first.\"",
    ],
  },
  {
    number: 25,
    act: "4. You",
    name: "Juniors",
    steps: [{ kind: "statement", text: "Juniors" }],
    notes: ["\"If you're early in your career, or still learning, this part is for you.\""],
  },
  {
    number: 26,
    act: "4. You",
    name: "Early career",
    steps: [{ kind: "drawing", drawing: "ladder-climber", caption: "Ask why, and talk to people" }],
    notes: [
      "Try it yourself first. Then ask AI why it works and what would break it. People who asked why scored highest in the Anthropic study.",
      "Talk to more people than feels comfortable: a meetup a month, the hallway track at every conference, one question to a senior each week. Most of what you need isn't written down anywhere.",
      "A route without a job: a public project with the spec committed next to the code, and one small open source change.",
      "Tonight: write a one-page spec before your next side project and put it in the repository.",
    ],
  },
  {
    number: 27,
    act: "4. You",
    name: "Seniors",
    steps: [{ kind: "statement", text: "Seniors" }],
    notes: ["\"If you've been doing this for a while, you're who the market wants right now.\""],
  },
  {
    number: 28,
    act: "4. You",
    name: "Experienced developers",
    steps: [
      {
        kind: "number",
        figure: "69.3%",
        line: "of US software job postings were senior roles in early 2026",
        source: "Indeed Hiring Lab, July 2026",
        sourceHref: SRC.indeedSeniority,
        ask: "Keep hiring juniors",
      },
    ],
    notes: [
      "Say how you reached an answer. Review a junior's spec before their code.",
      "Team action: ask for the spec first in code review.",
      "To managers: \"If nobody hires juniors now, there are no seniors in five years.\"",
    ],
  },
  {
    number: 29,
    act: "4. You",
    name: "Seniors and juniors",
    steps: [{ kind: "statement", text: "Pair with a junior this week" }],
    notes: [
      "Write one PR comment that explains why, not just what.",
      "Book 30 minutes of pairing with your most junior teammate.",
      "Say \"I don't know, let's figure it out together\" out loud.",
      "Share one mistake you made this month.",
      "Don't fix their code silently, and don't say \"just Google it\". They'll get AI slop instead.",
    ],
  },
  {
    number: 30,
    act: "4. You",
    name: "What we owe each other, check-in 3",
    steps: [{ kind: "statement", text: "What we owe each other" }, { kind: "checkin", checkin: 3 }],
    notes: [
      "\"And this one is for all of us, wherever we are in our careers.\"",
      "Support human-made content: share it, pay for it, show up. \"You showing up today counts.\"",
      "\"Today, talk to one person in the hallway you don't know yet.\"",
      "Next click opens check-in 3. 30 seconds.",
    ],
  },
  {
    number: 31,
    act: "5. The educators are back",
    name: "Educators and content creators",
    steps: [{ kind: "statement", text: "What about educators and content creators?" }],
    notes: [
      "Ask it the way the room would ask you. You're one of them.",
      "\"Don't worry. Your educators, me included, are getting back on their feet. We're learning from what worked and what didn't.\"",
      "Educators: be honest about what you don't know yet.",
      "\"Here's what still lands.\"",
    ],
  },
  {
    number: 32,
    act: "5. The educators are back",
    name: "What still lands",
    steps: [{ kind: "drawing", drawing: "formats", caption: "What still lands" }],
    notes: [
      "Workshops: people build and get stuck with help nearby.",
      "Talks: the hallway conversation afterwards.",
      "Videos: people see someone think, get confused and recover.",
      "Blogs: a post you write today gets found years later by someone who is stuck.",
      "Docs are still the top way developers learn (59%), AI tools second (53%). Stack Overflow survey 2026.",
    ],
  },
  {
    number: 33,
    act: "5. The educators are back",
    name: "People who teach",
    steps: [{ kind: "statement", text: "Teach how you decide and debug" }],
    notes: [
      "Start from a problem people have.",
      "A format to try: attendees write a short spec for something they need, then build it with an agent while you coach the steering.",
    ],
  },
  {
    number: 34,
    act: "5. The educators are back",
    name: "Local content",
    steps: [
      {
        kind: "number",
        figure: "32 million",
        line: "developers on GitHub in India, second only to the US",
        source: "GitHub Octoverse 2026, via Digit",
        sourceHref: SRC.octoverse,
        drawing: "map",
      },
    ],
    notes: [
      "Brazil: 10.2 million.",
      "AI makes generic English content almost free. Content in someone's own language, with local examples, is harder to fake.",
      "You used an AI tool to fix the grammar in your spec. AI can help you write. It cannot be from your city.",
      "\"Raise your hand if English isn't your first language.\"",
    ],
  },
  {
    number: 35,
    act: "5. The educators are back",
    name: "AI slop",
    steps: [
      {
        kind: "number",
        figure: "25%",
        line: "of pull requests to open source are estimated to be AI slop",
        source: "Linux Foundation Research, October 2026",
        sourceHref: SRC.linuxFoundation,
        drawing: "slop",
      },
    ],
    notes: [
      "curl ended its bug bounty in January 2026, after confirmed reports fell from over 15% to under 5% (Daniel Stenberg).",
      "Slop is what AI produces when nobody brought an idea or checked the result.",
      "Link to slide 19: the spec was the idea, and you checked the output.",
    ],
  },
  {
    number: 36,
    act: "Close",
    name: "What I know, and what I don't",
    steps: [{ kind: "statement", text: "What I know, and what I don't" }],
    notes: [
      "\"I can't tell you every job is safe. I don't know what 2030 looks like.\"",
      "\"What I do know: Europe is millions of developers short. Learning still works when you ask why. And in my own work this year, the hard parts were still mine.\"",
      "\"AI brings my creativity to the work. It doesn't come up with what I can't think of.\"",
      "Slow, steady, no jokes on this one.",
    ],
  },
  {
    number: 37,
    act: "Close",
    name: "Check-in 4, before and after",
    steps: [{ kind: "checkin", checkin: 4 }, { kind: "compare" }],
    notes: [
      "Do not comment while people vote. 30 seconds.",
      "Next click shows check-in 1 next to check-in 4. Read the shift honestly.",
      "\"Forty minutes ago this room felt like I did in Yokohama in 2023.\"",
      "Phones now show a next-step card. Tell the room: \"Look at your phone. Pick where you are, and you get one thing to do this week.\"",
    ],
  },
];

export function stepCount(slide: number): number {
  return SLIDES[slide - 1]?.steps.length ?? 1;
}

/**
 * The slides with another language's words laid over the English structure.
 * Throws (and so stops the build) when a text is missing, or when a slide or
 * step doesn't line up, so a half-translated talk can't ship.
 */
function localize(texts: readonly SlideText[], label: string): readonly Slide[] {
  if (texts.length !== SLIDES.length) {
    throw new Error(`talk-live ${label}: ${texts.length} slides, the English talk has ${SLIDES.length}`);
  }
  const need = (value: string | undefined, where: string): string => {
    if (value === undefined || value.trim() === "") throw new Error(`talk-live ${label}: missing ${where}`);
    return value;
  };
  return SLIDES.map((slide, i) => {
    const t = texts[i];
    if (!t) throw new Error(`talk-live ${label}: missing slide ${slide.number}`);
    if (t.steps.length !== slide.steps.length) {
      throw new Error(`talk-live ${label}: slide ${slide.number} has ${t.steps.length} steps, English has ${slide.steps.length}`);
    }
    if (t.notes.length === 0) throw new Error(`talk-live ${label}: slide ${slide.number} has no notes`);
    const steps = slide.steps.map((screen, s): Screen => {
      const st = t.steps[s] ?? {};
      const where = (field: string): string => `slide ${slide.number} step ${s + 1} ${field}`;
      switch (screen.kind) {
        case "title":
          return { ...screen, title: need(st.title, where("title")), byline: need(st.byline, where("byline")) };
        case "drawing":
          return {
            ...screen,
            ...(screen.caption !== undefined ? { caption: need(st.caption, where("caption")) } : {}),
            ...(screen.photo !== undefined ? { photo: { ...screen.photo, alt: need(st.photoAlt, where("photo alt")) } } : {}),
            ...(screen.qr !== undefined ? { qr: { ...screen.qr, label: need(st.qrLabel, where("QR label")) } } : {}),
          };
        case "number":
          return {
            ...screen,
            figure: need(st.figure, where("figure")),
            line: need(st.line, where("line")),
            source: need(st.source, where("source")),
            ...(screen.ask !== undefined ? { ask: need(st.ask, where("ask")) } : {}),
          };
        case "statement":
          return { ...screen, text: need(st.text, where("text")) };
        case "chat":
          return {
            ...screen,
            question: need(st.question, where("question")),
            answer: need(st.answer, where("answer")),
            answerAfter: need(st.answerAfter, where("answer after")),
            caption: need(st.caption, where("caption")),
          };
        case "checkin":
        case "compare":
        case "applause":
          return screen;
      }
    });
    return {
      ...slide,
      act: need(t.act, `slide ${slide.number} act`),
      name: need(t.name, `slide ${slide.number} name`),
      steps,
      notes: t.notes,
    };
  });
}

const SLIDES_BY_LANG: Readonly<Record<Lang, readonly Slide[]>> = {
  en: SLIDES,
  tr: localize(TR_SLIDES, "Turkish"),
};

/** The talk's slides, with text and notes, in a language. Same structure in every language. */
export function slidesFor(lang: Lang): readonly Slide[] {
  return SLIDES_BY_LANG[lang];
}

/** The position from which phones show the takeaway cards (after check-in 4). */
export const TAKEAWAYS_FROM = { slide: 37, step: 1 } as const;

export type Takeaway = Readonly<{ id: string; label: string; steps: readonly string[] }>;

/** One card per audience, shown on phones at the end of the talk. */
export const TAKEAWAYS: readonly Takeaway[] = [
  {
    id: "learning",
    label: "I'm learning to code",
    steps: [
      "Pick a small project you want for yourself. Before you start, write one page: what it does, what it won't do, and what done means.",
      "Build it with AI, and ask why at every step. Put the page in the repository next to the code.",
      "Go to one meetup this month and ask someone what they're building.",
    ],
  },
  {
    id: "early",
    label: "I'm early in my career",
    steps: [
      "Try it yourself first. Then ask AI why it works and what would break it.",
      "Talk to more people: one question to a senior every week, and the hallway track at every event.",
      "Commit the spec or PRD with your side projects, so a hiring manager can read how you think.",
      "Find one open source project and send a small change with a clear explanation.",
    ],
  },
  {
    id: "experienced",
    label: "I'm an experienced developer",
    steps: [
      "Book 30 minutes of pairing with your most junior teammate this week.",
      "On your next code review, ask for the spec before you read the code.",
      "When a junior asks you something, show them how you found the answer as well as the answer.",
    ],
  },
  {
    id: "lead",
    label: "I lead a team or hire",
    steps: [
      "Keep hiring juniors. Seniors come from juniors.",
      "Make the spec or PRD part of your team's review.",
      "Give new people real problems and time to struggle with them.",
    ],
  },
  {
    id: "teach",
    label: "I teach or make content",
    steps: [
      "Start your next workshop, talk or post from a problem people have. Bring the product in as one way to solve it.",
      "Let learners write a spec for something they need, then coach them while they build it.",
    ],
  },
];

export const TAKEAWAY_TODAY = "Today: talk to someone you don't know in the hallway.";

/** The takeaway cards in a language. Throws at build time if a card is missing. */
export function takeawaysFor(lang: Lang): readonly Takeaway[] {
  if (lang === "en") return TAKEAWAYS;
  return TAKEAWAYS.map((card) => {
    const t = TR_TAKEAWAYS[card.id];
    if (!t || t.steps.length === 0) throw new Error(`talk-live Turkish: missing takeaway card ${card.id}`);
    return { id: card.id, label: t.label, steps: t.steps };
  });
}

/** The talk title in a language. */
export function talkTitle(lang: Lang): string {
  return lang === "tr" ? TR_TITLE : TALK_TITLE;
}

export type Resource = Readonly<{ label: string; href: string }>;
export type ResourceGroup = Readonly<{ title: string; items: readonly Resource[] }>;

/** Every source and link in the talk, shown as tappable links on the phone page. */
export const RESOURCES: readonly ResourceGroup[] = [
  {
    title: "From Salih",
    items: [
      { label: "Building an Agent Friendly Personal Website with Specs", href: "https://dev.to/aws/building-an-agent-friendly-personal-website-with-specs-11b4" },
      { label: "7 Tips to Make Your AI Agent More Predictable", href: "https://dev.to/aws/7-tips-to-make-your-ai-agent-more-predictable-1ga4" },
      { label: "salih.dev", href: "https://salih.dev/" },
      { label: "Matt Pocock's skills, including grill-me", href: "https://github.com/mattpocock/skills" },
    ],
  },
  {
    title: "Jobs and the market",
    items: [
      { label: "Indeed Hiring Lab: the European data centre build-out (Sep 2026)", href: SRC.indeedEurope },
      { label: "Indeed Hiring Lab: UK labour market snapshot (Sep 2026)", href: SRC.indeedUk },
      { label: "Eurostat: ICT specialists in employment", href: SRC.eurostatIct },
      { label: "Eurostat: towards the Digital Decade targets", href: SRC.eurostatDigitalDecade },
      { label: "Indeed Hiring Lab: AI and job postings (Jul 2026)", href: SRC.indeedUs },
      { label: "Indeed Hiring Lab: the labor market is tilting toward seniority (Jul 2026)", href: SRC.indeedSeniority },
      { label: "Yale Budget Lab: AI labor market tracker", href: "https://interactives.budgetlab.yale.edu/tools/ai-labor-market-tracker/" },
      { label: "Stanford Digital Economy Lab: Canaries in the Coal Mine (Aug 2026)", href: "https://digitaleconomy.stanford.edu/news/canariesaug26/" },
    ],
  },
  {
    title: "Learning and AI",
    items: [
      { label: "Anthropic: how AI assistance affects coding skills, via InfoQ (Jan 2026)", href: SRC.anthropic },
      { label: "METR: experienced developers and AI tools (2025)", href: "https://metr.org/blog/2025-07-10-early-2025-ai-experienced-os-dev-study/" },
      { label: "Bjork and Bjork: desirable difficulties (2020)", href: "https://bjorklab.psych.ucla.edu/wp-content/uploads/sites/13/2021/01/RABjorkELBjorkJARMAC2020ForPostingSingleSpaced.pdf" },
      { label: "Stack Overflow: how often people copy and paste (2021)", href: SRC.stackOverflowCopy },
      { label: "Crockford on JavaScript, Volume One: The Early Years (2010)", href: SRC.crockford },
      { label: "JetBrains: which AI coding tools developers use at work (Jan 2026)", href: SRC.jetbrains2026 },
      { label: "JetBrains: State of Developer Ecosystem 2025", href: SRC.jetbrains2025 },
      { label: "Sonar: State of Code developer survey (Jan 2026)", href: SRC.sonar },
      { label: "Stack Overflow Developer Survey 2026: AI", href: SRC.stackOverflowAi },
    ],
  },
  {
    title: "Content, noise and community",
    items: [
      { label: "Graphite: AI now writes as many online articles as humans", href: SRC.graphite },
      { label: "Graphite: AI content and search", href: "https://graphite.io/five-percent/research/ai-content-and-search" },
      { label: "Linux Foundation Research: GenAI and open source (Oct 2026)", href: SRC.linuxFoundation },
      { label: "Daniel Stenberg: the end of the curl bug bounty", href: "https://daniel.haxx.se/blog/2026/01/26/the-end-of-the-curl-bug-bounty/" },
      { label: "Wiz: the exposed Moltbook database (Feb 2026)", href: SRC.wizMoltbook },
      { label: "OpenAI: the axios developer tool compromise (Mar 2026)", href: SRC.openaiAxios },
      { label: "GitHub Octoverse 2026, via Digit", href: SRC.octoverse },
      { label: "Guo: non-native English speakers learning programming (CHI 2018)", href: "https://pg.ucsd.edu/publications/non-native-english-speakers-learning-programming_CHI-2018.pdf" },
      { label: "GitHub: Copilot generally available (Jun 2022)", href: "https://github.blog/news-insights/product-news/github-copilot-is-generally-available-to-all-developers/" },
      { label: "OpenAI: Introducing ChatGPT (Nov 2022)", href: "https://openai.com/index/chatgpt/" },
    ],
  },
  {
    title: "The headlines on slides 7 and 11",
    items: [...NOISE_HEADLINES, ...QUIET_HEADLINES].map((h) => ({
      label: `${h.text} (${h.outlet}, ${h.date})`,
      href: h.href,
    })),
  },
];

if (TR_RESOURCE_TITLES.length !== RESOURCES.length) {
  throw new Error(`talk-live Turkish: ${TR_RESOURCE_TITLES.length} resource titles, there are ${RESOURCES.length} groups`);
}
// Building the Turkish cards once here stops the build if one is missing.
takeawaysFor("tr");

/** The resource groups in a language. The links keep their original titles. */
export function resourcesFor(lang: Lang): readonly ResourceGroup[] {
  if (lang === "en") return RESOURCES;
  return RESOURCES.map((group, i) => ({ ...group, title: TR_RESOURCE_TITLES[i] ?? group.title }));
}
