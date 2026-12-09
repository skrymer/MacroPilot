import { execFileSync, spawnSync } from 'node:child_process';
import path from 'node:path';

const SCRIPT = path.join(__dirname, 'one-new-test.mjs');
const ROOT = path.join(__dirname, '../..');
const FILE = 'src/domain/recipe.test.ts';

/** Runs the check on a tool call, as probity.sh hands it one, from this checkout. */
const check = (tool: string, input: Record<string, unknown>) =>
  spawnSync('node', [SCRIPT], {
    cwd: ROOT,
    input: JSON.stringify({ tool_name: tool, tool_input: input }),
    encoding: 'utf8',
  });

/** A test file as HEAD holds it, with `added` after it. */
const withAdded = (added: string) =>
  execFileSync('git', ['show', `HEAD:${FILE}`], { cwd: ROOT, encoding: 'utf8' }) + added;

const test = (name: string) => `\nit('${name}', () => {\n  expect(1).toBe(1);\n});\n`;

describe('one-new-test.mjs', () => {
  it('refuses a write that adds two tests HEAD lacks, as probity did four times by #395', () => {
    // Given a test file with two tests HEAD does not hold
    const content = withAdded(test('first new') + test('second new'));

    // When it is checked before probity is asked
    const { status, stderr } = check('Write', { file_path: path.join(ROOT, FILE), content });

    // Then it is refused, naming both and saying one goes in at a time
    expect(status).toBe(2);
    expect(stderr).toContain('first new');
    expect(stderr).toContain('second new');
    expect(stderr).toContain('one');
  });

  it.each([
    ['one new test', () => withAdded(test('first new'))],
    [
      'a new it.each beside a committed test',
      () => withAdded(`\nit.each([[1]])('each new', () => {});\n`),
    ],
  ])('lets through a write that adds %s', (_, content) => {
    // Given a test file with at most one test HEAD does not hold
    const input = { file_path: path.join(ROOT, FILE), content: content() };

    // When it is checked
    const { status } = check('Write', input);

    // Then it goes through to probity
    expect(status).toBe(0);
  });
});
