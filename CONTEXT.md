# MacroPilot

A personal macro and calorie tracker. One person, on one phone, logs what they eat and sees where their day stands.

This is the ubiquitous language: use these words in code, tests, issues and on screen. Terms are added as they are settled.

An _Avoid_ names a word the code, tests and issues do not use for a term. On screen the app keeps the reference's words for a ported screen (*Log weight*, *readings*, *Target weight*), unless the user decides otherwise for a word, as they did for *reviews* (#253). No lint rule holds the app's strings to the _Avoid_ lines: the user dropped it on 2 December 2026 (epic 3's post-mortem, #7). A clash is caught where a port takes the reference's words (rn-dev) and at check-adrs.

## Language

### People

**Intended User**:
The person the app is built and tested for: an adult of 18 to 80, 140 to 230 cm, at BMI 18.5 to 45, losing weight to a **Goal** and then holding it. Nobody outside it is turned away; a state only someone outside it meets is not built ([`0014`](./docs/adr/0014-the-app-is-built-and-tested-for-a-defined-range-of-users.md)).
_Avoid_: target user, real user

### Food

**Food**:
A reusable definition of something edible: a name and its **Macros** per 100 g. Its name, Macros and **Tags** can be corrected; its barcode cannot, and a wrong one is put right by deleting the Food and scanning again (the reference's rule). A corrected name reaches every **Entry** of it, and corrected Macros reach its **Recipes** and none of its Entries. Deleting one always succeeds, and makes it **Retired**.

**Retired**:
A **Food** the user deleted. It leaves Foods, Log and the **Lookup**, and stays behind them with its name, Macros and barcode, so past **Entries** keep its name and **Recipes** keep it as an **Ingredient**. Every delete retires, whether or not the Food was used (the user's decision of 7 December 2026, epic 6's grilling; epic 1 and the reference refuse the delete of a Food that was logged or is an Ingredient).
_Avoid_: archived, hidden, soft-deleted
_Avoid_: product, item, ingredient (a role a Food plays in a recipe)

**Common food**:
An everyday food (broccoli, carrots, tomatoes) with its **Macros** per 100 g, in a catalog that ships with the app and is never changed on the phone. Its figures are FSANZ's (the AFCD, [`0019`](./docs/adr/0019-common-foods-come-from-the-afcd-and-leave-packaged-food-to-the-scan.md)). The catalog holds no food that carries a brand's product barcode, such as milk, eggs, rice or packaged bread, since the scan finds those. It does hold food sold by weight: loose fruit and vegetables, and meat, fish, deli and bakery items from the counter or a store-labelled tray, whose barcode is the store's weight-and-price label and changes with every pack, so the **Lookup** never knows it (the user's word, 16 December 2026). Its name is short, the raw form plainly (*Broccoli*) and another form with how it was cooked (*Chicken breast, baked*), never the AFCD's full description. It is found by typing in the filter of Log or of a **Recipe**'s Add ingredient, below the matching Foods, and is never listed unasked. Picking one makes the Food as its **Entry** or **Ingredient** is saved, and a cancelled one makes none. Add food can also be filled from one, for review, as the **Lookup**'s *found* fills it, so a Food can be tagged or corrected before it is eaten: saving makes the Food. A Food made from one carries no barcode: picked after a scan, it drops the scan's barcode, since a barcode names one packaged product and the scan keeps that product to its label (the user's word, 19 December 2026, #599). The Food made from one remembers which it was, whatever it is renamed or corrected to, and keeps its figures when a later catalog changes them. One already made a Food is listed only as that Food, until that Food is **Retired**. That holds while the Food's name does not match the filter: a made Avocado renamed *Hass (Coles)* is found by *hass*, and *avoc* finds neither it nor the catalog's Avocado, so the same Common food is never made two Foods (the user's word, 18 December 2026, #569). A Food the user typed in before, with no link to the catalog, does not hide a Common food of the same name (the user's decision of 16 December 2026, the prototype). It is not a **Food**: picking one makes it one, an ordinary Food from then on, so Foods holds only what the user eats and none of the catalog is copied in unasked (the user's decision of 16 December 2026; the reference has no catalog).
_Avoid_: generic food, seed food, default food

**Macros**:
Protein, carbohydrate, fat, fibre and alcohol, in grams per 100 g of a **Food**; the first three are always stated, and fibre and alcohol may be **Not stated**.
_Avoid_: nutrients, nutrition facts

**Carbohydrate**:
Available carbohydrate, with fibre excluded.
_Avoid_: total carbs, net carbs

**Calories**:
A Food's energy in kcal, always derived from its Macros and never entered: 4 per gram of protein and of carbohydrate, 9 of fat, 2 of fibre, 7 of alcohol. A **Not stated** figure contributes none.
_Avoid_: energy, kJ

**Lookup**:
Asking for a scanned barcode's product: first the **Foods**, then Open Food Facts ([`0015`](./docs/adr/0015-the-phone-asks-open-food-facts-directly-foods-first-and-nothing-cached.md)). It ends one of four ways: **already a Food** (a Food carries the barcode, and nothing is added), **found** (Open Food Facts knows the product, and its figures fill in Add food for review, each to the nearest tenth (of a gram, of a percent for alcohol): a figure it states to fifteen digits reads 36.7; the stated figures decide folded-in fibre, and the rounding comes after), **not known** (Open Food Facts answered and knows nothing usable), or **no answer** (offline, timed out, refused or unreadable, so whether the product is known is not known). *Not known* and *no answer* are never told as one: the first is an answer, the second the lack of one, and each says so on Add food. An outage on the barcode Add food was last filled from leaves that fill, since nothing contradicts it; any other end replaces it. A barcode is on at most one Food that is not **Retired**; the Lookup skips a Retired one, so its product is found again as a new Food.
_Avoid_: search, query, miss

**Folded-in fibre**:
Fibre a label's carbohydrate already counts, as some do, where a **Carbohydrate** here never does. A scanned product's own stated kcal decides it, since the macros' **Calories** come within 5% of it under only one reading. If the carbohydrate as given comes within 5%, it stands. Otherwise, if carbohydrate less fibre comes within 5% and closer than the reading without fibre, the lower figure is offered and the form says so. Where the stated kcal vouches for neither reading, the fibre is not offered and is **Not stated**, so a scan never lands further from its label than one without fibre. Without stated kcal, or with a macro not stated, nothing is adjusted. The stated kcal is a cross-check only: it is never kept, and Calories are always derived (the reference's rule, ported as it is: the user's word, 5 December 2026).
_Avoid_: net carbs, fibre adjustment

**ABV**:
Alcohol in percent by volume, as a label gives it. It is how alcohol is written and read; what is kept is grams per 100 g, at 0.789 g to the percent.

**Not stated**:
A figure nobody gave. It is never zero: zero is a figure someone gave.
_Avoid_: unknown, missing, empty, N/A

**Tag**:
A name the user gives a group of **Foods**, such as *Breakfast*, to narrow Log to them. A Food carries any number; a Tag may carry none. Its name is trimmed and 1 to 30 characters, kept as typed, and two names that differ only in case are one Tag, the first spelling kept; accents are not folded, so *Café* and *Cafe* are two. Renaming a Tag to another's name merges them: the other's spelling stays, and it carries the Foods of both. Deleting a Tag takes it off its Foods and deletes none of them. A Tag new on the Add food or the Edit food form is saved with the Food, so a cancelled form leaves none behind (the user's decision of 2 December 2026; the reference saves it as it is typed). A Food's Tags are given when it is added, and changed when it is edited: saving the edit replaces them with those chosen on the form.
_Avoid_: label, category

**Recipe**:
A dish the user makes from **Foods**: a name, its **Ingredients**, and its **Cooked weight**. It is saved as soon as it has a name and one Ingredient, since the Ingredients go in while cooking and the dish may be weighed hours or days later; until its Cooked weight is in, it is **Not weighed yet** (the user's decision of 7 December 2026, epic 6's grilling). A weighed Recipe is a **Food**: its **Macros** per 100 g, all five, are its Ingredients' summed and spread over its Cooked weight, so it is logged in grams like any Food (the user's decision of 7 December 2026; the reference keeps only its calories and protein). Its fibre and alcohol are what its Ingredients state, summed, and **Not stated** only where none states any, so its **Calories** are always its Ingredients' (the reference's rule, the user's word of 7 December 2026). Cooked again, it is the same Recipe edited, its grams and Cooked weight changed, never a copy; Entries already logged keep their figures (the user's word of 7 December 2026, who named cooking a recipe again among the reference's faults). It is weighed again whenever its grams change, and may be at any edit, with the last Cooked weight offered and never kept unasked. An Ingredient's Food corrected works every Recipe that holds it out again, as it is saved (the reference's rule, the user's word of 7 December 2026).
_Avoid_: meal, dish

**Ingredient**:
A **Food** in a **Recipe**, and the grams of it put in, weighed as it went in. It is never a Recipe, so no Recipe holds another or itself (the reference's rule, the user's word of 7 December 2026), and never a **Retired** Food when it is added. Its grams, like a **Weighed Entry**'s and a Cooked weight, are more than 0. A Food added to a Recipe again is the same Ingredient, one line where it first went in, at the grams last given (the user's word, 8 December 2026; the reference keeps a second line).

**Cooked weight**:
What a **Recipe**'s finished dish weighs, in grams, without its pot.
_Avoid_: yield, total weight

**Raw total**:
A **Recipe**'s **Ingredients** summed as they went in: their grams, and the **Calories** of each worked out from its Food's **Macros**. It is what the pot holds before cooking, shown while the Recipe is built, and is not its **Cooked weight**: cooking drives water off, so the dish weighs less than its raw total and keeps its Calories (#391). In code, saving a Recipe is `keep` (a Food's is `add`).

**Not weighed yet**:
A **Recipe** with no **Cooked weight**. It has no figures per 100 g, so it is listed on Foods with the way to weigh it, and is not offered in Log. It is deleted from its row there, as a Food is: it goes with its **Ingredients**, and a Food it was weighed as before is **Retired** (the user's decision of 9 December 2026, #456).
_Avoid_: draft, unfinished

### Log

**Entry**:
One occasion of eating, on one day: a **Weighed Entry** or an **Estimated Entry**. Its figures are taken when it is logged and do not change when its Food does. An Entry of a day before today is shown and never changed, nor is one added to that day: a meal forgotten yesterday is logged today, which moves it a day inside the **Adaptive Window** and so leaves maintenance all but unchanged (the user's decision of 10 December 2026, epic 7's grilling). An Entry of today or tomorrow can be corrected, as it can be deleted: a **Weighed Entry**'s grams, an **Estimated Entry**'s label, calories and protein; never its day, which is a delete and a new Entry, so a **Weekly Review** that has counted a day is never rewritten (the user's decision of 7 December 2026; the reference only deletes). A Weighed Entry's corrected grams scale the figures it was logged with, never its Food's figures now, so a grams fix brings in no later correction of the Food (the user's word of 7 December 2026).
_Avoid_: log (the verb is fine), record, meal

**Weighed Entry**:
An Entry of a Food and the grams of it eaten, its calories and protein computed from the Food.

**Estimated Entry**:
An Entry of something that could not be weighed: a label and calories, at least 1, and protein where the user gave it. It has no Food and no grams.
_Avoid_: guess, quick add

**Entry's name**:
What the user knows an Entry by: its Food's name now, or its own label.

**Daily Log**:
One day's Entries and what they total.
_Avoid_: diary, journal

**Intake Breakdown**:
What a window's **Calories** came from: one share per **Food**, its **Entries** in the window summed, a **Recipe** one Food and a **Retired** Food kept under its name, and one per **Estimated Entry** label, labels that differ only in case being one, under the first spelling logged. Each share is of the Calories eaten in the window, never of the **Calorie Budget**, biggest first. A share's protein is its Entries' summed, and **Not stated** where any of its Entries did not state it, since a sum of only some would read as the whole. The windows are today, and the seven days ending today. It is by Food and not by **Macros**, since an Estimated Entry states no carbohydrate or fat (the user's decision of 10 December 2026, epic 7's grilling).
_Avoid_: pie, split

**Known protein**:
The protein of the day's Entries that state it, with whether every Entry did. Where one did not it is *at least* that much; where none did it is **Not stated**; a day with no Entries has 0 g.
_Avoid_: total protein

### Targets

**Profile**:
What the targets are worked out from: sex, birth date and height in cm. Every user counts calories: there is no weight-only use, since no **Intended User** wants the app without logging what was eaten (the user's decision of 15 December 2026, epic 8's grilling; the reference offers *Weight only*, and the setting MacroPilot carried for it is removed).
_Avoid_: account, settings, user details

**Weigh-in**:
The user's weight on one day, 20 to 400 kg. A day has at most one; weighing in again that day replaces it. One on any day up to today can be added, corrected or removed, except that the last one left is never removed, only corrected, so **Setup** once complete stays complete (the user's decision of 10 December 2026, epic 7's grilling; the reference removes it, and falls back to the days before Setup). A change on a past day moves the **Trend Weight** from that day on, so what reads the trend now (**Goal Progress**, the next **Weekly Review**) reads the new one; it never rewrites a Weekly Review already held for a day before today, and runs none dated before today: at most today's, where a review held for *no weigh-in* waits for one (the user's decision of 10 December 2026, epic 7's grilling; the reference runs none). Today's review is run again by a correction of today's Weigh-in, and by today's first where a **Weekly Review** is dated today; on a day whose targets stand on an earlier review, today's first runs none, so the Weekly Review stays weekly. A removal on any day that moves today's **Trend Weight** runs today's review again, whatever day the review in force is dated, so today's targets never stand on a trend a deleted weigh-in moved; the review it writes is dated today, and the week's reviews count from it. A Goal already ended stays ended, and the review takes **Maintenance Mode** as it stands (the user's decisions of 20 December 2026, #544 and #545; epic 7 ran none on a removal, as the reference runs none).
_Avoid_: measurement, reading

**Trend Weight**:
The user's weight with the day-to-day noise smoothed out: the first **Weigh-in**, then moved toward each later one, 10% of the way for every day since the last, compounding. It, not the latest Weigh-in, is what targets are set from.
_Avoid_: average weight, smoothed weight

**Goal**:
A target weight below the **Trend Weight** and a rate of loss in kg a week, 0.05 to 1.5. It starts from the Trend Weight when it is set, and asks a daily deficit of rate × 7700 ÷ 7 kcal. There is one at a time; setting another replaces it, and the one replaced is kept as a past Goal. Without one, the **Calorie Budget** is maintenance.
_Avoid_: target (alone), plan (which is the **Planned Weight**'s short form)

**Reached**:
A **Goal** is reached once the **Trend Weight** is at or below its target, judged on the trend as it stands today whenever a **Weigh-in** on any day is added, corrected or removed, and dated today, never the Weigh-in's own day. Reached today, it is judged again at each such change that day, and cleared if the trend is back above the target, so a mistyped weight does not stand (the user's decisions of 1 December 2026, #251, and 10 December 2026, epic 7's grilling, for past days; the reference latches it). From the next day it stays reached, the day kept, whatever the trend does after. Reaching changes nothing by itself: the Goal and its deficit run on until the user switches to **Maintenance Mode** or sets a lower Goal.

**Maintenance Mode**:
No **Goal** running: the **Calorie Budget** is maintenance, which keeps adapting, and the **Protein Floor** is unchanged. Entered by switching to it once a Goal is **Reached**, left by setting a Goal.
_Avoid_: maintaining phase, hold mode

**Weight Timeline**:
What the user's weight did over a window of days ending today: each **Weigh-in** in it, and the **Trend Weight** through them, carried across days without one. It is drawn once there are two Weigh-ins, since a line needs two points, whatever days they fall on (the user's decision of 10 December 2026, epic 7's grilling; the reference waits for 14). With a **Goal** running it draws the **Planned Weight** from the day the Goal was set, and it always draws each day's **Calories** against the **Calorie Budget** of the **Weekly Review** that held the day. Both, where both hold (the user's decision of 10 December 2026; the reference draws the plan only for one who does not count).
_Avoid_: weight chart, weight graph

**Planned Weight**:
Where a running **Goal** plans the **Trend Weight** to be on a day: its start weight less its rate for each week since it was set, never under its target. None before the day it was set, and none for a past Goal or in **Maintenance Mode**. It is the plan as set, so it is not the planned finish of **Goal Progress**, which runs from today. Its short form is *the plan*, as the screen's readout (*plan 81.5 kg*) and key (*Plan*) say it; *plan* never names the **Goal** itself (the user's decision of 14 December 2026, epic 7's Question 32).

**Observed Rate**:
How fast the **Trend Weight** is actually falling, in kg a week: its move, the smoothing's lag undone, from the latest **Weigh-in** on or before 28 days ago (or the first) to the newest, over the days from that one to today. None until the first **Weigh-in** is 14 days old. A gain is a rate under 0.

**Goal Progress**:
Where the **Trend Weight** stands on a running **Goal**: kg to go (the trend above the target, never under 0), the percent of the way from the start to the target (0 to 100), and the planned finish, today plus the kg to go at the Goal's rate. With an **Observed Rate**, its **Pace** and the observed finish, today plus the kg to go at that rate. The bar that draws the percent is heard as *Goal completion*, the reference's words.
_Avoid_: ETA

**Pace**:
The **Observed Rate** against the **Goal**'s rate: *Stalled* at 0 or less, *Behind* under 0.8 of it, *Ahead* over 1.2 of it, otherwise *On pace*. None without an **Observed Rate**. Stalled has no observed finish.

**Drift**:
Which way the **Trend Weight** is moving in **Maintenance Mode**, from its **Observed Rate**: *Holding* within 0.1 kg a week either way, otherwise *Drifting up* or *Drifting down*, and *Gathering data* until the first **Weigh-in** is 14 days old. It is told, never acted on: maintenance learns what holds the current weight, and adds no deficit to undo a gain.

**Setup**:
Complete once there is a **Profile** and at least one **Weigh-in**. Until then there is no **Weekly Review**, so no **Calorie Budget** and no **Protein Floor**.

**Weekly Review**:
The dated decision of what a day's targets are: a **Calorie Budget** and a **Protein Floor**, with the **Trend Weight** they were set from. A day is held to the latest Weekly Review dated on or before it, and keeps it when a later one changes the targets. A review is set only from what is dated on or before its own day, and never removes one dated after it.
_Avoid_: recalculation, check-in

**Catch-up**:
How the **Weekly Review** keeps its weekly rhythm without a schedule: when the app is used after **Setup**, a review dated today runs if there is none yet, or the latest on or before today is 7 days old or more. Missed weeks get no review of their own. A review can also be run by hand; one already dated today stands. There is no reminder that a review is due: the **Intended User** opens the app each day to log, and that runs it (the user's decision of 15 December 2026, epic 8's grilling; the reference's push reminder reaches only someone who has stopped opening the app).

**Calorie Budget**:
The kcal a day may take: maintenance less the **Goal**'s daily deficit, never under the **Budget Floor**. A Goal is refused when its deficit would take today's budget under the floor; when a later review's maintenance leaves a running Goal's deficit too little room, the deficit is a **Reduced Deficit**.
_Avoid_: limit, allowance, target calories

**Budget Floor**:
1000 kcal a day: the least a **Goal** may leave of maintenance. A Goal never takes the **Calorie Budget** under it; where maintenance is already 1000 kcal or less, a Goal takes nothing and the budget is maintenance. Maintenance itself is never refused for being low.
_Avoid_: minimum calories, safe minimum

**Reduced Deficit**:
The part of a running **Goal**'s daily deficit a **Weekly Review** can take without passing the **Budget Floor**, when that is less than the whole: maintenance less 1000 kcal, or none where maintenance is 1000 kcal or less. The whole deficit applies again at a review whose maintenance carries it.
_Avoid_: suspended deficit, paused deficit

**Protein Floor**:
The protein a day should reach at least: 2 g per kg of **Trend Weight**.
_Avoid_: protein target, protein goal

**Tolerance**:
How far past its **Calorie Budget** a day may go and be only *slightly over*: 10%.

**Day's verdict**:
Where a day stands against its targets, in words: *Over budget* past the **Tolerance**, *Slightly over* past the budget, otherwise *On target* once **Known protein** reaches the **Protein Floor** and *In progress* until then. Protein that is *at least* enough is enough; protein **Not stated** is not yet. A day with nothing logged reads *Nothing logged yet* in the verdict's place, rather than *In progress*. A day before today is over, so it reads *Protein short* where it would read *In progress*, and *Nothing logged* without the *yet* (the user's decision of 10 December 2026, epic 7's grilling). A day has no verdict before **Setup**.

**Formula seed**:
How the first **Weekly Review** sets maintenance before there is a history to learn from: the basal rate from the **Profile** and the **Trend Weight**, times a fixed 1.4.

**Adaptive Maintenance**:
Maintenance learnt from the **Adaptive Window**: the average Calories of its **Logged Days**, plus the **Trend Weight**'s loss across it at 7700 kcal a kg, spread over the days it spans and at least 14. The loss is corrected for how much of a real change the smoothing has yet to show, at most doubling it. A result under the basal rate, or at 0 kcal or less, is refused, and maintenance is held.
_Avoid_: TDEE, learnt burn

**Adaptive Window**:
The 14 days before a **Weekly Review**: their **Entries** are read, and none of the review's own day. It can teach maintenance once there is a **Weigh-in** on or before its first day, at least one after it (a **Weigh-in** on the review's own day counts, as the reference's), at least 10 **Logged Days**, and Calories in them above 0.

**Held Maintenance**:
The previous **Weekly Review**'s maintenance, kept when the **Adaptive Window** cannot teach a new one, with the reason: *log and scale disagree* (the sum came out under the basal rate, or at 0 kcal or less), *short history* (no **Weigh-in** on or before the window's first day), *thin log* (fewer than 10 **Logged Days**, or none of them with Calories), or *no weigh-in* (none inside the window), judged in that order. A review held for *no weigh-in* waits for one: the next **Weigh-in** runs that day's review at once, as a replaced one does, rather than at the next week's (the user's decision of 1 December 2026, #240; the reference re-runs nothing). Maintenance is adaptive where it can be, held where it cannot, and the **Formula seed** only where there is no earlier review.
_Avoid_: frozen, paused, stale

**Logged Day**:
A day with at least one **Entry**, of 0 kcal or more. A day without one is not a day of 0 kcal; it is left out.

## Relationships

- A **Weighed Entry** is of exactly one **Food**; an **Estimated Entry** is of none.
- A **Daily Log** holds the **Entries** of one day, oldest first.
- A day's **Calories** are the sum of its Entries', weighed and estimated alike.

## Example dialogue

> **Dev:** "The pub lunch has no protein figure. Is the day's protein 66 g?"
> **Domain expert:** "It is *at least* 66 g. The lunch had some; nobody said how much."
> **Dev:** "And a black coffee, weighed, with 0 g?"
> **Domain expert:** "That one is stated. It is 0, and it does not make the day 'at least' anything."
