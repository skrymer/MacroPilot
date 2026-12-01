# Trim: the design system

Trimming an aircraft is the small correction that holds a course. The app does that with a day's eating, and the weekly review does it with the targets.

The live reference is `app/design.tsx`, on the Developer tab. **If this file and that page disagree, the page is wrong.** The thesis, the rings and the typeface were settled in epic 1 and read on an iPhone in dark. The palette, the page's structure, forms, lists, buttons and the ways of asking and telling were settled on 26 November 2026 (#51), each chosen by the user on the phone from variants built side by side.

## Thesis

> **Food has no colour. Colour is only where your day stands against its targets, and how a thing you did fared.**

The reading condition: a kitchen, one hand, a few seconds, about ten times a day, in bright light or at night. The question each time is *where does my day stand?*

**No food is good or bad; only the day earns a verdict.** A palette that lends a food a hue will sooner or later lend it an opinion. Here it cannot: no food, control, heading or macro carries a hue.

**A field or an action is not a day.** A value typed wrongly, a save that failed, a delete refused: these take red, and a field that is right and an entry logged take green (decided 26 November 2026). This is the platforms' own convention for validation, not a judgement of what was eaten, and it is never the only signal: a fault carries a warning sign and its words, a success a tick.

## The axes

| Axis | Owns | Never |
| --- | --- | --- |
| **Identity: ink and ground** | Text, figures, food, navigation | Expresses a verdict |
| **Accent: `accent`, `accent-edge`** | A button's fill and outline, a heading's icon | A verdict, a figure, a food, a field's state |
| **Standing: `within`, `slightly-over`, `over`** | The rings' arcs, a day's verdict, what is drawn against a target | A button, a link, a heading, a food, a macro |
| **Outcome: `valid`, `fault`** | A field's state, a failure's words and sign, the tick of something done | A button, a heading, a food, a day |

**Grounds** are neutral with a cool pine tint: `ground`, `surface` (a card), `surface-lift` (a thing on a card, such as a field), `line` (a hairline between rows), and `edge`, a control's edge at rest, held 3:1 to the card and to the field so that an empty field is seen in bright light. `line` was refused for it at 1.24:1, and `ink-dim` itself (over 5:1) as too heavy on every field. **Inks** are `ink`, `ink-mid`, and `ink-dim` for a stated absence. The tint is the palette's character: it was chosen over epic 1's warm greys, over a neutral grey after the iOS Health app, and over a teal tuned to the pine.

**The standing hues are a ladder**: `within` (emerald), `slightly-over` (amber), `over` (red). In dark the red is clearly darker than the other two, so *over* is seen without its hue. Emerald was chosen over teal though green beside red is the pair most often confused: red stays the darkest in dark, and **every verdict is also words**.

