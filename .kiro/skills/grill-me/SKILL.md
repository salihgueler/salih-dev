---
name: grill-me
description: A relentless round-based interview to stress-test and sharpen a plan, design, decision, or idea before building. Maps decisions as a design tree, asks the whole frontier each round with recommended answers, and keeps going until nothing is silently assumed. Use when the user wants to pressure-test their thinking, says "grill me", "stress-test this" or "poke holes in this", or before writing a PRD or spec for a new feature.
---

# Grill Me

Adapted from Matt Pocock's `grill-me` and `grilling` skills
(https://github.com/mattpocock/skills, MIT license). This version folds both
into one self-contained skill.

Interview the user relentlessly until you reach a shared understanding. Map the
problem as a **design tree**: every decision branches into the decisions that
hang off it.

Work the tree in **rounds**. The **frontier** is every decision whose
prerequisites are already settled: the questions you can ask _now_ without
guessing at answers you haven't heard yet. Ask the whole frontier in one round:
number each question and give your recommended answer. Then wait for the user's
answers before the next round.

Format a round like this:

```
❓ **Q1** - **<question title>**: <question body, may be multiple paragraphs, may include multiple choices>

➡️ <your recommended answer>

---

❓ **Q2** - **<question title>**: <question body, may be multiple paragraphs, may include multiple choices>

➡️ <your recommended answer>
```

Word each question so "yes" accepts your recommended answer.

Each round of answers reshapes the tree: settled decisions push the frontier
outward and unblock questions that depended on them. Recompute the frontier and
ask the next round. A question whose answer depends on another question still
open in this round belongs to a _later_ round, not this one.

Finding _facts_ is your job, never the user's. When a frontier question needs a
fact from the environment (filesystem, tools, repo state), go find it yourself
(read the code, run the lookup, or dispatch a sub-agent); don't ask the user for
anything you could look up. Don't block on it: a running exploration is an
unsettled prerequisite, so only the questions downstream of it wait; ask the
rest of the frontier now. The _decisions_ are the user's: put each to them and
wait.

The session is done when the frontier is empty: every branch of the design tree
visited, nothing left silently assumed. Do not act on the plan until the user
confirms you have reached a shared understanding.

## In this repository

- Read `AGENTS.md`, `spec.md` and the feature's folder in `.kiro/specs/` before
  the first round, so you never ask what the repo already answers.
- When the grilling settles a new feature, offer to write its `prd.md` next to
  the other PRDs in `.kiro/specs/<feature>/`.
