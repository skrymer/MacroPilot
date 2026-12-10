---
name: feature-sign-off
description: The pre-commit sign-off gate for a finished feature or fix. Runs five quality gates in order — /simplify, /mutation-test, /code-review, /check-adrs, then /verify on the Android emulator — fixing what each surfaces before moving on, and only then commits and pushes, with a post-mortem after that turns what the run cost into changes to the process. Use when a change is functionally complete and the user says "sign off", "ready to commit", "ready to push", "wrap up this feature", "run the gates", or before opening a PR.
---

# Feature sign-off

The gate a change passes through once it is functionally complete, *before* it is committed. Each gate is a real skill; this one is the conductor.

Run it from a working tree where the behaviour is done **and the suite is green** (`npm test`), **and every criterion of the issue's that only the device can show has its measurement from the build**: a size, a text size, the keyboard, a scroll. **So does every sentence the change writes into DESIGN.md and every PRD story the issue names**, each mapped to its test or measurement in `gates/criteria.md` beside simplify's report, which `charters.mjs gate <issue> simplify` refuses without (on #323 the torch's accent fill, a DESIGN.md line the change itself wrote, and PRD #317's story 29 were built only after the build was called done). On #284 the issue's own *Text at double* was first looked at in verify, after four gates: the tile broke its name and kcal, and the fix ran all four again, with a second flow suite of 15 minutes. **So has every flow the change adds or edits a passing run over its content as it stands**: run them with `--report-junit <report>`, then `charters.mjs flows <issue> --junit <report>`, which simplify's stamp is refused without (#390: a flow written in the build was first run at verify, and failed). **A fault a gate finds on one branch of an epic is searched for on every other branch of it before that one's gates run** (on #390 code review found Edit food unkeyed by its record and the flow selecting a filled field by its label; #389's forms, already written, had both, and found them at its own verify and its own second code review). **A fix the repo's own sign-off tooling needs before a feature can stamp** (`charters.mjs`, a hook, a skill's script) goes on a branch of its own, merged first, as a flake fix does: in the feature's diff every reviewer reads it and every fix to it voids the feature's stamps (on #467 most of ten simplify rounds and every code-review finding were in `charters.mjs`). Tooling the change itself writes for its own checks stays in it (memory *judge a fault by who meets it*). It does not replace TDD during the build — it is the exit gate, not a substitute for red-green. Gate 2 in particular assumes a green suite: a failing test makes mutation results meaningless.

**A finding whose fix needs what the PRD's *Out of Scope* gives a later epic, or what a grill row on the epic decided, is asked of the user before any code**, whichever gate found it, and however the reference app does it: the reference never outranks the user's word. On #131, code review's budget at 0 or less was fixed by porting the Suspended Deficit, which the PRD put in epic 3 and the grill had ruled out; the user kept it, but only after a CONTEXT.md term, a Stryker run, every gate again and a new issue had been spent without asking.

## The five gates, in order

Address what each surfaces *before* starting the next. When a gate is done, record it on the code as it stands, on what its run left: write the gate's report to a file (`<scratchpad>/gates/<gate>.md`: the findings and their triage, Stryker's verdicts, the ADR board), then `node .claude/skills/break-it/scripts/charters.mjs gate <issue> <gate> --evidence <file>` (`verify` may give `--photos <dir>` instead). Both are refused when older than the last edit: a gate whose code changed runs again and writes a new report. A later fix drops the stamps of the gates before it, and `charters.mjs gates <issue>` names each one to run again. **A fix to prose alone** (a skill, a `.md`), touching no code and no test: `mutation-test`'s stamp stands, since Stryker reads neither; the other gates are re-read by hand over that delta, and each report gets a section naming the files it changed and what the reading found (a heading with *re-read* in it, which `charters.mjs gate` refuses when code or a test changed since the gate last ran), then is stamped again (the user's word, 27 November 2026, after #88's three Stryker runs over unchanged code). **A change to a script's comments or layout alone** keeps every stamp, verify's and the break-it charters included: the stamp is taken over the code as it runs, its parse tree with comments, layout, parentheses the tree implies, quote style and separators left out, so nothing is run again (the user's word, 27 November 2026, after #111's three Stryker runs over unchanged logic; the parse tree in place of TypeScript's printer, which kept an array's line breaks so that a Prettier wrap voided every stamp, on #467, the user's word, 10 December 2026). **So does a change to a flow's comments or layout alone**: an `e2e/` flow is stamped as its parsed YAML (the user's word, 9 December 2026, after #393's reworded comment owed a flow run and a code review). Any other delta to code or a test runs each gate again in full (a hand re-read is never a re-stamp of one: the user's word, 6 December 2026, on #363, where simplify was re-stamped by hand over a deleted dead guard and a test red against a mutant, and the user said *do not add an exemption*), but for one: **a fix made for a later gate re-runs Stryker only over the lines that fix changed** (`scope.sh` against the commit before it), not every gate from the top (the user's word, 29 November 2026, after #180's eight Stryker runs).

