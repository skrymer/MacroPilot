import { defineConfig, enforceTdd } from '@nizos/probity';

import { changedCommittedTests } from './.claude/hooks/committed-tests.mjs';

/**
 * TDD enforcement, applied to the code and nowhere else.
 *
 * The `files` globs are a positive list on purpose. An exclusion list would have
 * to keep pace with every generated artefact the build learns to emit — `.expo/`,
 * `expo-env.d.ts`, the `ios/` tree a prebuild drops — and the first one it missed
 * would put a model call in front of a write nothing can drive test-first. Naming
 * the two source trees instead leaves `CONTEXT.md`, the ADRs
 * and every generated file outside the rule by construction.
 *
 * The lint rules and `eslint.config.js` are named too. They make the design system and the
 * platform rules mechanical, and a rule that wrongly stays silent, or a config
 * block that replaces another, weakens every screen at once — that is logic.
 *
 * Test files sit inside the globs deliberately. Writing the failing test is the
 * red step, and the rule has to see it to judge the green that follows.
 *
 * `app/design.tsx` is the one negation, and it is a carve-out rather than a
 * leak in the positive list. The page is the living design reference: it
 * renders every token and type ramp so the direction can be checked on a real
 * screen, and its check is a person looking at it. There is no
 * failing test to write before moving a swatch, so enforcing test-first there
 * would put a model call in front of every edit and refuse them all. It renders
 * no data and makes no judgement, so nothing behind the exclusion is
 * logic the domain core should have owned — the day it grows either, it stops
 * being the design page and the negation comes out.
 *
 * `fastPath` stays off. Probity's language registry recognises `.ts` and `.tsx`, so
 * a fast path would return a deterministic pass whenever a write adds exactly one
 * new test node, which is exactly the green->red boundary where the validator checks
 * whether the prior green left a refactor unmade.
 *
 * `maxContentChars` stays at its default, since Jest reports a failure in a few
 * lines. Raise it the first time a verdict reads as though it judged a truncated
 * transcript.
 *
 * `maxEvents` is raised to 20. The validator sees only the last `maxEvents` tool
 * calls, so a red run has to stay inside that window, not merely have happened.
 * Every Read, Grep and subagent report takes a slot, and once the red run is pushed
 * out the validator refuses a legitimate red and then the green too. Twenty gives
 * about one TDD cycle of interleaved reads as headroom. Not higher: a crowded
 * prompt risks the model missing recent events, which fails as a false pass.
 *
 * The validator judges "was there a genuine failing test?" from the session
 * transcript, so a test run has to reach it with its failure text intact.
 * Anything that filters the agent's command output — piping `npm test` through
 * `tail`, or `--silent` on a run whose red is the evidence — silently degrades
 * every verdict that follows.
 *
 * Refactors go through the refactor window (`.claude/hooks/refactor.mjs`), not the validator. The
 * validator sees 20 events and one file, so it refuses refactors it cannot see are ones: an
 * extraction into a new file, an existing component swapped in. The window opens on the covering
 * tests run green with no test changed, lets production writes in that checkout through probity.sh
 * unjudged for 30 minutes, tests excepted, and closes on the same tests, `tsc` and ESLint, rolling
 * the source back if any fails. REFACTOR_RULE below stays for a refactor made without the window.
 */
/**
 * The default rule that gates production code on an observed failing test is
 * worded loosely enough that the validator applies it to the write adding the
 * test, and refuses a red step for not having failed before it exists
 * (nizos/probity#51). This is the wording of the upstream fix, nizos/probity#52;
 * drop it once a release ships that fix. If the text it
 * replaces is gone, the defaults pass through unchanged.
 */
const OBSERVED_FAILURE_RULE = {
  loose: `  - A test added to drive new behavior must be observed failing for
    the right reason (an assertion, not a syntax or import error) in
    a prior test run before production code may be written to satisfy
    it.`,
  scoped: `  - Production code that satisfies a new test may not be written until
    that test has been observed failing for the right reason (an
    assertion, not a syntax or import error) in a prior test run. This
    gates the production write, never the write that adds the test: a
    test cannot fail before it exists, so "no failing run yet" is never
    a reason to block adding one.`,
};

function scopeObservedFailureToProductionWrites(defaults: string) {
  return defaults.replace(OBSERVED_FAILURE_RULE.loose, OBSERVED_FAILURE_RULE.scoped);
}

/**
 * Jest sees no pixels and lint refuses asserting styles, so a change to them has no failing test to
 * show (ADR 0001). The limits keep that narrow.
 */
