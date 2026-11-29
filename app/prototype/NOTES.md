# PROTOTYPE — button colour and section headings (throwaway)

**Question:** three things the user asked for on 29 November 2026, each against DESIGN.md as it stands:
1. **A button's colour.** The user: *"Buttons should have the same color as the existing app like Strava has orange buttons"*. DESIGN.md (*Controls*) has a primary button filled in `ink` and a secondary one outlined in `ink`, with no hue, and keeps hue for where a day stands (`within`, `slightly-over`, `over`) and how something fared (`valid`, `fault`).
2. **An icon on each section heading.** The user: *"I want headings to have icons"*.
3. **The heading inside its card**, not above it. The user: *"I'm not a fan of the eyebrows. I prefer to have the header inside the panel"*, with a screenshot of cards whose first row is an icon and a title.

Not in question: the ring, the type, the grounds and inks, the standing and outcome hues.

**Run:** design page › **Button colour prototype**, or `macropilot://prototype/button-colour?variant=B&heading=icon&placement=inside`. `variant` is `A` | `B` | `C` | `D`; `heading` is `plain` | `icon` | `hue`; `placement` is `above` | `inside`.

**Variants (button colour):**
- **A — ink**, today's buttons, as the control.
- **B — avocado green**, the app icon's ground, `#00C16A`, with a dark label. Light: the outline and its words darken to `#007A45` to reach 4.5:1 on a card. Judge it beside the ring's `within` green, which it is not.
- **C — pit orange**, the avocado's pit, `#F7931E`, with a dark label, the nearest to Strava's orange the icon gives. Light: the outline and its words darken to `#A85600`. Judge it beside `slightly-over`'s amber.
- **D — outline navy**, the icon's outline, `#0B3150` with a white label in light; in dark a light blue, `#8DB8E8`, with a dark label, since navy disappears on the dark ground.

Measured, label on fill: B 7.2:1, C 7.9:1, D 13.4:1 (light) and 8.1:1 (dark). A green or orange fill on the light ground is 2.2:1 to 2.3:1, under the 3:1 a control's edge needs; its label still says what it is.

**The floating bar:** the variant; the heading's icon (**No icon**, **Icon, ink-mid**, **Icon, in the hue** of the chosen variant); and where the heading stands (**above the card**, today's, or **inside the card**, as its first row). It opens with an icon in `ink-mid`, inside the card.

**Settled while grilling:** nothing; these came as requests. The candidate colours are `try-*` tokens in `design-tokens.js`, marked throwaway.

**Verdict (<date>):**

**Teardown:** `app/prototype/button-colour.tsx`, this section (and `app/prototype/` with `exempt.sh off` once empty), the link in `app/design.tsx`, and the `try-*` tokens in `design-tokens.js` not carried by the verdict.
