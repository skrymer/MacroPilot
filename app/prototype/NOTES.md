# PROTOTYPE — Past goals, once there are many (throwaway)

**Question:** how Profile's *Past goals (n)* lays out its goals when there are several. Epic 3's iPhone test (#7, 2 December 2026) found two faults: the row stands 16 dp in from the card's text, and each goal's four stacked label-over-value pairs (about 220 pt a goal) run together with no divider and no cap. Not in question: what a past Goal holds (target, rate, start weight, start date), newest first, or that the section sits under *Change goal* on the Goal card.

**Run:** design page › **Past goals prototype**, or `macropilot://prototype/past-goals?variant=A` (`A` | `B`).

**Variants:**

- **A — now.** The real `PastGoals`: each goal as four figures, *Target weight*, *Rate*, *Start weight*, *Started*, each label over its value. The inset is as shipped.
- **B — a line each.** The row lined up with the card's text. Each goal on a line: its start date on the left and *start → target kg* on the right as a figure, its rate under, in `ink-mid`. Hairlines between goals. Five shown, then the card's own *Show all n* / *Show less*, as the review ledger does.

**The floating bar:** the variant (*A · now*, *B · a line each*), and how many past goals (*1 goal*, *3*, *7*). Each change remounts the section closed.

**Also to judge, on the real Profile tab:** *Past goals* stays open when you leave the tab and come back. A tab keeps its state, as Apple's guidelines ask, and the review ledger's rows do the same. The agent recommends keeping it. Say if it should close on leaving instead.

**Settled while grilling:** a Goal and its past Goals (CONTEXT.md, *Goal*: "the one replaced is kept as a past Goal"). Rows, never a card each (DESIGN.md, *Lists and rows*; #223). Figures in the weighed face (DESIGN.md, *Figures*).

**Verdict (2 December 2026):** **B**, the user's choice on the phone. *Past goals* stays open when Profile's tab is left and come back to, and closed again after a relaunch. The user asked for research first: Apple's tab bars and Material's bottom navigation both keep a destination's state, and NN/g says an item opened stays open until the user changes it. The review ledger's rows already behave so.

**Teardown:** delete `app/prototype/past-goals.tsx`, this file and the directory; the *Past goals prototype* link in `app/design.tsx` and its `Link` import; then `.claude/skills/prototype/scripts/exempt.sh off`.