const PIXELS_RULE = `### A change only the pixels can show

This takes precedence over the red and green rules above, for a production write of which all of
these hold. It then needs no failing test:

  - Its only effect is what is drawn: a colour, a decoration, an appearance, a platform component's
    own drawing, a render or remount made only to draw it again, or
    the space between things or inside one (a padding, a margin, a gap).
    A sign beside words that already say what it says (a chevron, a warning sign, a tick, an empty
    state's sign) is a decoration: measured like a colour, as its token's pixels where it is drawn.
    The space inside what is pressed is this only where
    its touch target is measured too, and is made no smaller.
    A label sized to a measure of the system's face and drawn in a wider one is repaired by
    a text's own width or stretch in its container, and that is this too, where the fault is
    the label clipped or broken onto a line that is not shown, measured as its drawn bounds or line
    count against its words before the write, and whole once the write has been made. It changes
    no touch target and nothing that can be pressed.
  - It leaves alone a value, a word, a role, a label, navigation, state or a computation, and
    a size, a touch target, what is shown or what can be pressed. A target that only grows, by the
    space inside it, is left alone. So is one that only grows by a minimum height raised to a token
    DESIGN.md names, its height measured as a fault against the token before the write and again after.
  - The session shows, before the write, the fault on the emulator, as
    a pixel measurement in a command's output. For space that is the gap in pixels,
    which is measured again once the write has been made.
  - It is the least that could repair that fault, and the tests of the file pass.

Anything else in the same write is judged by the rules above.`;

/**
 * Jest has no keyboard and no focus, presents and scrolls no page, and lint refuses asserting the props that ask
 * for them, so they have no failing test to show either (ADR 0001).
 */
const DEVICE_RULE = `### A change only the device can show

This takes precedence over the red and green rules above, for a production write of which all of
these hold. It then needs no failing test:

  - Its only effect is what takes focus as a page opens, whether the keyboard is up, whether the keyboard covers a control,
    how the platform presents a page (full height, a sheet, its detents), or where a page is
    scrolled to. Scrolling what is already on a page into view is this, and not a change to what is
    shown. Bringing a covered control out from under the keyboard is this, and not a change to what
    can be pressed: the control was always meant to be reached.
  - It leaves alone a value, a word, a role, a label, where a press leads, stored data, a computation,
    and anything drawn.
  - The session shows, before the write, the fault on the emulator, as a measurement in a command's
    output: whether the keyboard is shown, what has focus, or where an element stands. A measurement
    after agent-device has pressed or filled is of its headless keyboard and is not one.
    Whether the keyboard covers a control is the control's bounds from the screen's hierarchy against
    the keyboard's frame from \`dumpsys window\`, with the real keyboard up. A flow cannot show it:
    a covered control stays in the hierarchy, so a flow finds it visible either way.
    How iOS presents a page, which the Android emulator cannot show, needs instead the user's word
    for that page, quoted in the session with its date and where it is recorded.
  - It is the least that could repair that fault, and the tests of the file pass.

Anything else in the same write is judged by the rules above.`;

/**
 * What Jest cannot drive (a gesture, what the system draws) is tested by a Maestro flow on the emulator,
 * and its failing run is the red (ADR 0011).
 */
const FLOW_RULE = `### Behaviour Jest cannot drive

For a production write whose behaviour Jest cannot drive (a gesture such as a swipe, what the system
draws such as a page's title or its question, how a page is presented, focus and the keyboard as a
page opens, where a page is scrolled to, a cold start or a link), a failing run of a flow under e2e/,
printed by \`agent-device test\` in the session before the write, is the observed failing test, and
the same flow passing after it is the green. The flow must fail for the behaviour the write adds, on
an assertion of what is on the screen, and the write is the least that makes it pass. Anything Jest
can drive keeps its Jest test.`;

/**
 * The validator sees the recent session, the file's current content and the pending write, and no
 * other file. A helper moved into a new file therefore looks like behaviour that "appears nowhere
 * else", and is refused as net new, though the defaults allow the extraction. This names what shows
 * the code already exists. Code only a flow exercises (Android's form X, which Jest's iOS never
 * renders) has the flow as its covering test.
 */
const REFACTOR_RULE = `### A refactor that moves code

A write that moves existing code into another file, or makes a file use code moved so, is a refactor
under green and needs no failing test, when all of these hold:

  - The code it moves is in a file read in the session before the write, or in that file's own
    current content, so the behaviour is seen to exist already.
  - The tests that cover that code were run in the session before the write and passed. Where Jest
    does not render the code, a flow under e2e/ counts as those tests, run green by
    \`agent-device test\`.
  - It preserves what the code does. Anything else in the same write is judged by the rules above.`;

/**
 * A table of cases is one test node, and `one-new-test.mjs` counts it once, but the validator read its
 * rows as several new tests: on #394 five rows were written one write at a time to get past it (the
 * user's word, 9 December 2026).
 */
const TABLE_RULE = `### A new table of cases

A write that adds one \`it.each\` or \`test.each\` table, and no other new test, adds one test,
however many rows it has, when every row pins the same behaviour with only its values changed.
Its observed failure is the run of the table, failing, before the production write. A table
whose rows pin different behaviours is that many new tests, judged as such.`;

/**
 * The defaults ask that a test fail before its green, never that it pin what it says. On #486 four
 * screen tests passed that bar and pinned less: a name's label no assertion read, a state asserted
 * with its alternative left unasserted, and a no-break space the default normalizer folded away (that
 * last is `testing/seen-nbsp`'s; the user's word, 11 December 2026: "make sure that tests are relevant
 * and test what they are meant to"). A name is held too: on #492 a test was named for the *about* it
 * left out, and the user said "rename it and make sure that test names makes sense going forward" (12
 * December 2026), then "keep them" for the names that say an unknown is never a zero.
 */