1. **`/simplify` — clean it up.** Apply reuse, simplification, efficiency and altitude cleanups to the changed code. A condition built in `app/` from domain calls is always an altitude cleanup: it moves into the domain, test-first (ADR 0002; on #168 simplify kept one and check-adrs sent it back). It *edits* the tree, so run it before the bug hunt — the reviewer then reads the code you are actually shipping. Its cleanups are refactors, made in a refactor window (`rn-dev`, *Test strategy*), whose close re-runs the tests. Its reviewers get the diff from the merge-base, as `check-adrs` step 1 takes it, **written to a scratchpad file the prompt names** (`git diff $(git merge-base HEAD origin/main) > <scratchpad>/change.diff`, and `git diff <last gate's commit>..HEAD` for a delta re-run): the agents have `Read`, `Grep` and `Glob` and no Bash, so a prompt that says *run git diff* has them judge whole files at HEAD, where a delta cannot tell new lines from old (on #388 all three reviewers said so). The code reviewer in gate 3 is given the same file, and `gates/criteria.md`, whose *Jest cannot* and *happy path* lines it answers (`correctness-reviewer`; `charters.mjs` refuses its stamp otherwise). **They are four `simplify-reviewer` agents, one per angle**, pinned to Opus in their definition, so the gate keeps its reviewers whatever model builds (the user's word, 6 December 2026).

2. **`/mutation-test` — would the tests notice a bug?** Stryker **scoped to the source this change touched**, with one of four verdicts per survivor. A **real gap** means writing the missing test red-green at the seam [`0001`](../../../docs/adr/0001-a-unit-owes-its-own-test-when-it-owns-something.md) assigns — for code that owns nothing, another case in the screen test, not a new standalone one. An untouched scope reports SKIP.

   It runs here for two reasons: after gate 1, because `/simplify` edits the tree and mutating pre-simplify code wastes time on survivors that have moved; before gate 3, because this gate *writes tests* the reviewer should read.

3. **`/code-review medium` — hunt correctness bugs.** Review the now-simplified diff, **by the `correctness-reviewer` agent**, pinned to Opus in its definition (the `/code-review` skill picks its own model; the user's word, 6 December 2026). **Medium, not high**: at medium it focuses on correctness and drops the reuse and simplification angles gate 1 just applied. **A finding answered *by decision* cites the user's recorded word** (an ADR, DESIGN.md, `CONTEXT.md`, a prototype's verdict), never the issue's own words alone: where an issue's sentence makes an exception to a grill row on the epic, it goes to the user, and a consequence it brings (on #324 *Already in your foods* made what was typed unreachable, #371) goes with it. Triage every finding — fix the genuine ones, and for each you do not fix, say why. No unexplained findings. **A finding that is a cleanup (a condition read twice, a name that says the wrong thing) is made, in a refactor window, never answered and left** (memory refactors-always-matter; on #197 two were left). **A finding answered by what the app is said to do, and not reproduced, is first staged in Jest where a fake can stage it** (`holdWrites`, `unwritable`, the `ScriptedClock`; on #128 a save that landed after its form was left took a break-it run, a fix and a second round of every gate, where a screen test with `holdWrites` was red at once). **Only what needs the device goes into the break-it brief as a charter** (on #111, *a link over an open form throws it away* was answered *a form asks first*, undriven; the tester found the blank page, #117). **Before a finding is fixed, name the Intended User who meets it** (`CONTEXT.md`), with an age, height and weight. **If nobody does, and nothing crashes, corrupts a stored figure or leaves a screen with no way on, it is filed `priority: low`, not fixed, and re-runs nothing** (the user's word, 29 November 2026: *this is an edge that would never happen … file the issues when they have low priority instead of wasting time now*; memory only-what-breaks). One that an Intended User meets and that is reproduced, by a test or on the device, is genuine: keep its failing test or measurement, reproduce it once more, and fix it. **A finding that asks for a test is checked against [`0001`](../../../docs/adr/0001-a-unit-owes-its-own-test-when-it-owns-something.md) before it is written**: a unit that owns nothing gets none, and the finding is answered with that reason. **On a repeat run**, after a fix, the reviewer is given the triaged list from `gates/code-review.md` and asked for new findings, or an old one with new evidence (the user's word, 26 November 2026, on #85's post-mortem).

4. **`/check-adrs` — honour the recorded decisions.** Judge the final diff against `docs/adr/` and the language in `CONTEXT.md`. A FAIL is either a code fix or a same-PR doc fix — the user's call, surfaced rather than decided quietly.

5. **`/verify` — does it actually work?** Last, so what was verified is what ships: every gate before it can edit the tree. On the Android emulator, in three parts: the acceptance criteria, then the same inputs in the running reference app's backend and screens, then `/break-it` beyond them ([`0004`](../../../docs/adr/0004-an-issue-is-verified-on-the-emulator-and-an-epic-on-the-iphone.md)). The user is not part of it. What the emulator cannot show goes on the issue's *Needs a phone* list. A change no screen can show may `SKIP` with a named reason. Flows, steps and scripts that drive the emulator are not that change: break-it charters their inputs, the data, the clock and the device's state (on #94 it found three flaws in flows that changed nothing under `src/` or `app/`). A FAIL stops the sign-off; its fix goes back through the gates it touches first.

6. **`/post-mortem` — what should the next session not have to learn again?** After the gates, a fresh agent mines the transcripts and each lesson goes into the one file it would have been read from, on a branch of its own. It judges the process and never this change, so it does not hold the merge. "Nothing worth recording" is a result.

## What this repo's gates bite on

- **What is Not stated shown as a figure.** A food with no protein figure is not 0 g; how each case is shown is `DESIGN.md`'s *Figures* (an empty day is 0 kcal, which is known). `/verify` and the screen test's sibling case.
- **A dash standing in for an unknown.** A dash reads as zero. FAIL, not a nitpick.
- **A write that lands after its form is left.** A screen that reads again only when it is come back to shows the old rows. `/code-review`; a screen test with the fake's `holdWrites`.
- **A known zero hidden as if unknown.** The other direction of the same trap: 0 g of protein is a fact. Stryker has no truthiness mutator, so the explicit zero case is caught by discipline.
- **A day decided in UTC**, or by adding 24 hours across a summer-time change; or the other way, a chosen date held as a `Date` at the phone's midnight (rn-dev's *Gotchas*). `/code-review` and `/mutation-test`; a test puts the phone outside UTC.
- **Rounding in more than one place.** A total of rounded figures and a rounded total disagree, and both look right. `/code-review`.
- **Domain logic that crept into a screen.** `/check-adrs`. The ESLint rule catches the import but not a total derived inline from props.
- **A colour that is right in one appearance.** `/verify` walks both.

## After the gates

Only once the five gates are green, or every non-green item is fixed or explicitly justified:

1. `node .claude/skills/break-it/scripts/charters.mjs gates <issue>` passes, on its own and before anything is written about the gates. Re-run the suite if any gate changed code: `npm run lint && npm run typecheck && npm test`.
2. **Commit on a feature branch, never straight to `main`.** Group commits by concern.
3. **Push the branch and open a PR.** Its body names only the gates `charters.mjs gates` printed as `ok`, and carries the *Needs a phone* list.
4. **Merge when CI is green**, without asking. Right after `gh pr create`, `gh pr checks --watch` exits non-zero with *no checks reported*: poll `gh pr checks <pr>` until it lists a check, then watch, and call it red only when its output names a failed check. When it was the epic's last issue, `/verify` the epic.

## Reporting

```
## Feature sign-off — <feature/issue>

1. /simplify      ✅ 1 cleanup (consolidated the portion formatter)
2. /mutation-test ⚠️ 38/44 killed. 6 survivors → 1 real gap (test written), 4 equivalent, 1 out-of-scope (/verify)
3. /code-review   ⚠️ 2 findings → both fixed; 1 by-design
4. /check-adrs    ✅ no conflicts
5. /verify        ⚠️ 5/5 ACs; parity 120 compared, 2 agreed differences; 4 charters, 1 fail (double tap logged twice) → fixed, re-verified ✅
6. /post-mortem  ✅ 2 lessons: one into drive-emulator, one a lint rule (PR #n)

Needs a phone: the decimal keyboard on iOS; VoiceOver on the grams field

Suite green. Committed and pushed to <branch>.
```

## Notes

- **Order is load-bearing**: each gate reads what the one before it changed, and verify is last so what was verified ships. `charters.mjs gates` holds it.
- **`/simplify` and `/code-review medium` are complementary.** Simplify owns cleanup and *applies* it; code-review owns the correctness hunt and *reports* it. They only overlap if you run code-review high.
- **Don't rubber-stamp.** A gate that found nothing is a result worth stating; a gate skipped is a gap. Name any skip and why.
- **Fix-or-justify is the bar.** An unaddressed finding means the sign-off is not done.

## Related

- `verify` · `mutation-test` — the two gates with repo-specific skills
- `debug` — the Metro `/verify` runs on
- `rn-dev`, its *Test strategy* — what should have happened during the build
- [`0001`](../../../docs/adr/0001-a-unit-owes-its-own-test-when-it-owns-something.md) — the ground gate 2's verdicts stand on
