# CLAUDE.md

## Project

MacroPilot is a personal macro and calorie tracker for **iOS and Android**. Everything is on the device: no server, no account ([`0003`](./docs/adr/0003-data-and-rules-live-on-the-device.md)). The macros are protein, carbohydrate, fat, fibre and alcohol; vitamins and minerals are out of scope.

`CONTEXT.md` is the ubiquitous language; read it before naming anything. The first `/grill-with-docs` writes it. The decisions the design rests on are in [`docs/adr/`](./docs/adr/). [`DESIGN.md`](./DESIGN.md) is **Trim**, the design system; its live reference is `app/design.tsx`, and if the two disagree the page is wrong.

## Status

**Epics 1 to 7 have passed** the user's test on the iPhone (26 and 30 November, 2, 4, 7, 9 and 14 December 2026). Epic 7's break-it found #544 and #545, which wait on the user's word (Questions 14 and 33 on #11). **Epic 8**, *Shape it to me* (#12), was closed on the user's word on 16 December after its one issue, #548, which removed the *Calorie tracking* setting; its iPhone check is folded into the bug bash's. **Epic 9**, *Common foods* (#553, PRD #554), passed on 19 December 2026: #556–#561 and #599, a bundled catalog from the AFCD found from Log's filter and Add food (ADR 0019); a Food filled from one carries no barcode. Low-priority findings wait for a bug bash branch (#210–#214, and each epic's list on its issue: #7, #8, #9, #11, #12 and #553).

Tabs:
- **Today:** the day's ring, totals and entries, tomorrow's entries, and the goal row.
- **Progress:** the Goal card, Your weight (the Weight Timeline, with each day's Calories against its budget and the Planned Weight), the History row (a calendar, and any past day's weight and Entries), What you're eating (the Intake Breakdown) and the Weekly Review ledger.
- **Foods:** a list with each food's Tags; Add food, with a barcode scan; a food's edit and delete; Recipes (added, finished and weighed); and Manage tags from the bar.

A logged Entry is corrected from Today.
- **Profile:** the details, the Goal and past Goals.
- **Developer:** development builds only.

Log is a sheet opened by Today's + (#199): Frequent foods, the filter, the tag chips, a weighed food or an estimate, for today or tomorrow. While the filter holds a query, the matching Common foods stand below the matching Foods, and logging one makes it a Food.