const PINS_WHAT_IT_CLAIMS_RULE = `### A test that pins what it claims

For a write that adds a test, or adds an assertion to one, refuse it, saying which of these it shows:

  - Its assertions pin less than its name or its then comment says: a label, a word, a figure or a
    state the name or the comment claims that no assertion reads.
  - It asserts one state of a screen or component whose source, read in the session or in the file's
    own content, shows that state as one branch of a condition with others (a placeholder or the
    thing it stands for, one count or another), and asserts none of the others absent. Asserting
    the alternatives absent (\`queryBy…\` and \`.not.toBeOnTheScreen()\`) answers it. Where no such
    source is in the session, this is not judged.
  - Its expected value is worked out the way the code under test works it out (a helper or a
    formula it shares). A literal worked out by hand or from the reference, written in the then
    comment, is what this asks for, and is never refused under it.
  - Its name does not state the behaviour it pins, positively: it ends in
    a tail naming one output it excludes (", never about", ", never Discard this ingredient?"), or
    it carries an issue number ("(#394)"). The alternatives a state excludes are asserted absent in the test, not listed in its
    name. A name saying an unknown is never a zero ("never 0 kcal", "never a bar of 0") is not this:
    that one stands.

Anything else in the write is judged by the rules above.`;

/**
 * The defaults let a test be deleted or restructured freely, so on their own they would pass an
 * assertion loosened or removed to turn a failing run green. test-guard.sh hands every change to a
 * committed test in these files here, and this is the rule that judges it: a test follows a decided
 * change of behaviour, and never only the code.
 */
const CHANGED_TEST_RULE = `### A change to an existing test

This takes precedence over the rules above that allow deleting, reorganizing or restructuring tests,
for a write that changes what an existing test asserts, the values it is given, or its name, or
that removes a test. Adding a new test, or scaffolding (imports, helpers, fixtures) that leaves
every assertion as it was, is not this.

Allow it only when all of these hold:

  - The session shows, before the write, a record of a decision that the behaviour the test pins
    changes: a spec read or written in the session that states the new behaviour (an issue's body
    shown by \`gh issue view\`, CONTEXT.md, an ADR, DESIGN.md). A change to the production code
    alone, or a test run failing on it, is not a decision: it is what a test exists to catch.
  - The changed test pins the new behaviour, as decided, no more loosely than it pinned the old: no
    assertion is dropped, widened (an exact value to a range, a matcher to one that accepts more, an
    \`expect\` to a \`not\` or a skip) or left out except where the decision removes that behaviour.
  - A rename is one such a record decides (a term CONTEXT.md or the issue gives), and it leaves what
    the test asserts as it was.

Refuse it otherwise, saying which of these the session does not show. A test removed because the
behaviour it pins was decided away is allowed on the same terms.

### A test made stricter

This takes precedence over the rule above, which then does not apply. A write that only makes an
existing test stricter needs no record of a decision:
a case or an assertion added to an existing test, or a matcher made exact (a range to an exact
value, a partial match to a whole one), where
nothing in the write drops, widens or skips an assertion, or changes a value the test is given or
its name. Anything else in the same write is judged by the rule above.`;

/**
 * Said in place of CHANGED_TEST_RULE when a write to a test file changes no test as committed: the
 * validator sees the file on disk, not HEAD, so a test written minutes before reads to it as an
 * existing one (on #223 three corrections of a red not yet committed were refused so; #254).
 */
const UNCOMMITTED_TEST_NOTE = `### A test not yet committed

This write changes no committed test: every test it changes or removes was written since the last
commit, and is the author's to correct under the rules above.`;

function testFirstRules(changeToTests: string) {
  return (defaults: string) =>
    [
      scopeObservedFailureToProductionWrites(defaults),
      PIXELS_RULE,
      DEVICE_RULE,
      FLOW_RULE,
      REFACTOR_RULE,
      TABLE_RULE,
      PINS_WHAT_IT_CLAIMS_RULE,
      changeToTests,
    ].join('\n\n');
}

const judgeCommittedTests = enforceTdd({
  maxEvents: 20,
  instructions: testFirstRules(CHANGED_TEST_RULE),
});
const judgeUncommittedTests = enforceTdd({
  maxEvents: 20,
  instructions: testFirstRules(UNCOMMITTED_TEST_NOTE),
});

/** Test-first, with a change to a test held to a decision only when the test is committed. */
const testFirst: ReturnType<typeof enforceTdd> = (action, ctx) =>
  action.kind === 'write' &&
  /\.test\.tsx?$/.test(action.path) &&
  changedCommittedTests(action.path, action.content).length === 0
    ? judgeUncommittedTests(action, ctx)
    : judgeCommittedTests(action, ctx);

export default defineConfig({
  rules: [
    {
      files: [
        'src/**/*.{ts,tsx}',
        'app/**/*.{ts,tsx}',
        'eslint-rules/**/*.{js,ts}',
        'eslint.config.js',
        '!app/design.tsx',
        '!app/prototype/**',
      ],
      rules: [testFirst],
    },
  ],
});