**The accent is avocado lime**, the fruit's flesh in the app's icon: `accent` (`#C5E063` in both appearances) fills a primary button under a label in `on-accent`, and `accent-edge` outlines a secondary one, colours its words and colours a heading's icon (`#5A7300` in light, so that its words clear 4.5:1 on a card; the fill itself in dark). Yellow-green, it is kept apart from `within`'s blue-green, and from `slightly-over`'s amber. In light the fill is 1.4:1 on the ground, under the 3:1 a control's edge needs; its label still says what it is, and the user chose it on the iPhone in both appearances (29 November 2026, the button colour prototype, over ink, the icon's green, the pit's orange, the outline's navy and indigo).

**In light, the ring's arcs are the icon's green**, `#00C16A`, brighter than the `within` that a verdict's words keep (`#2E7D5B`, 5.0:1 on a card): the user's word, 29 November 2026, *it should pop more, like it does in dark*, chosen over `#00A862` at 3.1:1. At 2.4:1 the arc is under the 3:1 a graphic needs, which every verdict's words cover. So `within` is two tokens, `within` for what is drawn and `within-words` for what is said; in dark both are `#4ADE99`.

**The outcome hues** share their values with `within` and `over` for now. They are separate tokens so that a field and a day can part later without touching either.

Both appearances are in `design-tokens.js`, and every text pair is held to WCAG 4.5:1 in both by `tests/tokenContrast.test.ts`. `ink-dim` was darkened from the palette's first values to pass it, and `ink-mid` moved away from it, so that a stated absence is told from secondary text by more than its italics: the two are held at least 1.4:1 apart, as epic 1's were.

## Signature: the rings

**The full circle is the target.** The day is two arcs: calories outside and thick, protein inside and thin. They are told apart by place, width and name, never by hue, so **protein's standing is also in words**, on the card and in what a screen reader hears. The goal is one arc, in `within`: green whatever the pace, the user's word on the `today-goal` prototype (30 November 2026). The day's arcs take the hue of where it stands; its track is `line`. Its ends are round, and flat once the gap left is too small for round ones, which would meet and read as a fault. **An empty day is an empty track**, not a missing ring, and no arc is drawn at all: a round cap on nothing draws a dot.

The figure in the centre is `ink` while the day is within its budget, `slightly-over` past it and `over` past the tolerance: the arc and the figure say one thing. It is the one figure that takes a hue, because it is the day's standing and not a food's. The goal's is always `ink`.

**On Today the day ring's card comes first**, above the entries, and today's weigh-in is its last row: the weight, or *No weight logged today* with its way to log one. The question Today is opened for is answered before anything else, and the weigh-in belongs to the same morning's glance. Under the ring stand the day's verdict and protein's standing in words. Before **Setup** there is no ring: epic 1's totals card stands with a line sending the user to Profile. Chosen by the user on 27 November 2026 on the iPhone, over the reference app's order (the weight's own card first) and a weight card under the ring.

**While a Goal runs, the day card's last row is the Goal**, under the weight (the `today-goal` prototype's verdict C, 30 November 2026): a small arc of the percent (44 dp, `within` on its `line` track, none at 0 as the day's), *Goal · 4.5 kg to go* in `ink`, *69% · On pace* in `ink-mid` (the percent alone before there is a pace), and a chevron; the row opens Progress and is heard as *Goal, 4.5 kilograms to go, 69 percent, on pace*. No row without a Goal, and none before **Setup**, where there is no ring card. (`GoalRow`, issue #222.)

**Once the Goal is Reached, the goal row reads *Goal reached · 82.0 kg* and *Choose how to continue*, its arc closed; in Maintenance Mode it reads *Maintaining · 82.4 kg* over the Drift's line** (PRD #218, *Drift's words*: *Holding steady at your trend weight.*, *Trending up over the last four weeks. Set a goal to bring it back down.*, *Trending down over the last four weeks.*, *Gathering data — a couple more readings to read your trend.*), the Goal's flag in `accent-edge` in place of the arc, heard as *Maintaining, 82.4 kilograms, holding. Holding steady at your trend weight.*; both open Progress. Maintenance Mode is a Goal ended and none since; with no Goal ever set there is no row (the `today-goal` prototype's verdict C; issue #223).

**The reached card stands above every other card on Today** (it asks for a choice): in the telling cards' look, a chequered flag in `ink-mid` (`flag.checkered`, `sports_score`, the agent's choice), *You reached your goal!*, *Your trend weight has reached your target of 82.0 kg. Choose how to continue.*, and two secondary buttons, *Switch to maintenance* and *Set a lower goal*; a switch that fails says *Could not switch to maintenance* in `fault` above them (the agent's words, for the user's review). Profile in Maintenance Mode says *You're maintaining since 20 Nov 2026.* and *No active goal — your budget holds at maintenance. Ready to cut again?* with *Set a goal*; while a Goal runs and earlier ones exist, *Past goals (n)* opens in place, its text lined up with the card's, to one line a goal, newest first: its start date on the left and *start → target kg* on the right as a figure, its rate under in `ink-mid`, a hairline as wide as the text above each; five, then the card's own *Show all n* / *Show less*, as the review ledger does. Rows, never a card each (issue #223); the list stands under the row's button, not in it, so a screen reader hears the row as *Past goals (n)* alone and reaches *Show all*. It stays open when the tab is left and come back to, closed after a relaunch, as a tab keeps its state on both platforms (the Past goals prototype's verdict B, the user's word, 2 December 2026, #269).

**Progress's Goal card stands above the reviews** while a Goal runs (PRD #218, *Progress*; the reference's goal card, laid out in Trim): *Goal* with its icon and the pace as a quiet outlined pill beside it, as the basis's (no hue: a pace is told, not judged); the percent as a figure; a bar from the start to the target, filled in `within` on `line` and heard as *Goal completion*, the reference's words, its value the percent; *Start*, *Now* and *Target* on the Trend Weight, each over its weight; *Tracked on your smoothed trend weight*, centred; then two columns over a hairline, *Planned finish* with its date and the Goal's rate, and *Observed finish* with its date and the Observed Rate, or *Pace available after 2 weeks of readings*. **A Stalled pace has no observed finish, and says *None at this pace* over its rate**, where the reference shows a dash: a dash reads as zero here (the agent's choice, for the user's review, #7). (`GoalCard`, issue #222.)

