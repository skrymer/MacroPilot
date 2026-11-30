# PROTOTYPE — the review ledger once it is long (throwaway)

**Question:** how Progress's *Weekly reviews* card holds half a year of reviews (26) without the page becoming a long scroll. Not in question: what a review shows (the reference's phone card: date, basis, budget with its change, trend, maintenance, protein floor), the Goal card's content above it, or *Run review now* under it.
**Run:** design page › **Progress ledger prototype**, or `macropilot://prototype/progress-ledger?variant=A` (`A` | `B` | `C` | `D`).
**Variants:**
- **A — latest 4.** The newest four reviews in full, then the card's own *Show all 26* / *Show less* (DESIGN.md, *Lists and rows*).
- **B — one line each.** Every review on one line (date, basis, change, budget) under a month band; a line opens in place to its trend, maintenance and protein floor.
- **C — chart.** The budget across every review as a step line, the newest review in full under it, then four one-line rows and *Show all*.
- **D — by month.** This month's reviews in full; each earlier month one row (*October 2026 · 4 reviews · 1960–2050 kcal*) that opens to its reviews.

**The floating bar:** the variant, and how many reviews there are: *1 review* (the first, a seed), *6 weeks* (seed, two held for a short history, then adaptive), *26 weeks* (with one held for a thin log in week 13).
**Settled while grilling:** the tab is **Progress** (Today · Progress · Foods · Profile · Developer); reviews run by **Catch-up**; maintenance is **Adaptive**, **Held** with its reason, or the **Formula seed** (CONTEXT.md). The basis is a pill in `edge` and `ink-mid`, never a hue: it is not a standing. A change is ▲/▼ in `ink-mid`, never green or red, as the reference. The Goal card here is a sketch of its content in Trim, judged later with the screen.
**Verdict (<date>):** —
**Teardown:** `app/prototype/progress-ledger.tsx`, this section, its link in `app/design.tsx`, and with the directory empty `exempt.sh off`.
