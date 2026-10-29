import type { Slide } from "./types";

/** The public base path of the talk, under salih.dev's Talks section. */
export const TALK_BASE = "/talks/who-teaches-the-developers/";
export const JOIN_PATH = `${TALK_BASE}join/`;

export const TALK_TITLE = "Who teaches the developers when the educators stop?";
export const CHECKIN_QUESTION = "How do you feel about AI and your career right now?";

/**
 * The 30 slides, in the order of the outline
 * (learning-in-the-age-of-ai-talk.md). The audience sees one drawing, one line
 * or one number per step; everything else is in `notes`, which only the
 * presenter view shows.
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
    notes: [
      "No QR code yet. Eyes up, not phones out.",
      "Walk to center and wait for the room to settle.",
    ],
  },
  {
    number: 2,
    act: "Opening",
    name: "A question first",
    steps: [
      {
        kind: "drawing",
        drawing: "hands",
        caption: "Have you wondered, this year, whether AI makes your work pointless?",
      },
    ],
    notes: [
      "Ask them to raise a hand. Raise yours first and keep it up.",
      "Say what you see: \"That's most of you.\"",
      "\"Keep that feeling. I'm going to ask you about it four times today, and I want to see if we can move it.\"",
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
    act: "1. It's all over",
    name: "Tokyo, 2022",
    steps: [
      {
        kind: "drawing",
        drawing: "hello-tokyo",
        caption: "Tokyo, 2022",
        photoSlot: "Tokyo photo: Salih adds later",
      },
    ],
    notes: [
      "A developer relations conference in Tokyo. Someone from GitHub showed Copilot autocomplete, then wrote a comment asking it to translate \"Hello World\" into Japanese.",
      "Your reaction: \"Oh my god, this is incredible.\" Start with the excitement.",
      "Copilot became generally available on 21 June 2022 (GitHub blog).",
      "Turn: \"And then I watched what it did to some of the people around me.\"",
    ],
  },
  {
    number: 5,
    act: "1. It's all over",
    name: "People went quiet",
    steps: [{ kind: "drawing", drawing: "quiet", caption: "I watched people I learned from go quiet" }],
    notes: [
      "The DM from a friend who was stopping. Don't name them. Pause after \"I understood.\"",
      "Their reasons, as things people told you: identity crisis (\"Why am I explaining this when AI can do it in 3 seconds?\"), imposter syndrome, lost feedback, AI slop.",
      "About half of new English articles online are now mostly AI-generated (Graphite, 2026). Say \"about half\": the detectors make mistakes.",
      "Tone: sad, not angry.",
    ],
  },
  {
    number: 6,
    act: "1. It's all over",
    name: "Coming back",
    steps: [{ kind: "drawing", drawing: "back", caption: "And many of them are coming back" }],
    notes: [
      "Spoken anecdote: you talked to Maximilian Schwarzmüller recently and he is very excited about the future. His name never appears on a slide.",
      "Human-written articles still outrank AI-generated ones in search (Graphite, AI content and search).",
      "\"The noise is real. It just isn't winning.\"",
    ],
  },
  {
    number: 7,
    act: "1. It's all over",
    name: "Loud voices",
    steps: [{ kind: "drawing", drawing: "megaphones", caption: "\"It's all over.\"" }],
    notes: [
      "Read the headlines flatly: \"It's all over.\" \"Don't learn to code.\" \"Juniors are done.\"",
      "\"None of these people is helping the junior developer learning something new at 11pm tonight.\"",
      "Introduce that developer here. You come back to them at the end.",
    ],
  },
  {
    number: 8,
    act: "1. It's all over",
    name: "It is hard right now",
    quiet: true,
    steps: [
      {
        kind: "number",
        figure: "27.5%",
        line: "fewer US software job postings than in February 2020. The fall began before ChatGPT.",
        source: "Indeed Hiring Lab, July 2026",
        drawing: "postings",
        drawingFirst: true,
      },
    ],
    notes: [
      "Reactions are off on this slide.",
      "The drop started in 2022, before ChatGPT launched.",
      "Yale Budget Lab: no clear evidence yet that AI is causing labor market disruption.",
      "Causes researchers name: the end of the pandemic hiring boom, interest rates, right-sizing, remote work.",
      "Be fair: Stanford finds a real AI signal for 22 to 25 year olds in the most exposed jobs. Say \"mostly the economy\".",
    ],
  },
  {
    number: 9,
    act: "1. It's all over",
    name: "And it is turning",
    steps: [
      {
        kind: "number",
        figure: "+15%",
        line: "US software job postings since February 2025, while all postings fell 7%",
        source: "Indeed Hiring Lab, July 2026",
      },
    ],
    notes: [
      "Switch reactions back on if they are still off.",
      "The catch: 71% of that growth is senior roles.",
      "\"So the question is how you become that person, and how we help juniors get there faster.\"",
    ],
  },
  {
    number: 10,
    act: "2. We always copy-pasted",
    name: "We have always copied",
    steps: [
      {
        kind: "number",
        figure: "1 in 4",
        line: "Stack Overflow visitors copied something within five minutes",
        source: "Stack Overflow blog, 2021",
      },
    ],
    notes: [
      "40.6 million copies in two weeks.",
      "\"Raise your hand if you have pasted a Stack Overflow answer you did not fully understand.\" Raise yours first.",
      "Ask someone in the front row what they pasted.",
    ],
  },
  {
    number: 11,
    act: "2. We always copy-pasted",
    name: "Sometimes it cost us",
    steps: [{ kind: "drawing", drawing: "open-lock", caption: "Sometimes the copy cost us" }],
    notes: [
      "15.4% of 1.3 million Android apps contained security code copied from Stack Overflow, and 97.9% of those had at least one insecure snippet (Fischer et al., IEEE S&P 2017).",
      "One breath: people copied code that worked, shipped it, and it was insecure.",
      "Optional cut if you run long.",
    ],
  },
  {
    number: 12,
    act: "2. We always copy-pasted",
    name: "A whole feature",
    steps: [{ kind: "drawing", drawing: "copy-paste", caption: "Now the answer is a whole feature" }],
    notes: [
      "Same habit, bigger copy. The risk was always shipping code nobody understood.",
      "\"The developers who did well read the answer before they pasted it. Same skill now.\"",
    ],
  },
  {
    number: 13,
    act: "2. We always copy-pasted",
    name: "Check-in 2",
    steps: [{ kind: "checkin", checkin: 2 }],
    notes: ["30 seconds. React to the shift. If nothing moved: \"Fine, I have 25 more minutes.\""],
  },
  {
    number: 14,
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
      "One minute. A worked example of a technique, not a story about you.",
      "One spec file, one design image, one coding assistant, 19 blog posts imported.",
      "Never name the coding assistant on the slides.",
    ],
  },
  {
    number: 15,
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
    number: 16,
    act: "3. The driver's seat",
    name: "Driver's seat loop",
    steps: [{ kind: "drawing", drawing: "loop", caption: "Stay in the driver's seat" }],
    notes: [
      "Walk the loop with your hand on the screen. You appear twice in it.",
      "Those two moments are the \"read the answer before pasting\" step.",
    ],
  },
  {
    number: 17,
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
    ],
  },
  {
    number: 18,
    act: "3. The driver's seat",
    name: "When the struggle disappears",
    steps: [
      {
        kind: "number",
        figure: "67% vs 50%",
        line: "quiz scores after learning a new library by hand, and with AI",
        source: "Anthropic, January 2026, via InfoQ",
      },
    ],
    notes: [
      "The AI group was not significantly faster. 52 developers, randomized.",
      "Deliver plainly.",
    ],
  },
  {
    number: 19,
    act: "3. The driver's seat",
    name: "Asking why",
    steps: [
      {
        kind: "number",
        figure: "86% vs 39%",
        line: "top quiz scores: asked AI why it works, or only had it write the code",
        source: "Anthropic, January 2026, via InfoQ",
      },
    ],
    notes: [
      "The full ranges: 65 to 86% for asking why, 24 to 39% for only having it write the code. The slide shows the top of each range.",
      "The turning point. Slow down and smile.",
    ],
  },
  {
    number: 20,
    act: "3. The driver's seat",
    name: "Where it sticks",
    steps: [{ kind: "statement", text: "The struggle is where it sticks" }],
    notes: [
      "\"Desirable difficulty\" (Bjork and Bjork, UCLA, 2020).",
      "\"Think of a bug you still remember years later. Now think of one you pasted a fix for last week.\" Five seconds of silence.",
      "\"So what does this look like at different points in a career?\"",
    ],
  },
  {
    number: 21,
    act: "4. Three levels",
    name: "Early career",
    steps: [{ kind: "drawing", drawing: "ladder-climber", caption: "Early career: try first, then ask why" }],
    notes: [
      "A route without a job: a public project with the spec committed next to the code, open source, a local meetup.",
      "Tonight: write a one-page spec before your next side project and put it in the repository.",
    ],
  },
  {
    number: 22,
    act: "4. Three levels",
    name: "Experienced developers",
    steps: [
      {
        kind: "number",
        figure: "69.3%",
        line: "of US software job postings were senior roles in early 2026",
        source: "Indeed Hiring Lab, July 2026",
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
    number: 23,
    act: "4. Three levels",
    name: "People who teach",
    steps: [{ kind: "statement", text: "Teach how you decide and debug" }],
    notes: [
      "Start from a problem people have.",
      "A format to try: attendees write a short spec for something they need, then build it with an agent while you coach the steering.",
    ],
  },
  {
    number: 24,
    act: "4. Three levels",
    name: "What we owe each other, check-in 3",
    steps: [{ kind: "statement", text: "What we owe each other" }, { kind: "checkin", checkin: 3 }],
    notes: [
      "Juniors: ask \"why\", not just \"write this\".",
      "Experienced developers: show how you reached the answer.",
      "Educators: be honest about what you don't know yet.",
      "Everyone: support human-made content by sharing it, paying for it, showing up. \"You showing up today counts.\"",
      "Next click opens check-in 3. 30 seconds.",
    ],
  },
  {
    number: 25,
    act: "5. From the inside",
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
    number: 26,
    act: "5. From the inside",
    name: "Local content",
    steps: [
      {
        kind: "number",
        figure: "32 million",
        line: "developers on GitHub in India, second only to the US",
        source: "GitHub Octoverse 2026, via Digit",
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
    number: 27,
    act: "5. From the inside",
    name: "AI slop",
    steps: [
      {
        kind: "number",
        figure: "25%",
        line: "of pull requests to open source are estimated to be AI slop",
        source: "Linux Foundation Research, October 2026",
        drawing: "slop",
      },
    ],
    notes: [
      "curl ended its bug bounty in January 2026, after confirmed reports fell from over 15% to under 5% (Daniel Stenberg).",
      "Slop is what AI produces when nobody brought an idea or checked the result.",
      "Link to slide 15: the spec was the idea, and you checked the output.",
    ],
  },
  {
    number: 28,
    act: "5. From the inside",
    name: "My mistake",
    steps: [{ kind: "statement", text: "I used to start from the product" }],
    notes: [
      "For a long time your content was a basic app built to raise awareness of a product. Low turnout, few comments, few likes.",
      "Now you start from a problem, and measure success by the questions you get.",
      "\"If you come and ask me about your own work after this, that's how I'll know this talk worked.\"",
    ],
  },
  {
    number: 29,
    act: "Close",
    name: "Check-in 4, before and after",
    steps: [{ kind: "checkin", checkin: 4 }, { kind: "compare" }],
    notes: [
      "Do not comment while people vote. 30 seconds.",
      "Next click shows check-in 1 next to check-in 4. Read the shift honestly.",
      "\"Forty minutes ago this room felt like I did in Tokyo in 2022.\"",
      "Phones now show a next-step card. Tell the room: \"Look at your phone. Pick where you are, and you get one thing to do this week.\"",
    ],
  },
  {
    number: 30,
    act: "Close",
    name: "The developer at 11pm",
    steps: [
      {
        kind: "drawing",
        drawing: "night-together",
        caption: "Today, talk to someone you don't know in the hallway",
      },
    ],
    notes: [
      "Return to the developer from slide 7. Everyone here can be the person who helps them.",
      "AI brings your creativity to the work. It does not come up with what you can't think of.",
      "This week: help one person learn one thing. Answer a question, write down what you learned, or ask someone why.",
      "\"Before you open your laptop, find one person you don't know and ask what they're working on.\"",
      "Resources QR code: TBA.",
      "Leave this slide up through Q&A. The next-step cards stay on their phones, so they can come back to them later.",
      "Last line, quiet: \"The work still matters. Thank you.\"",
    ],
  },
];

export function stepCount(slide: number): number {
  return SLIDES[slide - 1]?.steps.length ?? 1;
}

/** The position from which phones show the takeaway cards (after check-in 4). */
export const TAKEAWAYS_FROM = { slide: 29, step: 1 } as const;

export type Takeaway = Readonly<{ id: string; label: string; steps: readonly string[] }>;

/** One card per audience, shown on phones at the end of the talk. */
export const TAKEAWAYS: readonly Takeaway[] = [
  {
    id: "learning",
    label: "I'm learning to code",
    steps: [
      "Pick a small project you want for yourself. Before you start, write one page: what it does, what it won't do, and what done means.",
      "Build it with AI, and ask why at every step. Put the page in the repository next to the code.",
    ],
  },
  {
    id: "early",
    label: "I'm early in my career",
    steps: [
      "Try it yourself first. Then ask AI why it works and what would break it.",
      "Commit the spec or PRD with your side projects, so a hiring manager can read how you think.",
      "Find one open source project and send a small change with a clear explanation.",
    ],
  },
  {
    id: "experienced",
    label: "I'm an experienced developer",
    steps: [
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
