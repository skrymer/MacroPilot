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
