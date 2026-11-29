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