**A form shows where the entry would leave the day** only once it would pass the budget: a line above its button, *This puts you about 120 kcal over your 1840 kcal budget.*, with a dot before it, both in the standing it would reach, `slightly-over` within the tolerance and `over` past it. It never stops the entry, since what is logged has been eaten, and it is not announced at each keystroke. Chosen by the user on 27 November 2026 over the words alone.

## Pages

**The system draws a page's title.** On iOS it is the large title, set in B612, clear over the page and collapsing into a glass bar as the page scrolls under it, as the Health app's. On Android it is the small top app bar: React Native's navigation has no Material large top app bar. Each tab is a stack so that it has a header, and a page outside the tabs, such as the design page (`app/design.tsx`), is given the same presentation on its route in the root layout. iOS ties the large title to the scroll only when the scroll view is the screen's first view, so a page's scroll view is its root, and it sets `contentInsetAdjustmentBehavior="automatic"`, the insets iOS's bars ask for. The title's size is given scaled by the text size and capped at double, since the system holds it at one size (ADR 0007); iOS's title in the bar stays at 17pt. The colours of the header are given as values, from the palette in force; a colour of ours on iOS's bar makes it opaque, so it is given none there.

**A list's rows stand in one card**, the section's heading its first row, as the Health app's sections: `surface` on `ground`, hairlines between the rows inside it. A card's corner is **20** (`rounded-card`), chosen over 14 and Health's 26, which pinches the ends of short rows.

**Margins are 16 and spacing keeps an 8 grid** (`px-page`, `gap-grid-1`, `gap-grid-2`, `gap-grid-3`). They are px tokens, as the touch target is, because NativeWind's rem is 14 on a phone: `px-4` measured 14.1dp and put every gap off the grid.

**A section's heading stands inside its card, as the card's first row**: an icon in `accent-edge`, then the title in bold body `ink`, and a tally beside it in `ink-mid` with its calories set as a figure: *4 entries · **1,320 kcal***. The calories take the surest kind in them, as any total does (*Figures*). Not an eyebrow above the card: the user's word, 29 November 2026, chosen on the iPhone over the heading above (*"I'm not a fan of the eyebrows"*) and over an icon in `ink-mid` or none. One row draws every such heading (`CardHeading`): the icon at 20, a decoration that is not read, then the title, which alone is read out as the heading and wraps beside the icon at double. Each heading's icon is an SF Symbol and its Material Symbol: the day on Today a sun (`sun.max.fill`, `wb_sunny`), the Goal a flag (`flag.fill`, `flag`), the details a person (`person.fill`, `person`), Log's foods a fork and knife (`fork.knife`, `restaurant`), and Progress's *Weekly reviews* a clock turning back (`clock.arrow.circlepath`, `history`). The agent chose them; the user judges them at epic 2's test.

## Figures

