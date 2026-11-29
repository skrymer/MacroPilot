# The app is built and tested for a defined range of users, and turns no one away

MacroPilot may have many users once it is in the App Store. Until now, *who meets a state* was judged afresh at every gate. #180's sign-off (PR #190) spent four code-review rounds and eight Stryker runs on states that only a tiny elderly body or impossible details reach: maintenance under 1055 kcal, or 0 kcal or less. The rule since 29 November 2026 is that only what breaks is fixed, and that an edge no real user reaches is filed `priority: low`. That rule needs a written answer to *who is a real user*. The user settled it on 29 November 2026 (#188).

## The decision

**The Intended User** is the person the app is built and tested for:

| | Range |
|---|---|
| Age | 18 to 80 |
| Sex | male or female, the two the **Profile** has |
| Height | 140 to 230 cm |
| Body | BMI 18.5 to 45: from 36 kg at 140 cm to 238 kg at 230 cm |
| Purpose | losing weight to a **Goal**, then holding that weight |

Across these ranges the formula seed (ADR 0012) gives a maintenance of **948 kcal** (a woman of 80, 140 cm, BMI 18.5) to **5226 kcal** (a man of 18, 230 cm, BMI 45).

**It decides what is tested, not who may use the app.** Nobody is refused or warned for being outside it. The forms keep their sanity bounds (a **Weigh-in** of 20 to 400 kg, height under 300 cm, a birth date at most 120 years back): those catch slips, not people.

**It is what the gates judge reachability against.** A state, or a fault, that only a person outside the Intended User meets, and that crashes nothing, corrupts no stored figure and leaves no screen without a way on, is filed `priority: low` and is not built, fixed or re-gated. A grill names an Intended User who meets each state it specifies; feature-sign-off's code-review triage and the break-it tester name one before a fault is fixed.

## Why

- **Test scope, not eligibility.** Turning people away needs a refusal screen, its words, and a medical claim that App Store review would read. None of it serves the app before parity, and a person outside the ranges still gets the same sums.
- **Adults only.** The formula seed (Mifflin-St Jeor) and the 1000 kcal floor are adult rules; a child's energy needs are not.
- **140 to 230 cm** covers nearly every adult. The top was raised from a first suggestion of 210 cm at the user's word.
- **BMI 18.5 to 45.** The bottom is the edge of a healthy weight, and is where a Goal ends for the smallest user. The top covers the obese people who are most of those losing weight; above 45 is mostly a supervised, clinical diet.
- **Lose, then hold.** There is no gain Goal. Reaching a Goal and maintenance afterwards are epic 3's (#7).

## Consequences

- **The Budget Floor (ADR 0013) stays at 1000 kcal and is reachable.** The smallest Intended Users seed under 1055 kcal: a woman of 80 at 140 cm has no room for a Goal below 44 kg, and her Goal may run to 36 kg. So the no-room path and the **Reduced Deficit** are tested states.
- **#180's edges, re-judged.** Maintenance of 0 or less is outside, so #185 and #187 stay `priority: low`. #186 (*Change goal* refuses every rate) and #189 (the no-room words show 1055 kcal for 1054.55) are met by a small Intended User of 80, but neither crashes, corrupts a stored figure or leaves a screen without a way on, so they stay `priority: low` too.
- **Safety for an App Store audience is deferred** until before the first submission: refusing a Goal whose target weight is under BMI 18.5 (#192), and a not-medical-advice line with the excluded groups (under 18s, pregnancy, eating disorders, medical conditions that change energy needs) in the store listing (#193).
- **Changing a range changes what was tested.** Widening one makes `priority: low` issues in the new range genuine again; they are re-triaged when it happens.
