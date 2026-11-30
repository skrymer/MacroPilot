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
**Verdict (30 November 2026):** **C, the chart.** The budget across every review as a step line, the newest review in full under it, then four one-line rows and *Show all*. Rows as the reference's (its screenshot, the user's word): the date with its year, the budget as a figure with *kcal budget*, its change at the right, then trend, maintenance and protein.
**Teardown:** `app/prototype/progress-ledger.tsx`, this section, its link in `app/design.tsx`, and with the directory empty `exempt.sh off`.

# PROTOTYPE — where Today holds the Goal, and what a review tells there (throwaway)

**Question:** where the Goal stands on Today (running, reached, maintaining), and how the review's cards stack with the day card: the budget-change card, the held line, the Reduced Deficit card. Not in question: their words (the reference's, CONTEXT.md *Reached*, *Maintenance Mode*, *Drift*, *Held Maintenance*), the day card itself, or the entries.
**Run:** design page › **Today goal prototype**, or `macropilot://prototype/today-goal?variant=A` (`A` | `B` | `C`).
**Variants:**
- **A — goal last.** As the reference: telling cards above the day card, the Goal's card after the entries (the ring with *kg to go*, percent, pace, trend, target; or *You're maintaining*; or the reached card).
- **B — goal under the day.** The same Goal card between the day card and the entries.
- **C — goal in the day card.** The Goal as one row of the day card under the weight (a small arc, *Goal · 4.5 kg to go*, *69% · On pace*), opening Progress; the reached card above the day card.

**The floating bar:** the variant; the Goal (*running*, *reached*, *maintaining*); and which review cards show, any together: *Targets changed* (closable, opens Progress), *Held · thin log* (a line under the verdict, as the reference's in its targets card), *Reduced deficit* (the built card).
**Settled while grilling:** Q6 (the changed card and the held line, the reference's words, Tucker → MacroPilot), Q9 (reaching changes nothing by itself), Q10 (drift's corrected words). Every telling card takes the Reduced Deficit's look (DESIGN.md, *Asking and telling*). The goal arc is `within` here; its hue is part of the question.
**Verdict (30 November 2026):** **C, the Goal in the day card**: one row under the weight (a small arc, *Goal · 4.5 kg to go*, *69% · On pace*; *Maintaining · 82.4 kg* with its drift; *Goal reached*), opening Progress. Cards above the day card, top to bottom: reached (it asks for a choice), targets changed, reduced deficit; the held line under the verdict. **The goal arc is green** (`within`, the day ring's arc green), the user's word.
**Teardown:** `app/prototype/today-goal.tsx`, this section, and its link in `app/design.tsx`.