| A figure that is | Is set |
| --- | --- |
| **Weighed** | Solid: B612 Bold, `ink` |
| **Estimated** | Lighter: B612 Regular, `ink-mid`, and says *about* or *estimate* |
| **Unknown** | Words, in italic `ink-dim`: *not stated*, *not logged*. Never a zero, never a dash. Inside a row's detail, which is one run of text, the words are plain, as the rest of it: *Estimate, protein not stated* |
| **Zero, and known** | A figure like any other |

**A total takes the surest kind in it.** One weighed entry makes the day's calories solid; a day of estimates alone is set as one, and says *about*. A protein total that some entry does not state says *at least*, and one that no entry states is *not stated*. **An empty day is 0 kcal and 0 g**, which are known.

**Grams** have their thousands apart by a comma, `1,500 g`, and calories do not, `4410 kcal`, but in the day's tally, `3 entries · 1,425 kcal`, as the reference app has it; whatever the phone's language.

**An entry's row** has its calories at the right and its grams and protein under its name.

**A figure and its unit are joined by a no-break space.** Android can break the line at an ordinary one and clip the second half: "0 kcal" was drawn as "0". In code it is written `\u00a0`, or comes from `figures.ts`, never typed as the character: one typed was lost unseen in a rewrite of its line, and `no-irregular-whitespace` refuses it.

**A name is shown in sentence case**, whatever case it was typed in (`shownName`): *COFFEE* is *Coffee*, *Big COFFee* is *Big coffee*. A word with a digit stays as typed, and so does an initialism of up to three letters where the rest of the name is not shouted (*UHT milk*). What was typed is what is kept.

## Type

**B612**, drawn for cockpit displays. Its digits are one width, so a changing figure does not move. It is tall: **a line height is at least 1.2 times its size for a figure and 1.5 for text, 1.6 in bold**, or descenders clip at the largest text size. React Native picks a face by family name, so each face is its own token.

**Body is each platform's own: 17 on iOS, Apple's default, and 16 on Android**, Material's.

Figure sizes never scale with the user's text size; everything else scales to double ([`0007`](./docs/adr/0007-figures-are-fixed-size-and-text-scales-to-double.md)).

**A row reflows.** Name and figure stand side by side while both fit, and the figure drops below the name when they do not: the name keeps `min-w-name`. In a card the row is narrower, so `min-w-name` is measured again there, from the longest word of a name at double. Nothing holding text has a fixed height, and nothing that matters ends in an ellipsis. Text at double is the largest it is checked at. A two-line row is at least 72dp tall on Android (`min-h-two-line`), Material's list item.

## Controls

A primary action is **filled with `accent`**, its label in `on-accent`; a secondary one is **outlined in `accent-edge`**, its label in it too. Until 29 November 2026 both were `ink`, with no hue; the user asked for the app's own colour on its buttons, as other apps carry theirs, and chose the avocado lime on the iPhone (*The axes*). The accent is three tokens in `design-tokens.js`, and nothing names its hue: another colour later is those values changed, in both appearances, and nothing else. A tonal secondary, filled with `surface-lift`, was tried and refused: on the ground in light it is barely told from the page, short of the 3:1 a control's edge needs. The platform's own component comes first ([`0005`](./docs/adr/0005-styling-is-nativewind-and-components-are-copied-in.md)). A button names what it does: *Log entry*, *Save food*, *Delete*, never *OK* or *Done*.

**Every button shows the platform's press**: iOS dims it, Android ripples. A press that shows nothing leaves a person unsure the tap landed. Android's ripple is Material 3's pressed state layer, the colour of what the control holds at 10% over its label: `on-accent` on a primary button, `accent-edge` on a secondary one, `ink` on anything else on the page or a card, and `ground` on a control filled in `ink` (`useRipple`). The system's own is dark over a filled button in light and shows nothing, and at full strength one hides the label.

A target is at least 44pt on iOS and 48dp on Android, each platform's own floor, in one token: `min-h-target min-w-target`.

## Lists and rows

