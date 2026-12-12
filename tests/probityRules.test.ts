import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const CONFIG = pathToFileURL(path.join(__dirname, '../probity.config.ts')).href;

/** The environment without git's own variables, which would point a throwaway repo at the real one. */
const ISOLATED = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')),
);

/**
 * The prompt the validator is handed for a write, from the config's own rule with a stand-in for the
 * model. Node loads the config, as Jest will not.
 */
const prompt = (write = { path: 'src/a.ts', content: 'export const a = 1;' }) =>
  execFileSync(
    'node',
    [
      '--no-warnings',
      '--input-type=module',
      '-e',
      `import config from '${CONFIG}';
       const agent = { reason: async (text) => { console.log(text); return { kind: 'pass' }; } };
       const write = { kind: 'write', ...JSON.parse(process.env.WRITE) };
       await config.rules[0].rules[0](write, { agent });`,
    ],
    { encoding: 'utf8', env: { ...ISOLATED, WRITE: JSON.stringify(write) } },
  );

/** A test as `name` with `value` expected, in the shape of the app's tests. */
const aTest = (name: string, value: number) => `
it('${name}', () => {
  // Given nothing

  // When a is read
  const read = a;

  // Then it is the value
  expect(read).toBe(${value});
});
`;

const COMMITTED = `import { a } from './a';\n${aTest('is one', 1)}`;

/** A repo whose HEAD holds `src/a.test.ts` as COMMITTED, with a test added to it uncommitted. */
const repo = () => {
  const root = mkdtempSync(path.join(tmpdir(), 'probity-rules-'));
  const git = (...args: string[]) => execFileSync('git', args, { cwd: root, env: ISOLATED });
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 'a@b.c');
  git('config', 'user.name', 'a');
  mkdirSync(path.join(root, 'src'));
  writeFileSync(path.join(root, 'src/a.test.ts'), COMMITTED);
  git('add', '-A');
  git('commit', '-q', '-m', 'tests');
  writeFileSync(path.join(root, 'src/a.test.ts'), COMMITTED + aTest('is less than two', 1));
  return path.join(root, 'src/a.test.ts');
};

