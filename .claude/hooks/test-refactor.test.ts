import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const SCRIPT = path.join(__dirname, 'test-refactor.mjs');

/** The environment without git's own variables, which would point the throwaway repo at the real one. */
const ISOLATED = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')),
);

/** Two committed tests, each opening the screen by hand before its assertions. */
const COMMITTED = readFileSync(path.join(__dirname, 'fixtures/foods-tests.txt'), 'utf8');

/** A checkout with `src/foods.test.tsx` committed as COMMITTED; its path. */
const committed = () => {
  const root = mkdtempSync(path.join(tmpdir(), 'committed-'));
  const git = (...args: string[]) =>
    spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], {
      cwd: root,
      env: ISOLATED,
    });
  git('init', '-q');
  mkdirSync(path.join(root, 'src'));
  const file = path.join(root, 'src/foods.test.tsx');
  writeFileSync(file, COMMITTED);
  git('add', '-A');
  git('commit', '-qm', 'start');
  return file;
};

/** Checks a Write of `content` to `file` as a refactor of its committed tests. */
const check = (file: string, content: string) =>
  spawnSync('node', [SCRIPT], {
    input: JSON.stringify({ tool_name: 'Write', tool_input: { file_path: file, content } }),
    env: ISOLATED,
    encoding: 'utf8',
  });

describe('test-refactor.mjs', () => {
  it('passes a write that moves the tests’ setup into a helper and keeps every test and assertion', () => {
    // Given the committed file, and a write that opens the screen through one helper in both tests
    const file = committed();
    const written = `const openFoods = (foods) => render(Foods, { foods });\n\n${COMMITTED.replace(
      'render(Foods, { foods: [oats] })',
      'openFoods([oats])',
    ).replace('render(Foods, { foods: [oats, skyr] })', 'openFoods([oats, skyr])')}`;

    // When the write is checked as a refactor
    const { status, stderr } = check(file, written);

    // Then it is one
    expect(stderr).toBe('');
    expect(status).toBe(0);
  });

  it('names a test the write renames, and does not pass it', () => {
    // Given the committed file, and a write that renames its first test
    const file = committed();
    const written = COMMITTED.replace("'lists a food'", "'shows a food'");

    // When the write is checked as a refactor
    const { status, stderr } = check(file, written);

    // Then it is no refactor, and the rename is named
    expect(status).toBe(1);
    expect(stderr).toContain('lists a food');
  });

  it('names an assertion the write drops from a test, and does not pass it', () => {
    // Given the committed file, and a write that drops the second test's check of Skyr
    const file = committed();
    const written = COMMITTED.replace(
      "    expect(screen.getByText('Skyr')).toBeOnTheScreen();\n",
      '',
    );

    // When the write is checked as a refactor
    const { status, stderr } = check(file, written);

    // Then it is no refactor, and the dropped assertion is named with its test
    expect(status).toBe(1);
    expect(stderr).toContain("expect(screen.getByText('Skyr')).toBeOnTheScreen()");
    expect(stderr).toContain('lists two foods');
  });

  it('names an assertion the write moves out of its test into a helper, and does not pass it', () => {
    // Given the committed file, and a write that moves the check of Oats into a helper both tests call
    const file = committed();
    const check1 = "    expect(screen.getByText('Oats')).toBeOnTheScreen();\n";
    const written = `const seesOats = (screen) => {\n  expect(screen.getByText('Oats')).toBeOnTheScreen();\n};\n\n${COMMITTED.split(
      check1,
    ).join('    seesOats(screen);\n')}`;

    // When the write is checked as a refactor
    const { status, stderr } = check(file, written);

    // Then it is no refactor: a helper may hold setup, never a test's assertion
    expect(status).toBe(1);
    expect(stderr).toContain('lists a food');
  });

  it.each([
    ['skips', 'it.skip'],
    ['focuses', 'it.only'],
    ['crosses out', 'xit'],
  ])('names a test the write %s, and does not pass it', (_, callee) => {
    // Given the committed file, and a write that keeps the second test's text but turns it off or
    // makes it the only one
    const file = committed();
    const written = COMMITTED.replace(/\bit(?=\('lists two)/, callee);

    // When the write is checked as a refactor
    const { status, stderr } = check(file, written);

    // Then it is no refactor, and the test is named
    expect(status).toBe(1);
    expect(stderr).toContain('lists two foods');
  });
});
