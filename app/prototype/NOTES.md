# PROTOTYPE — Add food's barcode lookup (throwaway)

**Question:** where the barcode part stands on Add food, and how each state of a lookup reads at size: the filled notice, the stated kcal, a product nobody knows, a lookup nobody answered, a barcode already on a Food, the camera refused. Not in question: that a lookup never overwrites a typed field, and that untouched figures do not count for *Discard this food?* (both settled while grilling, below). The scanner itself is the system's (spike pending), so Scan here only pretends: it runs a lookup. **A barcode is only ever scanned, never typed** (the user's word, 5 December 2026: *the user would never enter it*), so there is no Barcode field and no *Look up*, departing from the reference.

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
- **The quiet notes and their words**, *No scanner*'s included, agreed in chat; **the user confirms them once they have seen the prototype on the phone** (5 December 2026).

**Teardown:** delete `app/prototype/barcode-lookup.tsx`, this file and `app/prototype/`; the *Barcode lookup prototype* link and the `Link` import in `app/design.tsx`; then `exempt.sh off`. It was left on in `probity.config.ts` and `stryker.config.mjs` after epic 4's last prototype was retired.