describe("probity's rules", () => {
  it('let a test be added before it has failed, and are otherwise the defaults', () => {
    // Given the config's rule

    // When it judges a write
    const told = prompt();

    // Then the validator has the defaults, reworded so that a red step is not refused for being red
    expect(told).toContain('## TDD rules');
    expect(told).not.toContain('A test added to drive new behavior must be observed failing');
    expect(told).toContain('never the write that adds the test');
  });

  it("let a change only the pixels can show be driven by its fault in a command's output", () => {
    // Given the config's rule

    // When it judges a write
    const told = prompt();

    // Then the exception is there, with what it outranks, its evidence and its limits
    expect(told).toContain('### A change only the pixels can show');
    expect(told).toContain('takes precedence over the red and green rules');
    expect(told).toContain("a pixel measurement in a command's output");
    expect(told).not.toContain('description of a screenshot');
    expect(told).toContain('a value, a word, a role, a label, navigation, state or a computation');
    expect(told).toContain('a size, a touch target, what is shown or what can be pressed');
  });

  it('let the space between things be driven so, and inside what is pressed where its target is no smaller', () => {
    // Given the config's rule

    // When it judges a write
    const told = prompt();

    // Then space is among what is drawn, measured like it, and no target is made smaller by it
    expect(told).toContain('the space between things or inside one (a padding, a margin, a gap)');
    expect(told).toContain('For space that is the gap in pixels,');
    expect(told).toContain('The space inside what is pressed is this only where');
    expect(told).toContain('its touch target is measured too, and is made no smaller');
  });

  it('let a control the keyboard covers be driven by its bounds against the keyboard’s frame', () => {
    // Given the config's rule

    // When it judges a write
    const told = prompt();

    // Then the device rule takes the measurement a flow cannot make, and a repair of it is not a
    // change to what can be pressed
    expect(told).toContain('whether the keyboard covers a control');
    expect(told).toContain("the keyboard's frame from `dumpsys window`");
    expect(told).toContain('A flow cannot show it');
    expect(told).toContain('Bringing a covered control out from under the keyboard is this');
  });

  it('let code move into a new file as a refactor, once its source was read and its tests ran green', () => {
    // Given the config's rule

    // When it judges a write
    const told = prompt();

    // Then an extraction is judged by where the code came from, and a flow counts as its test
    expect(told).toContain('### A refactor that moves code');
    expect(told).toContain('read in the session before the write');
    expect(told).toContain('a flow under e2e/ counts as those tests');
  });

  it("let a text's width in its container be driven by its clip, measured before and after", () => {
    // Given the config's rule

    // When it judges a write
    const told = prompt();

    // Then a label clipped or broken onto a line not shown is among what the pixels show, measured
    // whole after the write, and nothing that can be pressed changes with it
    expect(told).toContain("a text's own width or stretch in its container");
    expect(told).toContain('the label clipped or broken onto a line that is not shown');
    expect(told).toContain('and whole once the write has been made');
  });

  it('let a new it.each table of one behaviour count as one test', () => {
    // Given the config's rule

    // When it judges a write
    const told = prompt();

    // Then a table is one new test where its rows pin one behaviour, and its red is the table's run
    expect(told).toContain('### A new table of cases');
    expect(told).toContain('`it.each` or `test.each`');
    expect(told).toContain('every row pins the same behaviour');
    expect(told).toContain('the run of the table, failing,');
  });

  it('let a test be made stricter with no record of a decision', () => {
    // Given the config's rule

    // When it judges a write
    const told = prompt();

    // Then a case or an assertion added, or a matcher made exact, needs no decision, and nothing
    // dropped or loosened rides with it
    expect(told).toContain('### A test made stricter');
    expect(told).toContain('a case or an assertion added to an existing test');
    expect(told).toContain('a matcher made exact');
    expect(told).toContain('nothing in the write drops, widens or skips an assertion');
  });

  it('hold a new test to pinning what it claims', () => {
    // Given the config's rule

    // When it judges a write
    const told = prompt();

    // Then a test is refused whose assertions pin less than its name, which leaves a branch's other
    // state unasserted, or whose figure is the code's own sum, each as #486's were written
    expect(told).toContain('### A test that pins what it claims');
    expect(told).toContain('pin less than its name or its then comment says');
    expect(told).toContain('asserts none of the others absent');
    expect(told).toContain('worked out the way the code under test works it out');
  });

  it('ask a new test for an expected value worked out by hand or from the reference', () => {
    // Given the config's rule

    // When it judges a write
    const told = prompt();

    // Then the fault names only the code's own sum, and says the hand-worked literal is what it asks for
    expect(told).toContain('A literal worked out by hand or from the reference');
    expect(told).toContain('is what this asks for, and is never refused under it');
  });

  it('hold a new test’s name to the behaviour it pins, said positively, keeping the unknown that is never a zero', () => {
    // Given the config's rule

    // When it judges a write
    const told = prompt();

    // Then a name with a tail naming one excluded output, or an issue number, is refused, and a name
    // saying an unknown is never a zero stands (the user's word, 12 December 2026)
    expect(told).toContain('Its name does not state the behaviour it pins, positively');
    expect(told).toContain('a tail naming one output it excludes');
    expect(told).toContain('an issue number');
    expect(told).toContain('an unknown is never a zero');
  });

  it('leave a test not yet committed to its author, judged by the defaults alone', () => {
    // Given a test file whose committed test stands, beside a test added since and not committed
    const file = repo();

    // When a write corrects the uncommitted test
    const told = prompt({ path: file, content: COMMITTED + aTest('is less than two', 0) });

    // Then no record of a decision is asked for, and the validator is told why
    expect(told).not.toContain('### A change to an existing test');
    expect(told).toContain('This write changes no committed test');
  });

  it('hold a change to a committed test to a record of its decision', () => {
    // Given a test file whose committed test stands, beside a test added since and not committed
    const file = repo();

    // When a write changes the committed test
    const told = prompt({ path: file, content: `import { a } from './a';\n${aTest('is one', 2)}` });

    // Then the rule on a change to an existing test judges it
    expect(told).toContain('### A change to an existing test');
    expect(told).not.toContain('This write changes no committed test');
  });
});
