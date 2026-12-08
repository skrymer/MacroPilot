---
name: post-mortem
description: Turns what a finished piece of work cost into changes to the process. A fresh read-only agent mines the session's transcripts for lessons, each with evidence and one home, and the lessons are applied to the skills, hooks, scripts, ADRs or memory. Use as the step after verify in feature-sign-off, when an epic has been tested by the user, or when the user says "post mortem", "retro", or "what did we learn".
---

# Post-mortem

Every run pays for lessons. Left in the conversation they die with it. This routes each into the file the next session will read it from.

## Workflow

1. **Digest the session:**

   ```bash
   node .claude/skills/post-mortem/scripts/digest.mjs [<session-id>] > <scratchpad>/digest.txt
   ```

   The newest session of this checkout, unless one is named: user turns, errors and hook refusals, each with its transcript and line, and the same for every agent it spawned.

2. **Spawn the miner** (`subagent_type: post-mortem-miner`), every slot filled:

   ```
   Repo: <absolute path>
   The change: <absolute path to the saved diff>   (git diff <base>..<head> > <scratchpad>/change.diff)
   The issue: <absolute path to the saved issue>   (gh issue view <n> --comments > <scratchpad>/issue.txt)
   Digest: <absolute path to digest.txt>
   Gate reports: <each gate's report, as it was reported>
   Memory index: <absolute path to MEMORY.md>
   Ledger: <absolute path to this skill's LEDGER.md>, so a lesson already there is named as broken again, not new
   Also: every place TDD was not kept, and what would make it hold (*TDD, every time*, below)
   Also: where the run spent tokens it need not have, and how to spend fewer without lowering any gate's quality (*Tokens*, below)
   ```

   Never mine it in this conversation, and add no view of what went wrong. The miner has no Bash (its definition gives it Read, Grep and Glob), so the diff and the issue go to it as files: any command it ran in this checkout, read-only or not, let the Bash guard roll back the main session's edits as if that command wrote them (on #221 a read-only python; on #282 a `git grep`, which took a test edit).

3. **Apply what it proposes, or say why not.** On its own branch and pull request (`post-mortem-<n>`), never the feature's: a changed file voids the results verify just recorded. Use `write-a-skill` for a skill. A new test, rule or script is test-first.

4. **Prove a mechanical lesson**: the test, rule or script has to fail on the thing that went wrong. A lesson applied but not shown to bite is prose.

5. **Write each lesson in [LEDGER.md](LEDGER.md)**, in the post-mortem's own pull request: one row a lesson, applied or not, with why (the evidence, and what it cost), how it was applied (a test, a rule, a hook, a sentence, memory, or *not applied* and the reason), and where (the file and the PR). A lesson that is already a row and came up again gets a new row saying so, and goes to a test, script or hook now, as *On an epic* asks of a lesson seen more than once. The ledger is the user's ask (2 December 2026): what each post-mortem learnt, why, and what was done about it, in one place.

6. **Report**: one line a lesson, with its evidence, its home, and applied or not.

## TDD, every time

Every post-mortem looks for ways to keep TDD better, whether or not anything went wrong (the user's word, 28 November 2026). The miner is asked, and the report answers, where the run bent it and what would stop that next time:

- **Production code before its red**, or a red that was a query finding nothing rather than an assertion failing.
- **A test written after the code it covers**, passing at once, with no red shown against a copy that lacks the guarantee (rn-dev, *Transactions*).
- **A committed test changed or removed**, and how (`test-guard.sh` refuses it; a refusal is evidence too).
- **A probity refusal**: was the refused code right, and was the way round it a red, a measurement, or a worse version of the code?
- **A when with two actions**, a missing given/when/then, an absence-versus-zero guard with no zero case.

The preferred fix is mechanical: a hook, a lint rule, a check in a script, a refusal. A sentence in a skill is the fallback, when no check can be written. "TDD held throughout" is a result, said with the evidence that shows it.

## Tokens

Every post-mortem also looks for how the next run can use fewer tokens without lowering the quality of any gate (the user's word, 9 December 2026): a gate re-run that a check made earlier would have spared, a file read whole where a part would do, output read that a script could have summed up, a refusal resent, a reviewer given more than its angle needs. Each saving is weighed against what it could let through; one that skips a gate, or narrows what a gate sees, is a loosening and goes to the user (*What it may change*).

## What it may change

| Change | May be merged |
| --- | --- |
| A trap, a correction or a sharper rule in a skill, agent or script; a new test or lint rule; memory | When CI is green |
| **Anything that loosens**: a gate dropped or weakened, a threshold, an exemption, a hook, a permission | Only with the user's word |
| CLAUDE.md's workflow, an ADR's decision, what the user is asked to do | Only with the user's word |

A lesson the user gave is already decided: write it down.

## On an epic

Run it once the user has tested. Its evidence is the epic's post-mortem pull requests and the user's findings. Two questions: **which lesson came up more than once** (it goes to a test, script or hook now), and **which gate let through what the user found**. Then every ledger row of the epic still at *none yet* is put to the user, one question at a time, before the epic's post-mortem merges; a row that came up again passes `gate-pipe-guard.sh` only when the branch changes what it names or the row carries the user's answer (*who said …*), since epic 5's three open rows sat unasked to its end.
