# PROTOTYPE — Add food's barcode lookup (throwaway)

**Question:** where the barcode part stands on Add food, and how each state of a lookup reads at size: the filled notice, the stated kcal, a product nobody knows, a lookup nobody answered, a barcode already on a Food, the camera refused. Not in question: that a lookup never overwrites a typed field, and that untouched figures do not count for *Discard this food?* (both settled while grilling, below). The scanner itself is a page of our own around `CameraView` (ADR 0017, which superseded the system's scanner of ADR 0016), and gets its own prototype; Scan here only pretends: it runs a lookup. **A barcode is only ever scanned, never typed** (the user's word, 5 December 2026: *the user would never enter it*), so there is no Barcode field and no *Look up*, departing from the reference.

**Run:** design page › **Barcode lookup prototype**, or `macropilot://prototype/barcode-lookup?variant=A` (`A` | `B`).

**Variants:**
- **A — barcode last.** The reference's order: the fields, the stated kcal, then *Or fill these in by scanning the product's barcode.* with *Scan barcode*, just above *Save food*.
- **B — barcode first.** *Scan barcode* at the top of the card, before *Name*, since scanning fills everything under it.

**The floating bar:**
- the variant;
- the state: *Blank*, *Looking*, *Filled*, *Name typed, then filled* (the typed name is kept, the rest filled), *Fibre taken out* (the reference's note when carbohydrate counted fibre in), *Nobody knows it*, *No answer*, *Already a food*, *Camera refused*, *No scanner* (Android's scanner could not start);
- *Miss: silent | said*. The reference says nothing on a product nobody knows: the empty form is the answer. *Said* is a departure, shown for comparison;
- a line saying whether leaving would ask *Discard this food?*.

**Settled while grilling (4 December 2026, epic #9):**
- The phone asks Open Food Facts directly, the Foods first, nothing cached (ADR 0015).
- A lookup becomes the form's new defaults and the user's edits are kept: a field the user typed is never overwritten, and an untouched one mirrors the newest lookup, blanks included, as the reference's seed mirror does.
- *Discard this food?* reads only what the user typed: a lookup's untouched figures do not count.
- The notice and the stated kcal as a cross-check are the reference's, in Trim's look; calories are always worked out from the macros (CONTEXT.md, **Calories**).

**Departures shown for the user's word:**
- *Already in your foods* with *Back to foods*, where the reference says *Already in your catalog* and *Done* (DESIGN.md: a button names what it does, never *Done*).
- After a scan, the button reads *Scan again* and the barcode stands under it in `ink-mid`.
- *Camera access is off* with *Open Settings*, where the reference's has no way to Settings (platform-conventions: a refusal is a state with a route to Settings).
- The notes are quiet, on `surface-lift` with a sign in `ink-mid`, not the reference's warning colour: a lookup with no answer is not a fault of the user's.

**Verdict (5 December 2026, in parts):**
- **B, Scan at the top of the card**, before *Name*: *scan should be at the top as it's the preferred way to fill food data* (the user's word).
- **Miss: said.** A product Open Food Facts does not know says so: *Open Food Facts doesn't know this product. Fill in the details from its label. The barcode is kept with the food.* With only a scan, the reference's silence would read as a failed scan (the user's word).
- **Already in your foods**, the food's name and its kcal and protein per 100 g, with *Back to foods*: the reference's flow in Trim's words, nothing added, no *Log it* (the user's word).
- **The quiet notes and their words**: *I'm fine with the prototype wording* (the user, 5 December 2026, with B chosen). The verdict is complete.
- **Retired by ADR 0017:** *No scanner* (Android's system scanner could not start) has no counterpart with `CameraView`, whose barcode model is in the app. *Camera access is off* with *Open Settings* now applies on both platforms, since both ask for the camera.

**Teardown:** delete `app/prototype/barcode-lookup.tsx` and this section; the *Barcode lookup prototype* link in `app/design.tsx`. When `app/prototype/` is left empty, delete it, the `Link` import, and run `exempt.sh off`. It was left on in `probity.config.ts` and `stryker.config.mjs` after epic 4's last prototype was retired.

# PROTOTYPE — the scanner page (throwaway)

**Question:** how the full-screen scanner page around `CameraView` (ADR 0017) looks and reads: the frame, the hint, the way out, the torch, and a read. Not in question: that it is our own page, that it opens on *Scan barcode*'s first tap after the camera is granted, that it takes the first EAN-13, EAN-8, UPC-A or UPC-E it reads and closes back to Add food (ADR 0017, PRD #317).

**Run:** design page › **Scanner page prototype**, or `macropilot://prototype/scanner-page?variant=A` (`A` | `B`). The camera is faked: the iPhone's development build of 4 December has no `expo-camera`, so the feed is a drawing of a packet on a counter. The real camera comes with the epic's new build.

**Variants:**
- **A — corners, pulsing.** Material's barcode-scanning pattern: four corners in the shape of an EAN-13, pulsing while it looks (still under Reduce Motion), over the clear feed.
- **B — cut-out, dimmed.** The food trackers' pattern: the feed dimmed around a clear, whole-outlined frame, so the eye goes to the frame.

**Both:** the page fills the screen, presented full-screen and dark whatever the appearance (the dark tokens, scoped with NativeWind's `vars`), the status bar light. The top bar has *Close* at the leading edge, *Scan barcode* between, and the torch at the trailing edge, a switch filled in `accent` when on (HIG *Modality*: an obvious way out; Material: exit and flash in the top bar, nothing else on the feed but translucent). The hint under the frame, *Point the camera at the barcode*, is Material's wording, no action verb. **A read** stops the pulse, turns the frame `accent` with a tick, says *Barcode found*, plays the success haptic, and is announced to a screen reader; in the app it then closes back to Add food. The camera is one element to a screen reader, *Camera. Point it at the barcode*.

**The floating bar:** the variant; the state: *Aiming*, *Read* (with the haptic), *Camera starting* (the dark page before the feed); whether Reduce Motion is on; and *Hide the bar*, to see the page as it would stand.

**Questions for the user's eye:** A or B; whether the haptic on a read is right (DESIGN.md allows haptics only for a deliberate act, and a read is the result of one); whether the title *Scan barcode* belongs in the bar or the hint alone says enough.

**Verdict (5 December 2026):**
- **B, the cut-out**: the feed dimmed around a clear, outlined frame (the user's word).
- **The success haptic on a read**, kept (the user's word). DESIGN.md gets, with the page: *a barcode read confirms with the success haptic; nothing else on the page does*.
- **The title *Scan barcode* in the top bar**, kept, between Close and the torch (the user's word). The verdict is complete.

**Teardown:** delete `app/prototype/scanner-page.tsx` and this section; the *Scanner page prototype* link in `app/design.tsx`. When `app/prototype/` is left empty, as above.
