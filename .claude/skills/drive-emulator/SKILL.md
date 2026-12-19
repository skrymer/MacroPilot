---
name: drive-emulator
description: Drives this app on the Android emulator. Boots it and loads this checkout's bundle into the development build, then gives the moves the app's checks need (text size, appearance, time zone, clock, kill, network), photographs screens at fixed sizes, and puts everything back. Use before driving the app with agent-device, for verify and break-it, when a screen has to be looked at on Android, or when the user says "run it on the emulator".
---

# Drive the emulator

**The `agent-device` skill is how to drive; this is what it cannot know about this app.** The tool is a dev dependency, so `npx agent-device` in the repo is always the pinned version, and that skill is copied unchanged from the same version's tag: bump both together. For a command's shape, `npx agent-device help <command>`. The docs online name no version, so the help decides.

Commands below have been run against this app, except those marked *unproven*.

## Start

```bash
export METRO_PORT=8082                                  # when another checkout holds 8081
.claude/skills/drive-emulator/scripts/emulator.sh || exit 1   # boots it headless, prints the serial; a pipe hides its refusal
alias ad="npx agent-device"
ad open com.skrymer.macropilot "macropilot://expo-development-client/?url=http%3A%2F%2Flocalhost%3A$METRO_PORT" --platform android
ad wait text "Today" 30000
```

