# PROTOTYPE — the look-back on Progress (throwaway)

**Question:** where the Weight Timeline, the history calendar and the Intake Breakdown sit, and how each reads at size: the timeline's weight and intake together or apart; the calendar's day marks, its month and year jump, and the picked day's weight and Entries; the breakdown as ranked bars or a ring. Not in question: the rules in CONTEXT.md (below).

**Run:** design page › **Look back prototype**, or `macropilot://prototype/look-back?variant=A` (`A` | `B`).

**Variants:** **A — all on Progress.** Goal, Your weight, History, What you're eating, then the reviews, the reference's order. **B — History its own page.** A *History* row on Progress opens the calendar on a page of its own.

**The floating bar:**
- *Layout*: A or B.
- *Timeline*: **Layered** puts the intake bars under the weight in one chart, as the reference does. **Split** gives the intake its own strip below.
- *Calendar*: **Weight + logged** marks a weighed day with a ring and a logged day with a dot, as the reference does. **Weight + verdict** colours the dot by the Day's verdict, where Trim allows colour.
- *Breakdown*: **Bars** ranks Foods with a bar in ink. **Ring** is a donut in ink shades. Trim gives food no colour, so the reference's eight hues are out.
- States: *Counting* (counts calories, or doesn't); *Goal* (running, or Maintenance); *Weigh-ins* (120 days, or only one).

Tap the timeline to read a day. ‹ and › page months, and the month heading opens the month and year jump. Edit, Delete and Add weight on the picked day act on the fake data.

**Settled while grilling (10 December 2026):** Weigh-in (any past day can be added, corrected or removed, except the last one), Reached, Entry (past days are read-only), Weight Timeline (from the second Weigh-in), Planned Weight, Intake Breakdown (CONTEXT.md). The calendar has no lower limit, runs to tomorrow, and opens on today. Tomorrow takes no Weigh-in.

**Verdict (10 December 2026):** the user's selections, judged on the iPhone in dark. **B**: History is a page of its own, opened by a row on Progress. The timeline is **layered**, with the intake bars under the weight in one chart, as the reference has it. The calendar marks are **weight + logged**: a ring for a weighed day, a dot for a logged one, with no verdict colour on the grid (the reference's; I recommended the verdict colour). The picked day's panel keeps its Day's verdict (CONTEXT.md, Entry). The breakdown is **bars** in ink. A past day short of protein reads *Protein short*, and one with no Entries *Nothing logged* (CONTEXT.md, Day's verdict).

**Teardown:** `app/prototype/look-back.tsx`, this file and `app/prototype/` with `exempt.sh off`, and the *Look back prototype* link in `app/design.tsx`.
