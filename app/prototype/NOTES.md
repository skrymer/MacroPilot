# PROTOTYPE — Common foods in Log (throwaway)

**Question:** where Common foods show in Log, and what they are called there. The options are: below the user's own Foods while typing, mixed into one list, or on a page of their own. The names are either the AFCD's own or shortened. A second question is what a new user with no Foods sees. Not in question: what a Common food is, and where its figures come from (below).

**Run:** design page › **Common foods prototype**, or `macropilot://prototype/common-foods?variant=A` (`A` | `B` | `C`).

**Variants:**
- **A — below yours.** Typing in the filter lists the matching Foods, then a *Common foods* card under them. With nothing typed, only the user's own Foods show.
- **B — one list.** Matching Foods and Common foods share one card in name order, and a Common food's row says *Common food* under it.
- **C — own page.** A *Browse common foods* button under the filter opens the catalog on its own page, with its own filter. Log's list stays the user's own Foods.

**The floating bar:**
- *Variant*: A, B or C.
- *Names*: **Short** (*Broccoli*, *Chicken breast*) or **As the AFCD has them** (*Broccoli, fresh, raw*).
- *Your Foods*: **Six**, as a few weeks of logging leaves them, or **None yet**, as on the first day.
- *Type*: puts nothing, *broc*, *chicken* or *quinoa* (no match) in the filter. The filter can also be typed in.

Pick a Common food and the grams form opens as a stand-in. *Log* makes it a Food: it then lists under your own Foods, and leaves the catalog.

**Settled while grilling (16 December 2026):**
- Common food (`CONTEXT.md`): a read-only catalog that ships with the app, and picking one makes it a Food.
- The figures are the AFCD's (ADR 0019), with no food that carries a brand's barcode.
- The Food is made when its Entry is saved, and cancelling makes none.
- A Common food that is already a Food (not Retired) is listed only as that Food.

**Verdict (16 December 2026):** **A, with short names.** Common foods are a card below the user's matching Foods, shown only while a filter is typed. They are named short (*Broccoli*), not as the AFCD has them. This is recorded in DESIGN.md (*Lists and rows*, *Navigation*) and CONTEXT.md (**Common food**). The filter now stands on an empty catalog too.

**Teardown:** `app/prototype/common-foods.tsx`, this file and `app/prototype/` with `exempt.sh off`, and the *Common foods prototype* link in `app/design.tsx`. The Add food prototype below imports its catalog and bar from this file, so the two go together.

# PROTOTYPE — Add food filled from a Common food (throwaway)

**Question:** how Add food offers a Common food to fill the form from: as suggestions under *Name*, or behind a button of its own. Also, what the note says once the form is filled. Not in question: that picking one fills the form for review, the way a scan does, and that saving makes the Food.

**Run:** design page › **Add food from a common food prototype**, or `macropilot://prototype/add-food-common?variant=A` (`A` | `B`).

**Variants:**
- **A — under Name.** Typing two letters or more in *Name* lists up to five matching Common foods under the field, and pressing one fills the form.
- **B — its own button.** *Fill from a common food*, under *Scan barcode*, opens the catalog on a page with its own filter, and picking one fills the form.

**The floating bar:**
- *Note*: **Filled from a common food** or **Filled from the AFCD**, the note's title once filled.
- *Your Foods*: **No broccoli**, or **Broccoli already yours**, which leaves Broccoli out of the catalog.

Tags and *Save food* are stand-ins.

**Settled while grilling (16 December 2026):** Common food (`CONTEXT.md`), and Log's verdict A above. Add food fills for review, as *Filled from Open Food Facts* does (DESIGN.md, *Forms*).

**Verdict (16 December 2026):** **B, its own button.** *Fill from a common food*, under *Scan barcode*, opens the catalog on its own page, chosen because it makes plain that a food can be added from the catalog (the user's word; the agent recommended A). The note's title is *Filled from a common food*, which matches the button and uses the app's own term. The FSANZ credit goes elsewhere, once. This is recorded in DESIGN.md (*Forms*) and CONTEXT.md (**Common food**).

**Teardown:** `app/prototype/add-food-common.tsx`, this section, and the *Add food from a common food prototype* link in `app/design.tsx`.
