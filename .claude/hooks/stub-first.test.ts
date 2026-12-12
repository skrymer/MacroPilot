import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const SCRIPT = path.join(__dirname, 'stub-first.mjs');
const ROOT = mkdtempSync(path.join(tmpdir(), 'checkout-'));

/** A transcript whose last tool result is a Jest run that printed `output`, as Claude Code writes it. */
const transcript = (output: string) => {
  const file = path.join(mkdtempSync(path.join(tmpdir(), 'transcript-')), 'session.jsonl');
  const entries = [
    {
      type: 'assistant',
      message: {
        content: [{ type: 'tool_use', id: 't1', name: 'Bash', input: { command: 'npx jest' } }],
      },
    },
    {
      type: 'user',
      message: { content: [{ type: 'tool_result', tool_use_id: 't1', content: output }] },
    },
  ];
  writeFileSync(file, entries.map((entry) => JSON.stringify(entry)).join('\n') + '\n');
  return file;
};

/** A Jest run with one failing test, failing as `failure` says. */
const red = (failure: string) =>
  `FAIL src/domain/intakeBreakdown.test.ts\n  ● breaks the intake down\n\n    ${failure}\n\nTests:       1 failed, 3 passed, 4 total\n`;

/** Runs the check on a Write of `content` to `file`, as probity.sh hands it one, from this checkout. */
const check = (file: string, content: string, output: string) =>
  spawnSync('node', [SCRIPT], {
    cwd: ROOT,
    input: JSON.stringify({
      tool_name: 'Write',
      transcript_path: transcript(output),
      tool_input: { file_path: path.join(ROOT, file), content },
    }),
    encoding: 'utf8',
  });

/** breakdownOver with its whole body, as probity refused it on #487. */
const WHOLE = `export function breakdownOver(entries: number[]) {\n  const total = entries.reduce((sum, n) => sum + n, 0);\n  return { total };\n}\n`;

describe('stub-first.mjs', () => {
  it.each([
    ['a ReferenceError', 'ReferenceError: breakdownOver is not defined'],
    [
      'an import that is not a function',
      'TypeError: (0 , _intakeBreakdown.breakdownOver) is not a function',
    ],
  ])(
    'refuses a whole function when its only red was %s, and says to send its stub',
    (_, failure) => {
      // Given a last test run red only because breakdownOver is missing
      const output = red(failure);

      // When breakdownOver is written with its whole body
      const { status, stderr } = check('src/domain/intakeBreakdown.ts', WHOLE, output);

      // Then it is refused before probity is asked, naming the function and its stub
      expect(status).toBe(2);
      expect(stderr).toContain('breakdownOver');
      expect(stderr).toContain('stub');
    },
  );

  it('refuses a whole function the failing test imports when the red names it only as undefined', () => {
    // Given a failing test that imports breakdownOver, which the module does not declare yet, red on
    // "undefined is not a function", as a call through a destructured import fails (#490)
    mkdirSync(path.join(ROOT, 'src/domain'), { recursive: true });
    writeFileSync(
      path.join(ROOT, 'src/domain/intakeBreakdown.test.ts'),
      "import { breakdownOver, today } from './intakeBreakdown';\n",
    );
    writeFileSync(path.join(ROOT, 'src/domain/intakeBreakdown.ts'), 'export const today = 1;\n');
    const output = red('TypeError: undefined is not a function');

    // When breakdownOver is written with its whole body
    const { status, stderr } = check('src/domain/intakeBreakdown.ts', WHOLE, output);

    // Then it is refused before probity is asked, naming the function
    expect(status).toBe(2);
    expect(stderr).toContain('breakdownOver');
  });

  it.each([
    [
      'its stub, after a red on its absence',
      `export function breakdownOver(entries: number[]) {\n  return {};\n}\n`,
      red('ReferenceError: breakdownOver is not defined'),
    ],
    [
      'its whole body, after a red on an assertion',
      WHOLE,
      red('expect(received).toEqual(expected)\n\n    Expected: {"total": 3}\n    Received: {}'),
    ],
    [
      'its whole body, after a green',
      WHOLE,
      'PASS src/domain/intakeBreakdown.test.ts\n\nTests:       4 passed, 4 total\n',
    ],
  ])('lets through %s', (_, content, output) => {
    // Given the last test run as given
    // When breakdownOver is written
    const { status } = check('src/domain/intakeBreakdown.ts', content, output);

    // Then it goes through to probity
    expect(status).toBe(0);
  });
});