The EAS project is `@skrymer/macropilot`. Its iOS development build is of 14 December, on Expo 58.1.3 (#530). For the user's test, Metro serves `main` on its own port: another project's Metro may hold 8081.

## Communication

**Write TL;DR first.** Lead with the answer, the recommendation, or the finding. Then stop.

- **A question is a recommendation plus the ask**, in a line or two.
- **Reasoning belongs in the artifact, not the chat**: the ADR, `CONTEXT.md`, or the issue.
- **No preamble**, no recap of what was just read.
- **Report outcomes plainly.** If something failed, say so with the evidence.

**The exception: committed documents are not terse.** ADRs, specs and issues carry the full reasoning, because a reader who sees only the decision will undo it.

Documents and comments here stand alone: they do not refer to other repositories of the user's.

## Architecture

```
src/domain/      pure TypeScript: no react, react-native or expo, no ports
src/storage/     expo-sqlite adapters behind narrow ports, and their in-memory fakes
src/lifecycle/   the Clock port: SystemClock and ScriptedClock
src/device/      the phone's camera and network: the Scanner and ProductLookup ports, their adapters, fakes and contexts, and lookUp
src/components/  shared UI: presents values, judges nothing
app/             Expo Router screens: present values, judge nothing
```

**The domain core computes; the UI presents** ([`0002`](./docs/adr/0002-the-domain-core-is-framework-free.md)).

## How a feature gets built

1. **`/grill-with-docs`**: challenge the plan. New terms and ADRs are written as they crystallise. A plan that survives unchanged was grilled too gently. Each state it specifies names the **Intended User** who meets it (`CONTEXT.md`); one no Intended User reaches is not built (the user's word, 29 November 2026; memory only-what-breaks).
   A new feature's screen, or a change to one that exists, then gets a **`/prototype`** the user judges. A screen ported from the reference app does not.
2. **`/to-issues`**: break it into independently grabbable GitHub issues.
3. **`rn-dev`**, its *Test strategy*: one red-green slice at a time, which probity enforces.
4. **`/feature-sign-off`**: `/simplify`, `/mutation-test`, `/code-review medium`, `/check-adrs`, `/verify`, in that order, then `/post-mortem`, which turns what the run cost into changes to the process.

Then commit on a feature branch, push, open a PR, and merge when CI is green, without asking. Small slices of one PRD may share a PR and a sign-off.

**The user tests an epic, never an issue** ([`0004`](./docs/adr/0004-an-issue-is-verified-on-the-emulator-and-an-epic-on-the-iphone.md)). The agent verifies each issue on the Android emulator, break-it tester included. When a PRD's last issue merges, the agent walks the whole epic there, runs the break-it tester over it, and hands the user a short script for iOS: from a fresh install, what only an iPhone can show (its prompts and presentation, the real camera and haptics, the new screens in dark and at the largest text), walked with them one check at a time. Building the next epic starts once the user passes it.

## Testing

**A unit owes its own test exactly when it owns an invariant, a judgement or a translation** ([`0001`](./docs/adr/0001-a-unit-owes-its-own-test-when-it-owns-something.md)). Everything else is driven through the screen test. Only the external boundaries listed there are stubbed, and a fake of a port is not a mock. Every test is given / when / then. **Assert the unknowns**: an unknown is never `0` and never a dash.

## Working rules

- Production code is written with Edit or Write, where probity judges it; the Bash guard rolls back anything else. A source file is deleted with Bash, in a command of its own; a lint rule is the user's to delete. A committed test changes or goes only with the behaviour it pins, on a recorded decision read into the session first (the issue, `CONTEXT.md`, an ADR, `DESIGN.md`): probity judges it, and refuses one weakened to get a green (the user's word, 29 November 2026). A refusal needs a real failing test, or the measured fault when only the pixels or the device can show it, or for how iOS presents a page the user's recorded word ([`0001`](./docs/adr/0001-a-unit-owes-its-own-test-when-it-owns-something.md)). A refactor is not judged by probity: it is made in a refactor window (`rn-dev`, *Test strategy*), checked by the tests that cover it and rolled back if they fail (the user's word, 28 November 2026). So is a refactor of committed tests, in a window opened with `--tests` on them: `test-refactor.mjs` lets a write through only when it keeps the same tests, every `expect` in its own test and none skipped or focused, and the close reruns them (#468; the user's word, 9 December 2026).
- Read source, test and flow files with Read; the guard refuses `cat`, `sed` and `grep` on them, whatever the harness suggests (the user's word, 20 December 2026: five of epic 9's seven slices lost 6 to 13 turns each to it).
- Never `gate | tail && commit`, nor a measurement and the merge in one command: check the gate's own status, read the number, then write the PR; run `git status` before `git add -A`.
- Two sessions never share a checkout. One that finds another working here (`ListAgents`, `git worktree list`) works in its own `git worktree add`: the Bash guard snapshots the checkout on every command, and rolls back the other session's edits as if Bash wrote them.
- Regroup commits on the merge-base. A conflicting PR gets `origin/main` merged in, never a rebase and force-push.

## Stack

Expo with a dev build (never Expo Go), Expo Router, TypeScript strict, NativeWind 4, expo-sqlite behind a port, React Hook Form with Zod ([`0009`](./docs/adr/0009-forms-are-react-hook-form-with-zod-and-the-domain-still-judges.md)), Jest via jest-expo, RNTL, StrykerJS, probity. EAS Build for iOS, because the development machine runs Linux; Android builds locally.

## Agent skills

In [`.claude/skills/`](./.claude/skills/): `rn-dev` (read it first for any app change), `platform-conventions`, `component-testing-best-practices`, `verify`, `break-it` (an exploring tester on the emulator), `drive-emulator` and `agent-device` (how both drive the app), `debug`, `prototype` (new features and changes to screens, never a ported one), `mutation-test`, `check-adrs`, `post-mortem`, `feature-sign-off`.

### Issue tracker

GitHub issues on `skrymer/MacroPilot`, with the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `CONTEXT.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
