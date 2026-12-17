---
name: verify
description: The runtime gate, on the Android emulator. Gives every acceptance criterion of an issue evidence from the running app, then has a break-it tester explore beyond them, and emits a verdict with its evidence. For an epic, walks it whole, runs the break-it tester over all of it and writes the user's iPhone script. Use when a change is functionally complete and needs runtime evidence, when the user says "verify this", "walk it through" or "does it actually work", as the last gate of feature-sign-off, or when an epic's last issue has merged.
---

# Verify

Runtime evidence that a change works. Tests already ran. Who verifies what is [`0004`](../../../docs/adr/0004-an-issue-is-verified-on-the-emulator-and-an-epic-on-the-iphone.md): an issue is the agent's, on the emulator, and **never asks the user for anything**. It runs last, after the four code gates, so what was verified is what ships.

## Before the first probe

1. Start Metro with the `debug` skill, then run `.claude/skills/debug/scripts/new-classes.sh`: a status of 1 names classes no file used before, which draw nothing until Metro restarts with `--clear` (on #222 a bar measured 0 dp through three edits, and a false fix was committed).
2. Boot and drive the emulator with the `drive-emulator` skill.
3. **Confirm the device fetched the bundle**: Metro's log shows a fresh `Android Bundled` line after the latest edit. Without it every probe tests old code.
4. A schema change needs `clear-app-state`, or the old database stays.

## Part 0: the flows

Run the whole suite before anything else ([`0011`](../../../docs/adr/0011-happy-paths-and-what-jest-cannot-drive-are-maestro-flows.md)), unpiped, and save its report as evidence. Start it with `run_in_background` and read `flows.xml` when it ends: 16 flows took 12 minutes on #202, past a foreground command's 10. **On a Metro this session started** (step 1), never one another session left running: on #240 such a Metro stopped with its session, and the rerun died at once. **Nothing under `app/` or `src/` is edited while it runs**: Metro serves the edit to the flow in progress, and on #240 `catch-up.yaml` failed on a half-written `seed.tsx`, costing a third run of the suite.

```bash
# emulator.sh wakes the screen and sets Metro's reverse. Asleep, the first flow fails at its link;
# without the reverse, the start step waits on the dev menu's Continue and Metro fetches no bundle.
CAMERA_IMAGE=$PWD/e2e/images/skyr-5711953068881.png METRO_PORT=8082 .claude/skills/drive-emulator/scripts/emulator.sh
# The host must not sleep under the suite: on #557 the laptop suspended 15 s into first-food.yaml,
# whose snapshot then waited 44 minutes and failed.
METRO_PORT=8082 systemd-inhibit --what=sleep:idle --why="flow suite" npx agent-device test 'e2e/*.yaml' --maestro --platform android -e METRO_PORT=8082 --report-junit <scratchpad>/gates/flows.xml
```

**Every flow passes, or the verify is a FAIL**, whatever else passes. No `--retries`: a flake is a wait that should be on a thing, and is fixed. **The one exception is typing** (the user's word, 6 December 2026, after #113's third sighting): agent-device's test keyboard sometimes gets no acknowledgement for a dispatch, which no wait on a thing prevents, so every `inputText` but one stands in a `retry` with its field's tap before and an `eraseText` between (a dispatch with no acknowledgement may have landed, and the erase makes the field end the same); `tests/flowTyping.test.ts` holds it. The one without is `log-weight.yaml`'s, which types into the focus the form took as it opened and is the check that it did (the test's `TYPES_INTO_FOCUS`). No other step is retried. **A flow that fails and then passes on a re-run is a flake, and the re-run is not a pass for the first**: fix it, whether or not it has to do with the change (the user's word, 6 December 2026: *very important that any flaky tests are fixed, even when not related to the feature being built*). A flake that cannot be reproduced is recorded on its issue with its failing step, its diagnostics and how often it ran clean, then fixed on a branch of its own before the next issue starts; filing it alone is not the end (on #88 one was only written into the report and filed as #113, and on #327 it was its third sighting). A flow that fails because its screen changed on purpose is changed in the same pull request, with the behaviour, and never loosened to pass (no `optional:`, no dropped assertion); deleting one is the user's. **An assertion that fails on text the screen plainly shows is diagnosed, never dropped**: read the node (`ad snapshot --raw --json`: is it exposed, is it under the keyboard) before a cause is claimed, and put its removal to the user, since a dropped assertion loosens the flow (on #390 the note's assertion was dropped as a race that a wait then failed to cure, and the Macro step went with it). **A new happy path, or new behaviour Jest cannot drive (a gesture, what the system draws, how a page is presented, focus and the keyboard, where a page scrolls to, a cold start or a link), has its flow in the build**, run before simplify: if it does not, that is a FAIL. A change that adds a screen or component names it in `gates/criteria.md` as `- Flow: e2e/<flow>.yaml` (one the change adds or edits) or `- Flow: none owed, <why>`, and `charters.mjs gate <issue> simplify` refuses the stamp without it (on #487 the flow was written at verify, and simplify rounds 8 to 10 reviewed that YAML alone). A flow selects by accessibility label, starts from `e2e/steps/start.yaml`, and taps each field before it types into it (`drive-emulator`, *Traps*; `tests/flowTyping.test.ts` holds it). Pixels are not a flow's: they are Part 1's. **On an emulator that sat idle for hours, run `adb shell cmd input keyevent KEYCODE_WAKEUP` first: *Can't find service: input* means its system died, and it is rebooted (`adb emu kill`, then `emulator.sh`, which boots with the Skyr image unless another `CAMERA_IMAGE` is named).** A suite whose log gains no line for five minutes is hung, not slow: on #325 one sat overnight after `log-weight.yaml` on such an emulator.

## Part 1: the acceptance criteria

List the issue's criteria. Give each evidence: the exact expectation checked on the screen, and the snapshot that shows it, saved to a file. Where the pixels decide (colour, appearance, clipping, size, a figure), a screenshot you have looked at ([`0004`](../../../docs/adr/0004-an-issue-is-verified-on-the-emulator-and-an-epic-on-the-iphone.md)). **A criterion with no evidence is a FAIL**, however much else passed. When one criterion names a path (the background, both directions, another tab), every criterion is driven on it. Until `charters.mjs check` passes, report criteria as measured and never the issue as fixed. For a screen the change touched, always:

- **What is Not stated, and the empty states.** A fresh install, an empty day, a food with a missing figure, each shown as `DESIGN.md`'s *Figures* has it. A number or a dash for what is not stated is a FAIL; so is a known zero that is hidden (an empty day is 0 kcal and 0 g).
- **The default size**: run `drive-emulator`'s `sizes.sh` on its route with `SIZES=default` and look at every photo, at a size it can be read at. A state behind a control (a list opened up, a fault showing) is photographed top to bottom too. Figures hold, nothing clips, no word breaks, no figure is parted from its unit. An issue goes no further, unless it moved text out of `Text` (to the system's header, say): then double is checked here too. Otherwise double is the epic's, and a narrower screen is nobody's ([`0007`](../../../docs/adr/0007-figures-are-fixed-size-and-text-scales-to-double.md)).
- **Every edge of a list** that scrolls, or that says something in a row: a row cut by the top, one cut by the tab bar, the last with the list at its end, and one in the middle that must not move, at the default size, on each page. A list long enough to scroll comes by the seed link (`drive-emulator`, *Test data*). Again after every change to it: a fix that narrows when something happens drops what the wider rule covered.
- **A state that swaps a page's content, reached from content scrolled down.** A branch that returns a second page in place of a long form (Add food's *Already in your foods*) keeps the form's scroll offset, and a short card opens above it: drive it after scrolling the form to its foot, not only from the top (on epic 5 every issue's verify drove it from the top, and the epic's break-it found the page blank, #370).
- **The longest of a fixed set of words.** A row that shows one word from a fixed set (a held reason, a basis, a pace) is photographed with the longest of them (on #221 break-it found the ledger row's figure wrapped left under *Held · log and scale disagree*, which verify had photographed only with *short history*).
- **A list with more than it will ever show at once, and its left edge measured.** A list that grows (past Goals, reviews, entries) is driven with more items than its cap, or than fit, never one or two. A row inside a card has its text's left edge measured against the card's own text, from the accessibility tree's bounds, since a 16 dp inset passes a photo: epic 3's iPhone test found *Past goals* 16 dp in and its many goals running together (#269), where #223's verify had photographed it with one past Goal and measured nothing.
- **Both appearances**, the light one at the default size included.
- **Persistence.** Kill and reopen.

A criterion the emulator cannot show names the Jest test that covers it, or goes under *Needs a phone*.

## Part 2: the same as the reference app

This app is a port, so a criterion can pass and still be wrong: the issue may misstate the reference app, or leave something out. What was built is compared with the reference app itself, **its Kotlin backend and its screens both, running**. Reading its code says where to look, and only a run is evidence.

The running copy and its tools are in `~/Development/macropilot-reference`, outside this repo: `up.sh` starts it on `http://localhost:8190` with a database of its own, `seed.mjs` empties and fills that, and `show.sh` prints its source at the commit that is running. Say which commit.

1. **Read both sides** before running either: the Kotlin for each rule the change has (`domain`, `service`, `persistence`, `api`), and the Vue for each screen (the page, its components, and the `utils` that word and round). List every rule, message, order, default and state found there.
2. **The backend.** Send the same inputs to its API and to this app's domain code, and compare **unrounded**: figures, totals, order, what is stored, what is refused. Boundaries, a known zero and a figure not stated are among the inputs. Call this app's own functions, never a formula written again in the script. **Prove the comparison can fail**, against a copy with one rule made wrong. The script stays in that folder, and an input that differs stays in the script: named by its row in the epic's list, counted in the report, and failing once it no longer differs.
3. **The screens.** Do the same actions in its pages and on the emulator, from the same foods and entries: what each input is taken as, every word shown, what is focused, what is listed and in what order, what an empty, failed or refused state says. `compare.mjs <route>` sets the two side by side: open the app on the right screen first, and look at the photo.
4. **Give every difference a verdict.** None is left unlisted:
   - **Agreed**: in the PRD's *Further Notes*, an ADR, `CONTEXT.md` or `DESIGN.md`, cited. The look is Trim's and never a difference.
   - **Out of scope**: micronutrients, accounts, or a later epic's, with its issue. A difference whose fix would bring a later epic's rule in is asked of the user first (`feature-sign-off`, before the gates).
   - **Wrong here**: fixed, test-first, before the sign-off goes on.
   - **Undecided**: nothing says which is right. It is the user's, and the reference app's behaviour is what ships until they say. Where that behaviour is itself a fault (a figure taken for another), what is here stays, and the list says so.
5. **Record every one on the epic, before the report says so**: the report cites the comment's id, and never says *recorded* or *listed* of a row not yet written (on #363 the verify report was stamped saying so, and the row was written the turn after). **Record every one on the epic**, in its one comment *Where this differs from the reference app*, edited in place and linked from the epic's body: the user reads it when they test by hand and sign off. Each row says what the reference app does, what this one does, why, who decided and where, and whether it was run or only read. The user's to decide come first. A comment that the epic has not yet is made. An agreed difference is recorded like any other; only the look is left out. A row agreed for one field is not a row for another: each line of the run has one of its own. **A difference not in that list is a FAIL**, and so is one whose words are left out of date by a fix.

Where the Kotlin and its own screen disagree, the Kotlin is the rule. A difference **wrong here**, or a step not run, is a FAIL. When the running copy cannot be started, the verdict is BLOCKED, not a skip. A change with no counterpart there (tooling, a lint rule) says so in a line.

## Part 3: what breaks it

Run `/break-it`. Never explore in this conversation: the tester must not know what passed.

## Verdict

```
## /verify — <issue>

Build: <sha>, Android emulator API <n>
AC1 ✅ <what was seen> (shot-1.png)
AC2 ❌ <what was seen> (shot-2.png)
Parity: <commit>, <n> compared on the backend, <n> actions on the screens; differences: <n> agreed, <n> out of scope, <n> wrong here (fixed), <n> undecided; all <n> in the epic's list (url)
Charters: <as check printed them>
Needs a phone: <what iOS or real hardware could still break, one line each>
Skipped: <probe, and why>

Verdict: FAIL — <the one reason>
```

Say what was observed, not what should happen. Name every skip. A FAIL or BLOCKED stops the sign-off.

## An epic

When a PRD's last issue has merged:

1. Walk the PRD's user stories end to end on the emulator, on `main`, from a fresh install. Cross the issues: what one wrote, read on another's screen.
2. Run Part 2 over the whole epic, on flows that cross its issues: the same day logged in both, compared at its end.
3. Run `sizes.sh` whole, on every route the epic has, and look at every photo: text stops at double, figures hold, nothing clips, no word breaks, no figure is parted from its unit, and every control is in reach. A list's edges are measured again at double, and so is a form with the real keyboard up and a fault showing.
4. Run `/break-it` on the PRD, over the epic's whole diff. Settle its findings before the user is asked for anything.
5. Read the epic's list of differences against what was just run. Every row is still true, and none is left *not compared*.
6. Write the user's script for iOS: **what only an iPhone can show** ([`0004`](../../../docs/adr/0004-an-issue-is-verified-on-the-emulator-and-an-epic-on-the-iphone.md), amended 7 December 2026), never a happy path the flows and the epic walk already passed: iOS's own prompts, presentation and system header, the real camera, torch, haptic and keyboard, then the epic's new screens in dark and at the largest text. **A gesture on a control that also opens something on a press names, in its *Expect*, what must stay closed** (on epic 6 the swipe step said only that Delete and its question showed; a swipe also opened the row's page under the question, #460, which the Android flows cannot show). **Each step names any setting of the phone it depends on** (on epic 5 the haptic needed *System Haptics* on). **Its Step 0 is what `scripts/iphone-handoff.sh <checkout>` prints, and nothing is handed over until it exits 0**: it refuses a checkout behind `origin/main`, asks for an EAS build only when Expo's native fingerprint differs from `ios-build.json`'s (record a new build there once installed), stops while no Metro answers on its own port (8082; 8081 may be another project's), and names the URL to enter (at epic 7's handoff the phone loaded another project's Metro on 8081, from a checkout 489 commits behind). Numbered steps, one action each, the expected screen in the app's own words and figures worked out by the app's own domain code, about ten minutes. No edge case (a real midnight, the clock, a failure, a race): those were verified here. A development build's script first turns off the dev menu's *Tools button*, whose gear covers the bar's top right (epic 4's iPhone test met it over *Manage tags*). A fault read from the user's photo is cropped and read at full size before it is named: a photo reaches the agent scaled down, and on epic 4 a *g* read as missing was there. It names what of the issues' and the tester's *Needs a phone* lists it leaves out, links the list of differences and says which rows wait on the user.
7. Post it on the PRD, then walk it with the user in the conversation one check at a time, waiting for each answer (the user's word, 7 December 2026: *give me the iphone script one check at a time*). Each finding becomes an issue in this epic. The user's pass closes it, and `/post-mortem` runs on the epic.