**A row is deleted by a swipe to the left**, which shows *Delete* in red reaching the card's rounded edge and, once the row is swiped open, asks the system's question (*Asking and telling*), as iOS's own lists and Material's swipe to dismiss. **A screen reader has *Delete* among the row's actions**, as both platforms expose their own swipe actions: VoiceOver and TalkBack cannot swipe a row. Nothing is drawn for it at the row's end, so the figures, which are what Today is read for, stand alone. The user chose this on 27 November 2026 over the quiet bin beside the swipe (decided the day before): a bin and a swipe both showing is two ways to one thing, and the row reads cleaner without it. Material pairs a hidden gesture with a visible alternative such as a long press; it is left out for now, since the screen reader's action already reaches it and a long press is as hidden as the swipe. The question stays, rather than Gmail's undo: an entry deleted cannot be brought back, and there are no toasts.

**The rest of a long day is asked for by the card's own last row**: *Show all 5* in bold `ink` with a chevron in `ink-mid`, after a hairline, turning to *Show less*, as the Health app's *Show All Data*. It belongs to the list it opens, and the page keeps one full-width button.

**The review ledger is a chart over its rows** (`ReviewLedger`; the `progress-ledger` prototype's verdict C, 30 November 2026), so that half a year of weekly reviews reads at a glance and the page stays short. Under the *Weekly reviews* heading, the Calorie Budget across every review is a step line in `ink-mid`, each budget held until the next review sets another, the newest point a dot in `accent-edge`; the highest budget labels its top, the lowest its foot, the first and last dates its ends, and a screen reader hears it as one sentence (*Budget over 6 reviews, from 2459 to 2479 calories*). Drawn with `react-native-svg`, no chart library. Then the newest review in full, as the reference's phone card: the date with its year and the basis at the right, the budget as a figure with *kcal budget* and its change at the right, then *82.0 kg trend · 2529 kcal maint · 164 g protein*. Then the next four on one line each (date, basis, change, budget; where a long basis, *Held · log and scale disagree*, leaves no room, the change and budget wrap to a second line and keep to the right), each **opening in place** to its trend, maintenance and protein floor, with a chevron saying which way it goes (`OpeningRow`); past five, the card's own *Show all 6* / *Show less*. **A change is ▲ +50 or ▼ −50 in `ink-mid`, never green or red**: a lower budget is not bad. It is heard as *up by 50 calories from the review before*, and there is none on the first review or when the whole figures are the same. **The basis is a quiet outlined pill**, `edge` and `ink-mid` (*Seed*, *Adaptive*, *Held · thin log*), never a hue, since it is not a standing. *Run review now*, the outlined button, stands under the card. **Before Setup, Progress takes the quiet empty state**: *No weekly reviews yet*, then *Each week MacroPilot reviews your calorie budget and protein floor from your trend weight.* (the reference's sentence, *MacroPilot* for its name and *reviews* for *recalculates*, which CONTEXT.md avoids: the user's decision of 1 December 2026, #253) and what Setup still lacks (*Add your details and log your weight, and your first review will appear here.*, *Add your details, …*, or *Log your weight, …*), with *Add your details* or *Log weight*. One review draws its chart as a single dot in the middle: the agent's choice, for the user's review.

**An empty list under a summary is one line in the list's own card**, with its way on at the right: *Log a weighed food, or an estimate.* · *Log*. The summary above it already says the day is empty, so the line does not say it again. **A page with nothing else on it** (an empty Foods, Log with no foods) takes the quiet empty state: centred, a sign in `ink-mid`, a bold line, a detail and an outlined button, as the Health app's *No Data* and Material's empty state.

## Forms

**A form opens the platform's way, and every form the same way**: on iOS the page sheet (`presentation: 'modal'`), full height, scrolling, the page behind it just seen at its top; on Android a page rising over the last, Material's full-screen dialog. This replaced epic 1's mix of pushed pages and a full-screen modal.

**The way out is an X at the top left**: on iOS the system's own round glass X, heard as *Cancel*, as Apple's own sheets have it since iOS 26; on Android Material's close X. A button of ours on iOS 26's bar is wrapped in a glass pill that does not fit it. The X stays though iOS's sheet can be swiped away: a swipe is unseen, out of reach for VoiceOver and Switch Control, and refused once something is typed.

**A form's bar says what the form does, never a name**: *Log entry*, *Log an estimate*, *Add food*. The bar holds one line on both platforms, so a food's name in it is cut short (*Log Greek y* at double text); the grams page names the food whole as its first line instead, wrapping as it must ([`0007`](./docs/adr/0007-figures-are-fixed-size-and-text-scales-to-double.md)). Chosen by the user on 27 November 2026, from photos of a 64-character name at both text sizes.

**A form's button stays at its foot**, full width, outside what scrolls, not in the header as iOS's *Add* and Material's *Save* are: within the thumb's reach, never under the keyboard, the form's fault just above it, and named for what it does (*Log estimated entry*), which a bar's single word cannot be.

**A form's fields stand in one card.** Each has its label above it in `ink-mid`, and the field on `surface-lift` with an `edge` outline. **A field at fault** is outlined in `fault`, filled with a tint of it, and carries a warning sign at its end; its words are in `fault` **above the field**, under the label. **A valid field** is outlined in `valid` with a tint of it and a tick. Words above, though Material and iOS put them below: a form keeps the field at fault in view when it scrolls to it, and words under it can lie behind the keyboard.

**A field is judged once it is left, then again as it is typed**, so a red one turns green the moment it is fixed: React Hook Form's `mode: 'onTouched'` ([`0009`](./docs/adr/0009-forms-are-react-hook-form-with-zod-and-the-domain-still-judges.md)). Its default, `onSubmit`, would show a tick only beside a red after a refused save. The button still judges the whole form.

**A fault out of view is brought into it.** A form of more than one field scrolls to the first field at fault, and says above its button, in `fault` with its sign, *Not saved. A field above needs changing.*, since on a phone the fault can be off the screen. `forms/first-fault-shown` refuses such a form without `useFirstFault` and `formFault`.

**The keyboard never hides** the field being typed in or the button that commits it: a form that scrolls makes room for it, with its button and what it says above the button outside what scrolls.

**Focus:** a form of one field takes focus as it opens. A longer one does not, so the whole of it is seen first.

## Navigation

**Four tabs: Today, Progress, Foods, Profile**, in the system's own bar, and no *More*; a development build adds Developer, a fifth. Progress stands after Today, since how the weeks are going is read second to how the day is; its icon is a rising line (`chart.line.uptrend.xyaxis`, `trending_up`), the agent's choice, for the user's test. The reference's *Review* became Progress at epic 3's grill (30 November 2026), since it holds the Goal's progress as well as the reviews. Five is the most either platform takes, and a More tab hides what it holds. A tab goes to a page and never performs an action. A tab arrives with its content: there is no empty one. Log was a tab until 29 November 2026; it is now a sheet (below), so that there are not two ways to one page (the user's word, the Log sheet prototype).

**Log is a sheet, opened by Today's round +** at the top right of Today's bar: on iOS the system's own round Liquid Glass bar button, as Health's *Add Data* (the user: *I prefer the Liquid Glass look for the add button*); on Android an action in Material's top app bar. The sheet is presented as a form is (*Forms*), with its X at the top left, and opens on the Log page itself: *Log an estimate instead*, then *All foods*, not a choice of what to log first. **A logged entry keeps the sheet open**, and the *Logged* line at the sheet's top says what was logged, in view under the bar, so that a meal of several foods is logged in one visit (*as the user might want to add multiple entries, like what they eat for breakfast*). **A search field stands under the sheet's bar, outside what scrolls**, once foods can be searched: the sheet keeps room for it. So the sheet's page starts below its bar on iOS too, where the glass bar would otherwise lie over it, and its list is not the page's root: a sheet has no large title to tie to the scroll, and with the insets iOS asks for, scrolling the list to its top after a log left the *Logged* line hidden under the bar (the user's word, 30 November 2026). The + is drawn from the bar's items on iOS and is Material's action on Android, the same `BarButton` as a form's X there. Chosen by the user on the iPhone, 28 and 29 November 2026, over a sheet that opens on a choice (*A weighed food*, *An estimate*, *Your weight*) and over one that closes on a log.

## Asking and telling

| When | What | Not |
| --- | --- | --- |
| A form (grams, an estimate, a food) | iOS's page sheet, Android's full-screen page, with an X (*Forms*) | A sheet the height of its contents |
| Deleting | The system's own question, naming what goes, answered *Delete* or *Cancel*: an action sheet on iOS, a dialog on Android, in sentence case there as Material 3 has it | A question drawn by us |
| Leaving a form with something typed | The same question, answered *Discard* or *Cancel*, on every way out, a swipe on the sheet included. A form of up to three fields does not ask, and neither does a form left as it opened | A silent loss of six fields |
| It worked, and the page shows it (a row goes, a row appears) | Nothing | A message repeating it |
| It worked, and the result is on another page (an entry logged) | A card at the top of the page with a tick in `valid`, announced by a screen reader. It stays until the next replaces it or the page is left | A toast, a timer, a haptic |
| It failed | Words in `fault` with the warning sign, where it happened: above a form's button, the form still open and filled, the button trying again; above a row whose delete failed; in place of a page that cannot be read, with *Retry* | A message that goes away |
| The budget is held (*Held Maintenance*) | A line under Today's verdict, centred, in `ink-mid` at the label size: *Your calorie budget is being held steady.* and the reason's remedy, the reference's words with *MacroPilot* for its name (*Log more of the food you eat and MacroPilot can adapt it again.*, *Weigh in once…*, *Keep weighing in — MacroPilot needs a fortnight of readings to adapt it.*, *Your logged food and your weight do not line up yet…*). None when the maintenance is adaptive or the seed. In the ledger the basis pill says *Held · thin log* and the like, *Adaptive* or *Seed* (issue #221) | A card, a sign or a hue: a held budget is not a fault, and the line is quiet as the reference's |
| A Weekly Review changed the targets (Catch-up, by hand, or a re-run on a Goal set, today's weigh-in replaced, or a weigh-in on a day held for *no weigh-in* (#240): PRD #218's *targets changed*, two reviews standing on today, as the reference's banner) | A card above Today's day card in the Reduced Deficit card's look: a sign of the two figures moving (`arrow.up.arrow.down.circle`, `swap_vert`, the agent's choice) in `ink-mid`, *Your weekly review changed your targets* in bold `ink`, then each figure that moved, rounded to the whole, in `ink-mid` (*Calorie Budget: 2000 → 2050 kcal*, *Protein Floor: 164 → 160 g*), *See your review* as a secondary button to Progress, and an X at its top right heard as *Close*. Closing it is kept per review in SQLite, so the next review that changes the targets shows it again. It stands above the Reduced Deficit card, and under the reached card once there is one (issue #220; the today-goal prototype's verdict) | Green or red: a lower budget is not bad, nor a higher one good |
| The day's targets are not what the Goal asks (a **Reduced Deficit**) | A card of its own above Today's ring, on `surface`: a pause sign in `ink-mid`, the title in bold `ink`, its words in `ink-mid`, centred, and the way to change it as a secondary button. It stays as long as the state does, one card whether part or none of the deficit applies; Profile says nothing of it (the user's choice of the prototype's A, 28 November 2026; its words and Profile's silence, 29 November 2026, ADR 0013) | Red, or a warning sign: it is neither a fault nor where the day stands |

**Not a sheet the height of its contents, even for one field.** It was tried for grams. Over Android's own keypad, at 320dp with text at double, a food whose name is five lines left *Log entry* touching the keypad, and one fault beside the field put it out of reach under it. A sheet the height of its contents has nowhere to scroll, and a name is not cut short ([`0007`](./docs/adr/0007-figures-are-fixed-size-and-text-scales-to-double.md)). iOS's page sheet is full height and scrolls, with its button outside what scrolls, so it is not that.

**No toasts.** iOS has none, and a message on a timer is gone before someone slow to look has read it.

**Green with a tick is *done*; red with a warning is *needs you*.** That pair means the same everywhere it appears.

**Loading:** a page shows nothing before its first read, which is quick; a placeholder is earned only by a read measured slow.

**An absence is never a modal.**