- Metro first, with the `debug` skill. `emulator.sh` refuses another checkout's, boots nothing beside another checkout's mutation run, and says what else is missing. The machine is shared: look before a Gradle build too.
- **`--metro-port` does not load this app**: it stops at the dev client's launcher. The link above does.
- From a fresh install (`ad settings clear-app-state com.skrymer.macropilot`) the dev menu's introduction is in front: `press 'label="Continue"' --settle`, then `adb shell input keyevent BACK`.
- A screen: `ad open macropilot://<route> --platform android`, with the bundle loaded. **A cold link** is force-stop, then the link, then a tap on the launcher's row for the server, which delivers it. Loading the bundle by its own link drops the waiting one, and then passes any check that expects Today. Run the control too: the same gesture on the development bundle has to show the page.
- **A barcode for the camera** (ADR 0017): `CAMERA_IMAGE=<abs.png> emulator.sh` boots the emulator with its back camera showing that image (with none named, `e2e/images/skyr-5711953068881.png`; a boot also puts the text size at 1.0 and night at no, whatever the disk kept), and `CameraView` decodes it headless; proven on 5 December 2026 with an EAN-13. The image is read at boot, so `emulator.sh` refuses one for an emulator already running without it: `adb emu kill`, then again. **The preview shows only the left half of the frame**: a 640×480 PNG with the barcode centred in its left half, 2 px a module, decodes, and one centred in the whole frame does not. Most flows scan through the development-only scripted scanner instead; one does the real decode.
- **`golden.sh save|restore`** keeps a copy of the AVD outside every checkout (`~/.android/golden`), and puts it back after a wipe. It refuses while the AVD runs. The AVD has a throwaway Google account from ADR 0016's system scanner, which ADR 0017 no longer needs.
- One agent drives one emulator. Finish with `ad close`, without `--shutdown`: `emulator.sh` booted it, not the session. **`ad close`, and so `sizes.sh`'s exit, leaves the app on the dev client's launcher**: load the bundle again by its link before driving. **A session left open owns the device**: a flow run after it is refused at its first launch (*owned by session …*, #421, 3 of 3), so `emulator.sh` closes this checkout's session, and a flow is started after it, never straight after driving by hand.

## Drive it the tool's way

The rules are the `agent-device` skill's. They are here because the first testers had them and broke them.

- **Act with `--settle` and read the diff it prints.** `snapshot` again only when the diff lacks the next target.
- **Wait for a thing, never `sleep`**: `wait text "…"`, `wait absent <selector>`.
- **No pipes**: `| tail` and `| grep` drop the refs and the hints the next step needs. Chain sure steps with `&&`, or `ad batch`. **A scripted walk joins with `&&`, never `;`**, so it stops at its first failed `wait` instead of timing out on every step after it.
- **Raw `adb` only for a move in the table below**, or for a race the tool cannot produce, such as links 60 ms apart.

## Check

- A named expectation: `is exists|absent|visible|text <selector>` exits non-zero when it fails; `wait text`, `get`. **`find` clicks.** Wait for a thing, never for a time.
- **The evidence is the snapshot**: `ad snapshot --force-full > <file>`. Without the flag an unchanged screen prints an acknowledgement, not a tree; `-i` is for finding the next target and drops static text, so it never showed Today's header. A `--scope` that matches nothing is an empty tree, not an absence: for that, `is absent`. `charters.mjs` refuses an empty file.
- **A tab shares its label with its page**: `label="Today"` matches three elements. The selected tab is `'role=group label="Today" selected=true'`.
- A tree that looks stale: one screenshot and one fresh snapshot, never a loop.
- **Look at the pixels where they decide**: colour, appearance, clipping, size, a figure. `ad screenshot <file> --normalize-status-bar`, `--crop-on 'text="0 kcal"'` for one element. The tree has read "0 kcal" while the screen showed "0".
- **A colour is measured with `.claude/skills/drive-emulator/scripts/pixels.mjs bar=60,2320:surface ground=540,1200:ground`**, which refuses while a warning overlay is in front. The points are in pixels, on this AVD. A point given its token (`@dark` for the dark one) prints PASS or FAULT with the colour it had to be, and a fault exits 1; that is the reading probity takes for a fault.
- **A gap or a height is measured with `.claude/skills/drive-emulator/scripts/spacing.mjs ..Today=page 'Today..*today=grid-2' 'Oats=two-line'`**: each against its token, in dp, as `PASS` or `FAULT … required 16dp (page)`. `..B` is a margin from the left edge, `A..B` a gap, a bare `A` a height held as a floor; an element is the first label starting with the text (`*` for ending). It finds the outermost labelled element, so a card's label measures the card, not its contents. `--tokens` prints the table.
- `ad audit` on a screen the change touched: targets under 48dp, controls with no name, covered controls. It reads what is in front, so clear a warning overlay first.
- An `ERROR` in Metro's log since the last probe fails it. So does a red badge at the bottom left.
- The round gear is the dev client's, not the app's.

## Moves

| Move | Run |
| --- | --- |
| Text size | `adb shell settings put system font_scale 2.0`. Android's ladder ends there, and the tool's `text-size` goes to 3.2 |
| Appearance | `ad settings appearance dark`, `light` |
| Kill, and process death | `adb shell am force-stop com.skrymer.macropilot`; `adb shell am kill …` from the background |
| Home and back | `adb shell input keyevent HOME`, `adb shell am start -n com.skrymer.macropilot/.MainActivity` |
| Double press | `ad press <target> --count 2 --interval-ms 60` |
| Network | `ad settings airplane on`, `off`. Metro comes over adb, so it is not cut |
| A slow request (*unproven*) | `adb emu network delay 3000`, `none` after. It held once on #325 and did not slow the app's requests in the next round (ping stayed about 25 ms), so a lookup held open was never seen on the emulator. What must be seen while a request hangs (a spinner, its role, a press meanwhile) needs a development-only hold, built test-first as `seed` is, or goes under *Needs a phone* |
| Time zone | `adb shell settings put global auto_time_zone 0`, `adb shell cmd alarm set-timezone Pacific/Auckland` |
| Clock | `adb root`, `adb shell settings put global auto_time 0`, `adb shell date 112423592026.00` (MMDDhhmmYYYY.ss, local), `adb shell am broadcast -a android.intent.action.TIME_SET`. `adb root` and `adb unroot` each drop the port: run `emulator.sh` again, or the app opens on the launcher |
| A flow's clock | `TZ=<zone> npx agent-device test …`. A flow's `${…}` JavaScript runs in agent-device's daemon, which takes the caller's zone; the phone's clock is not moved. Choose the zone whose local time is just before the moment wanted, `:30` and `:45` zones included, rather than wait for it: #94 waited 23 and 38 minutes for a midnight. Stop this checkout's daemon first if it was started in another zone. POSIX minute offsets (`TZ='X-12:34'`) are *unproven* |
| The real keyboard | `adb shell ime set com.google.android.inputmethod.latin/com.android.inputmethod.latin.LatinIME` after the last `ad press`, `ad fill` or `ad open`, each of which puts the headless one back, and press with `adb shell input tap` from there; then `adb shell dumpsys input_method` says `mCurId=…LatinIME`. `--no-test-ime` left the headless one on, with `mInputShown=true`. Back: `adb shell ime set com.callstack.agentdevice.imehelper/.TestInputMethodService` |
| Animations (*unproven*) | `ad settings animations off` for a walk-through, `on` for a charter about motion |
| Typing | `ad fill 'role=text-field label="Grams"' "180" --settle`. `label=` alone matches the visible label too, and types nothing |
| Permission (*unproven*) | `ad settings permission deny camera --app com.skrymer.macropilot`; a dialog already up is `ad alert` |
| What shows for under a second (a flash on a link, a page passed through) | `adb shell 'screenrecord --bugreport --output-format=raw-frames --size 270x600 /sdcard/f.raw' &`, the action, then `adb shell pkill -2 screenrecord`; each frame carries its time. `--time-limit` does not stop raw frames, and `screenshot` takes about 3 s a frame. Delete the file after (#122's 310 ms was measured so) |
| A flow's red (ADR 0011) | `METRO_PORT=<Metro's> node .claude/skills/drive-emulator/scripts/mutant-proxy.mjs '<source>' '<mutant>' &`, `adb reverse tcp:8083 tcp:8083`, then `npx agent-device test <flow> --maestro --platform android -e METRO_PORT=8083`. The proxy serves Metro's bundle with the one string replaced; its log must say it was replaced once, or the red proves nothing. A mutant that leaves the flow green is a gap in the flow, not in the mutant. **Take `<source>` from the bundle the app loads**, whose URL is the manifest's (`curl -H 'expo-platform: android' -H 'accept: application/expo+json' localhost:$METRO_PORT/`), with `transform.reactCompiler=true`: a bundle fetched without its parameters quotes differently (on #196 single quotes replaced nothing). **A bare class name also keys NativeWind's style registry**, so replacing it in both keeps them matched and changes nothing (on #196 `border-over` still drew lime): take it with its use's context (`? "border-accent-edge"`). Measuring a screen against a control photo taken through the same proxy with a no-op mutant gives a whole-screen diff for a corner or a gap |
| A release bundle | Proxy Metro's manifest with `dev=true` rewritten to `dev=false&minify=true`, and load the proxy's port. Still the dev client's red box |

## Test data

**Data a check needs but does not test goes in by the seed link**, never by SQL and never by a minute of form-filling: `ad open "macropilot://seed?foods=12" --platform android`, or in a flow `- openLink: 'macropilot://seed?foods=12'` after `steps/start.yaml`, then wait for Today (`Nothing logged yet` on a fresh install). It keeps that many sample foods through the app's own store (`app/seed.tsx`), named in order, *Sample 01* to *Sample 12*, each 10 g protein, 20 g carbohydrate and 5 g fat per 100 g, then shows Today. Twelve is more than Log's list shows at the default size, so its foot is below the screen. A release build sends the link to Today and keeps nothing (`TODAY_IN_RELEASE`, tested in `app/_layout.test.tsx`).

- **What a check tests goes in through the screens**: adding a food is `first-food`'s and the form flows', and stays so. A link seeds only what the check stands on.
- **It adds, never replaces**: seeded twice is twice the foods. Start from `steps/start.yaml` (a cleared app) or `ad settings clear-app-state` for a known list.
- **What it does not seed yet** (entries, a weight, the details) is added to `app/seed.tsx`, test-first, as another parameter (`?entries=3`), never by a second route, **in the build**, as soon as the issue's criteria name a state the seed cannot make: added at verify, after the code gates, it re-ran every one of them (#240's `heldForWeighIn`: a second code review and two more Stryker runs). **So does the data of a flow that drives a screen the change makes act on its own** (a lookup, a timer): such a flow is read in the build, and what it types into that screen moves onto the seed link then. On #325 a scan began asking Open Food Facts, which filled Add food while `already-in-your-foods.yaml` typed; found at verify, it cost a seed parameter, a Stryker run, every gate re-read and a second flow suite. `tests/flowLookup.test.ts` refuses typing after a scan. **A flow that asserts words, or an outcome, the change removes or reverses is rewritten in the build as well**: the slice that deletes or rewords a user-facing string, or turns a refusal into a success, greps `e2e/` for each string the diff deletes, and changes the flow then (on #388 `delete-entry-by-swipe.yaml` still waited for *Could not delete food. Oats has logged Entries*, and the first full flow suite at verify failed on it: a second run and a test-only delta that voided the gates' stamps). No check reads the strings, since *Could not delete food* is still in `foods.tsx` for a failed write and a prefix match would have passed; but `charters.mjs gate <issue> simplify` refuses the stamp while a committed flow that drives a screen the change touches, by its link or its tab, has no passing run over its content (`charters.mjs flows <issue> --junit <report>`), so such a flow is run in the build (on #492 `your-weight.yaml` asserted the readout the change extended, and failed first in verify's suite). A screen reached only by a press inside another is not mapped: its flows are still found by the grep. **So is a flow whose assertions a change pushes below the fold**: the slice that adds a card or a row above a screen's content greps `e2e/` for that screen's flows, and scrolls each to its first asserted line then, never onto the line it asserts next (`tests/flowTyping.test.ts` refuses an `assertVisible` of the element its `scrollUntilVisible` just waited for, which checks nothing). On #486 and #487 Your weight and What you're eating pushed `goal-progress.yaml`, `progress-ledger.yaml` and `catch-up.yaml` down, each found only by the full suite after a merge, and each scroll written onto the asserted line cost a simplify round. **Its test opens the link with Today already mounted**, as the device does: a Today rendered only after the seed caught up from the finished data, while on the emulator the open Today caught up as Setup completed and held for a thin log (#240). Where the fake cannot re-render an open Today, the order is measured on the emulator before the parameter is called done.
- Used by `e2e/log-from-the-foot.yaml`, whose red was the scroll after a log taken out through the proxy (#199).

## Sizes

```bash
.claude/skills/drive-emulator/scripts/sizes.sh <out-dir> / design
```

Photographs each route, top to bottom, at the two sizes ADR 0007 fixes. **It sets the appearance itself**, light unless `APPEARANCE=dark` is given, so `ad settings appearance dark` beforehand is undone and the photos come out light. While a screen or the script is being worked on, name one. An issue owes `SIZES=default`, and an epic both. **The sizes hold a form's scale, and not its content**: one that takes a name or shows a fault is photographed with a name of 64 characters, each fault showing and the real keyboard up, and *holds* is said of what was photographed alone. **Look at every photo**: a unit lost, a word broken, text clipped or touching, a control out of reach. **A long page outruns the script's 20 photos** (the design page, or the 249-row Common foods catalog, which on #560 took 40 photos and 513 s, of which 5 were looked at; the script's failure now names the form): for one of its sections, name it by its heading, `sizes.sh <out> 'design@An empty list'`, which scrolls until the heading shows and photographs it there and one scroll on (on #558 `sizes.sh … design` took 601 s and stopped short of the empty states; on #559 hand scrolls after a run photographed the dev client's launcher).

## Traps

- **`ad close` sends the app to the launcher**: measure and photograph before it.
- **A flow's `inputText` waits for nothing**: it types into whatever has focus, while a selector (`tapOn`, `assertVisible`) polls until its target is there. Typed as a page opens, the text is lost: on #285 `frequent-foods.yaml` dropped it once in a suite of 25, with *Android test IME helper dispatch was not acknowledged as committed*, and passed three times alone. So a flow **taps the field it types into**, right before (`tapOn: 'Weight \(g\)'`, then `inputText`), which waits for the field and focuses it; never an `extendedWaitUntil` on the field, which waits for it to show but not for focus. `tests/flowTyping.test.ts` refuses an `inputText` that does not follow a tap on a field (a tap on a *Log …* row opens a page, and is not one); its one exemption is `log-weight.yaml`, whose untapped typing is the check that the field took focus by itself.
- **`Android test IME helper dispatch was not acknowledged as committed`** on an `inputText` that follows its tap: the tool's own transient (its hint says *retry the command*, and its error says the text *may have reached the device*; #88, #285, #327), seen once in a suite of 25 flows and never alone (10 of 10 clean, 0 of 30 in a stress loop). `ad type` and a flow's `inputText` append, `ad fill` replaces, so a blind repeat can type twice: every flow but `log-weight.yaml` (it types into the focus the form took, which is its check) types inside `retry: {maxRetries: 2, commands: [tapOn the field, eraseText, inputText]}`, and `tests/flowTyping.test.ts` refuses other typing outside one. By hand, run `ad snapshot` to see what landed before typing again.
- **A flow's tap with the keyboard up passes on code that drops it**: agent-device's own input method is not a keyboard React Native counts as up, so a scroll view without `keyboardShouldPersistTaps` lets the tap through in a flow and swallows it on a phone (#284). Measure it with the real keyboard (*Moves*), never with a flow.
- **A flow's `assertVisible` fails on a line the screen plainly shows**, such as *2503 kcal*: a figure is joined to its unit by a no-break space (`figures.ts`), which a pattern's plain space does not match. Write `[0-9]+.kcal`, or ` `, as `e2e/over-line.yaml` does (on #220, one flow run and four gate notes).
- **A red box after an edit, `Tried to register two views with the same name KeyboardBackgroundView`**: Fast Refresh evaluated the keyboard controller again (seen on #199's post-mortem, after `app/design.tsx` changed). Not the app's: force-stop and load the bundle by its link; a fresh load is clean.
- **A press on any control at the top right opens the dev menu** (Today's +, Foods' *Manage tags*): the dev client's round *Tools* button floats there, over it. `e2e/steps/start.yaml` and `sizes.sh` turn it off; by hand, open the dev menu and press *Tools button*. A cleared app shows it again. A release build has none.
- **The keyboard's top** is the `touchable region` of `adb shell dumpsys window InputMethod`, already in screen pixels: compare a button's bounds from `ad snapshot --json` with it, under the real keyboard (*Moves*).
- **The manifest comes from the installed build**, not from Metro. A change to `app.json` or a plugin needs a prebuild, a Gradle build and a reinstall, and so does going back.
- **A development load shows an `ImageBackground` warning toast over the tab bar.** It has stayed over 12 s, and catches a press on a tab, which opens the LogBox. Open pages by link instead (`ad open macropilot://developer --platform android`). If the LogBox opens: `ad press 'role=group label="Dismiss"' --settle`; `label="Dismiss"` alone is ambiguous.
- **Selectors match exactly.** There is no `text*=`, which is refused as invalid. In a flow, a row's text inside a button is matched only by a pattern of the button's joined label (`'.*Held · log and scale disagree.*'`), and agent-device's Maestro runner does not support `centerElement` on `scrollUntilVisible` (on #221).
- **A text-size change recreates the activity** and, in a development build, leaves two errors and a badge whose white bar hides the tab bar. `ad react-native dismiss-overlay` does not see it. Force-stop, and load the bundle again.
- `scroll` reports `movement: unobserved` here, so it cannot tell the end of a page.
- `adb shell uiautomator dump` fails while a session is open; `ad snapshot --raw --json` has the same data.
- **Never `pkill -f`**: it matches the shell running it, and other sessions. Kill by pid.

## Put it back

```bash
adb shell settings put system font_scale 1.0; adb shell wm density reset
ad settings appearance light; ad settings airplane off; ad close
adb shell settings put global auto_time 1; adb shell settings put global auto_time_zone 1
adb shell cmd alarm set-timezone Australia/Brisbane
adb shell input keyevent KEYCODE_WAKEUP; adb shell wm dismiss-keyguard
```
