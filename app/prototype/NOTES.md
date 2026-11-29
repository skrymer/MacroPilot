# PROTOTYPE — button colour and section headings (throwaway)

**Question:** three things the user asked for on 29 November 2026, each against DESIGN.md as it stands:
1. **A button's colour.** The user: *"Buttons should have the same color as the existing app like Strava has orange buttons"*. DESIGN.md (*Controls*) has a primary button filled in `ink` and a secondary one outlined in `ink`, with no hue, and keeps hue for where a day stands (`within`, `slightly-over`, `over`) and how something fared (`valid`, `fault`).
2. **An icon on each section heading.** The user: *"I want headings to have icons"*.
3. **The heading inside its card**, not above it. The user: *"I'm not a fan of the eyebrows. I prefer to have the header inside the panel"*, with a screenshot of cards whose first row is an icon and a title.

4. **A brighter green in light.** The user: *"the green in light mode is too dark. It should pop more, like it does in dark mode"*. Light's `within` is `#2E7D5B` (5.0:1 on a card), dark's `#4ADE99`.

Not in question: the ring, the type, the grounds and inks, the standing and outcome hues.

**Run:** design page › **Button colour prototype**, or `macropilot://prototype/button-colour?variant=B&heading=icon&placement=inside`. `variant` is `A` to `F`; `heading` is `plain` | `icon` | `hue`; `placement` is `above` | `inside`; `green` is `today` | `bright` | `icon`.

**Variants (button colour):**
- **A — ink**, today's buttons, as the control.
- **B — avocado green**, the app icon's ground, `#00C16A`, with a dark label. Light: the outline and its words darken to `#007A45` to reach 4.5:1 on a card. Judge it beside the ring's `within` green, which it is not.
- **C — pit orange**, the avocado's pit, `#F7931E`, with a dark label, the nearest to Strava's orange the icon gives. Light: the outline and its words darken to `#A85600`. Judge it beside `slightly-over`'s amber.
- **D — outline navy**, the icon's outline, `#0B3150` with a white label in light; in dark a light blue, `#8DB8E8`, with a dark label, since navy disappears on the dark ground.

- **E — indigo**, `#4F46E5` with a white label in light, `#A5B4FC` with a dark label in dark: the one hue far from every standing and outcome colour, and cool beside the pine.
- **F — avocado lime**, the fruit's flesh, `#C5E063` with a dark label in both; in light the outline and its words darken to `#5A7300`, and the fill is 1.4:1 on the ground. Yellow-green, against `within`'s blue-green.
- Coral, the icon's cheeks, was left out: it reads as `over`.

Measured, label on fill: B 7.2:1, C 7.9:1, D 13.4:1 (light) and 8.1:1 (dark), E 6.3:1 and 8.6:1, F 11.0:1. A green or orange fill on the light ground is 2.2:1 to 2.3:1, under the 3:1 a control's edge needs; its label still says what it is.

**Light green (the ring's arcs; dark keeps `#4ADE99` throughout):** **today**, `#2E7D5B`, 5.0:1 on a card; **brighter**, `#00A862`, 3.1:1, which clears the 3:1 a graphic needs but not the 4.5:1 of words, so *Within your budget* and any green words keep a darker green; **icon green**, `#00C16A`, 2.4:1, under even a graphic's floor. The verdict words stay `within` in all three.

**The floating bar:** the variant; the heading's icon (**No icon**, **Icon, ink-mid**, **Icon, in the hue** of the chosen variant); where the heading stands (**above the card**, today's, or **inside the card**, as its first row); and the light green. It opens with an icon in `ink-mid`, inside the card.

**Settled while grilling:** nothing; these came as requests. The candidate colours are `try-*` tokens in `design-tokens.js`, marked throwaway.

**Verdict (29 November 2026, on the iPhone in dark):** **F, avocado lime** buttons; each heading with an **icon in the button's hue**; the heading **inside its card**, as its first row; and, in light, the ring's arcs in the **icon green**, `#00C16A`, with the verdict's words kept in today's `#2E7D5B` as the prototype showed them. Light looked at the same day: the lime as it is (*"Looks ok to me"*), though its fill is 1.4:1 on the ground; and the icon green chosen over the brighter (*"make the green 2 4 1"*), though at 2.4:1 it is under the 3:1 a graphic needs. Every verdict is also words, so the arc is never the only sign.

**Teardown:** `app/prototype/button-colour.tsx`, this section (and `app/prototype/` with `exempt.sh off` once empty), the link in `app/design.tsx`, and the `try-*` tokens in `design-tokens.js` not carried by the verdict.

# PROTOTYPE — the Log page as a sheet, opened by Today's round + (throwaway)

**Question:** how Log opens once it is no longer a tab. The user, 28 November 2026 (#6): *the Log page becomes a modal, opened as Log weight is, and Today gets a round + at the top right that opens it* (Apple Health's Weight screen). Open here: what the sheet opens on, and where a logged entry is told. Not in question: the + itself (top right, the system's round glass button on iOS, an action in Android's top app bar), the foods list and its rows, the grams and estimate forms.
**Run:** design page › **Log sheet prototype**, or `macropilot://prototype/log-modal?variant=A` (`A` | `B`). Press the + at the top right.
**Variants:** **A — the Log page**: the sheet opens on Log as it is today, *Log an estimate instead* and *All foods*. **B — a choice first**: the sheet opens on three ways to log, *A weighed food*, *An estimate* and *Your weight*, as Health's *Add Data* does; *A weighed food* goes on to the foods. Weight moves under the + too in B.
**The floating bar:** the variant, and what pressing a food does (here it stands for the grams form being saved): **back to Today**, the sheet closing and Today saying *Logged: Rolled oats* at its top, as Health's sheets close on *Add*; or **stay in the sheet**, the *Logged* line at the sheet's top, as Log does today.
**The search field** above the foods, under the sheet's bar and outside what scrolls, filters by name as it is typed: the user, 29 November 2026, *we need to make sure the add food modal can accommodate the future search bar*. It is there to show the room it takes; search itself is a later epic's.
**Settled while grilling:** the Log tab goes once the + opens Log, leaving Today, Foods and Profile (to confirm with the user). The two iOS faults on #6 (a form's button under the keyboard in a sheet, and the *Logged* line under the bar) are the build's to fix, not the prototype's. The sheet's X here is Android's; iOS's built sheet takes the system's glass X as every form does.
**Verdict (29 November 2026, in part):** the + is the system's own round **Liquid Glass** button on iOS (the user: *I prefer the Liquid Glass look for the add button*), drawn from the header's items as iOS 26 draws a bar button; on Android, an action in Material's top app bar. **A, the Log page**; and a logged entry **stays in the sheet**, told by the *Logged* line at its top, *as the user might want to add multiple entries, like what they eat for breakfast*. And **the Log tab goes**, leaving Today, Foods and Profile (Review to come).
**Teardown:** `app/prototype/log-modal.tsx`, this section, and its link in `app/design.tsx`.
