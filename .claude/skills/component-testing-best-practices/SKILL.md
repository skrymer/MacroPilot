---
name: component-testing-best-practices
description: React Native component and screen testing conventions using @testing-library/react-native under jest-expo, following the Testing Library guiding principles and React Native's testing guide. Covers query priority, interactions, driving the app's ports, what the testing/perceivable-only lint rule refuses, and the anti-patterns. Use when writing or editing component or screen tests (*.test.tsx), when a testing/perceivable-only error fires, or when deciding how to query, render or interact with a component under test.
---

# Component testing best practices

Jest component and screen tests for the React Native app. The walk-through on a device is a separate concern — see the `verify` skill.

## Guiding principle

> The more your tests resemble the way your software is used, the more
> confidence they can give you.
> — <https://testing-library.com/docs/guiding-principles>

Test observable behaviour through the accessibility tree, never implementation details. A good test survives any refactor that doesn't change what the user sees or does. [React Native's testing guide](https://reactnative.dev/docs/testing-overview) says the same: test "from the user perspective", avoid "making assertions on component props or state" and testID queries, and "prefer explicit expectations" over snapshots.

**A component test runs in Node and sees no platform code.** Colour, the ground, safe areas and clipping at Larger Text are not observable here, and asserting the styles that produce them is the implementation detail this skill refuses. How a screen looks is `/verify`'s ([`0001`](../../../docs/adr/0001-a-unit-owes-its-own-test-when-it-owns-something.md) records why).

## Quick start

```tsx
it('names the day on the phone, not in UTC', async () => {
  // Given a phone two hours ahead of UTC, at 23:30 UTC
  const clock = new ScriptedClock();
  clock.setUtcOffset(120);
  clock.advance(Date.UTC(2026, 10, 24, 23, 30));

  // When the day screen opens
  await render(
    <ClockProvider clock={clock}>
      <Day />
    </ClockProvider>,
  );

  // Then it is already the 25th there
  expect(screen.getByRole('header', { name: 'Wednesday 25 November' })).toBeOnTheScreen();
});
```

**`render` is async and must be awaited.** RNTL 14 made it so, and an unawaited
call fails in a way that names the wrong thing: `screen` stays unbound and the
next query throws `render function has not been called`, which reads as a
missing render rather than a missing `await`. `testing/awaited-render` refuses a
`render` or `renderRouter` left standing alone (on #286 that error was taken for a red).

**A label found by `*ByLabelText` may not be heard.** Android exposes only what is
`accessible` or scrolls, so a group's label on a plain View passes the query and
reaches no screen reader. Its red is the flow's `assertVisible` (rn-dev, *Test
strategy*; #285's *Filter by tag*).

A screen reads its ports through their hooks (`useClock()`), and a test hands in the fake through the provider. **A screen that cannot be handed a fake is one that can only be tested on a phone.**

## Query priority

Find elements the way a user or assistive technology would:

1. `getByRole` with `{ name }` — buttons, headings, switches
2. `getByLabelText` — anything carrying an `accessibilityLabel`
3. `getByText` — non-interactive content

No `getByTestId`: an element no user and no screen reader can find is one the test should not be finding either, and the lint rule refuses it. If nothing above can address an element, it needs a role or a label, which VoiceOver wants anyway.

`getBy*` throws when absent; `queryBy*` returns `null` (for "is not there" assertions); `findBy*` is async (to wait for something to appear). Scope with `within(...)` rather than reaching for test IDs.

## Interactions

Drive interaction with `userEvent`, not `fireEvent` — it reproduces real behaviour including press timing. Call `userEvent.setup()` once per test and `await` every interaction.

**Two presses before one re-render cannot be staged here.** `Promise.all` of two `user.press` calls overlaps RNTL's `act`, and the screen loses both whatever the code does: on #302 a control against the code before the change failed the same way. Such a race is settled on the emulator (`drive-emulator`), the code before the change served from a second Metro as the control; a press that starts a port's call is pinned at the port's own test instead (rn-dev, *Test strategy*: on #323 `CameraScanner.test.ts` pins a scan asked for twice).

**`renderRouter` runs on Jest's fake timers**: expo-router's testing library calls `jest.useFakeTimers()`. A timer is moved on with `await act(async () => jest.advanceTimersByTime(ms))`; a wait in real time hangs, and its timeout is not a red (on #323 three runs timed out before this was found).

**Where a jest-expo mock differs from the native component, a role or label is read on the device before it is claimed.** On #325 the spinner's progress-bar role went onto a wrapping View because the mocked `ActivityIndicator` showed none, and what Android exposes was never read (nothing could hold the lookup open). Read it from `ad snapshot`, or put it under *Needs a phone*.

## Driving the ports

- **Time.** Move `ScriptedClock` on by hand: `advance` runs each scheduled call at the time it was due, and `setUtcOffset` puts the phone outside UTC. Never depend on real elapsed time, and wrap an `advance` that changes the screen in `act`.
- **Storage.** Hand the screen the in-memory fake of its store. To prove something persists, unmount and render again over the same fake, rather than asserting on a log of calls. **Such a test, and one whose given sets off a write the screen makes by itself (Today's catch-up), goes in a file of its own, or stands last in its file**: it leaves the router's work running, and the failures (*You seem to have overlapping act() calls*) land on the tests after it, never on it. On #220 this cost three moves, three probity refusals and a failed push (`closed.test.tsx`, `closed-next.test.tsx`, `seed-parts.test.tsx`); its cause is not yet found.
- **A store that fails.** The fake can be made unreadable or unwritable, and every screen over a store has both cases: one that cannot be read claims nothing (never an empty day, never a zero), and one that cannot be written keeps what was typed. Assert that no promise rejection went unhandled.
- **One set of providers.** Screens render through a shared test wrapper holding the providers the root layout gives them, each with a quiet default, so a test names only what it is about. A `useX()` hook with no provider refuses, and has a test saying so.
- **Never `await` a fixed delay.** Use `findBy*`, which retries.

## Conventions

- Co-locate: `app/day.tsx` → `app/day.test.tsx`.
- **The words a test expects are copied, never guessed**: from a test that already finds that row, or from the code that words it (`shownName.ts` puts a name in sentence case, so *Broccoli (Coles)* is heard as *Broccoli (coles)*), and the data the query also matches is read first (the catalog's other rows). On #557 five red runs failed their control on guessed words before a line was written.
- One behaviour per test, and **its name states the behaviour it pins, positively**: what the user has or sees, never a tail naming one output it excludes (*…, never about*), and never an issue number (the user's word, 12 December 2026: "make sure that test names makes sense going forward"). The alternatives a state excludes are asserted absent in the test, not listed in its name. The one exception is the unknown that is never a zero, kept in a name because it is this repo's standing trap (*shows nothing, never 0 kcal*; *never a bar of 0*: the user's "keep them", the same day). probity's *A test that pins what it claims* refuses a new test named otherwise.
- Every test runs on its own: no test depends on another having run first.
- Assert on what the user perceives — visible text, roles, accessible state.
- **Assert the unknowns.** For every test that a figure renders, a sibling asserts it is *absent* when the domain cannot compute it. A food with no protein figure is the standing example: a stated unknown, never `0 g` and never a dash. A known zero gets its own test, and is shown.
- For mutually-exclusive states, assert the alternatives are absent (`queryBy*` + `.not.toBeOnTheScreen()`). A positive-only check still passes if a regression renders "nothing logged" beside a total. **An absence query names the whole line as the code words it, or a regex**: a string matches whole text only, so `queryByText('Could not add food')` never finds *Could not add food. What you typed is still here.*, and the check can never fail (on #599 code review found it, costing three simplify rounds and three code reviews).
- **A route change made on a scan's read is tested with the scanner page over Add food** (`app/scanner.test.tsx`'s `openScanner`). `ScriptedScanner.read()` delivers the read with Add food focused, while on the phone the scanner page stays focused for 600 ms after it, so `router.setParams` passed `add-food-common.test.tsx` and reached the scanner's route on the device (on #599 every save was refused; the fix took code-review rounds 2 to 7 and simplify rounds 7 to 15).
- Never assert on styles, component internals, or props passed to a child.
- **A route stubbed in a screen test proves only that it opens.** When a button opens another screen in a state that screen was never opened in before (a reached Goal, Maintenance Mode), that screen's own test file gets a case from that state that completes its way on (a save). On #223 *Set a lower goal* opened the goal form prefilled with the reached target, which the form refused; `reached.test` stubbed the form (`goal: () => <Text>The goal form</Text>`), so only break-it found it.
- **Order is read within each row (`within(row)`), never by a pattern over the screen, and no two figures in a fixture share a value.** On #223 `/^8[36]\.0\skg$/` meant to read two targets in order also matched a start weight of 86.0 beside them, and probity refused three corrections.
- **A no-break space is seen only with `normalizer: (text) => text`**: the default normalizer folds it into a space, so a test of a figure joined to its unit passes either way. Write it in a test as `String.fromCharCode(0xa0)` (rn-dev, *Gotchas*: the no-break space and the Edit tool).
- Run the suite after writing; proceed only when green.

## Enforced by lint

`testing/perceivable-only` (`eslint-rules/perceivable-only.js`), `testing/awaited-render` (`eslint-rules/awaited-render.js`) and `testing/seen-nbsp` (`eslint-rules/seen-nbsp.js`) run on every `*.test.tsx` under `app/` and `src/`, and the `PostToolUse` hook reports them on the edit that introduced the problem. Fix the test, never the rule.

Three more checks hold a test to what it claims, beside the lint (the user's word, 11 December 2026, after #486's screen tests broke this skill's rules):
- **`testing-skill.mjs`**, run by `probity.sh`, refuses a write to a `*.test.tsx` under `app/` or `src/` until this skill has been loaded since the last compaction.
- **Probity's *A test that pins what it claims*** (`probity.config.ts`) refuses a new test whose assertions pin less than its name, that leaves a branch's other state unasserted, or whose figure is the code's own sum.
- **`mutant-red.sh`** refuses a red that fails on a line the change did not add.

| Refused | Why | Instead |
| --- | --- | --- |
| `el.props.…`, `toHaveProp('className')` | A prop is an implementation detail | Text, role, label |
| `toHaveStyle` | Jest cannot see how the platform draws it | `/verify` |
| `toMatchSnapshot`, `toMatchInlineSnapshot` | Whatever rendered is frozen as correct | An explicit expectation |
| `*ByTestId` | Invisible to the user and to VoiceOver | Role, label or text |
| `UNSAFE_*`, `screen.root` | The component tree, not the screen | Role, label or text |
| `fireEvent` | Skips what a real press does | `await user.press(el)` |
| `react-test-renderer` | Deprecated | `@testing-library/react-native` |
| `render(…)`, `renderRouter(…)` standing alone | Async: the next query throws *render function has not been called* | `await render(…)` |
| A no-break space in a `*ByText` or `*ByLabelText` query with no `normalizer` | The default normalizer folds it into a space, so the query passes either way | `{ normalizer: (text) => text }` |

**`toHaveProp` stays allowed for what the system reads on the user's behalf:** `accessibility*`, `aria-*`, `role`, and `maxFontSizeMultiplier`, which iOS reads for Larger Text ([`0007`](../../../docs/adr/0007-figures-are-fixed-size-and-text-scales-to-double.md)). These are the "accessibility helpers" the React Native guide prefers.

## Anti-patterns

| Avoid | Use instead |
| --- | --- |
| Mocking `expo-sqlite` in a screen test | Hand the screen an in-memory store through its provider |
| `await new Promise(r => setTimeout(r, 500))` | `findBy*`, or advance fake timers, always on under `renderRouter` (*Interactions*) |
| Reaching for a maths boundary case through a render | Test it in `src/domain/`, where it lives |

The last row is the one most likely to be violated under pressure. If a screen test is driving a boundary case in the arithmetic, the arithmetic is being tested in the wrong place — see [`0001`](../../../docs/adr/0001-a-unit-owes-its-own-test-when-it-owns-something.md).
