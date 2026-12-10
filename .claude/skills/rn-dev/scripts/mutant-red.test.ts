import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const SCRIPT = path.join(__dirname, 'mutant-red.sh');

/** A checkout holding `src/a.ts` and its test, as the script finds them from the repo's root. */
const checkout = () => {
  const root = mkdtempSync(path.join(tmpdir(), 'mutant-red-'));
  mkdirSync(path.join(root, 'src'));
  mkdirSync(path.join(root, 'tests'));
  writeFileSync(path.join(root, 'src/a.ts'), "export const side = (s: string) => s === 'left';\n");
  writeFileSync(path.join(root, 'src/a.test.ts'), "it('x', () => {});\n");
  return root;
};

const run = (root: string, ...args: string[]) =>
  spawnSync('bash', [SCRIPT, ...args], { cwd: root, encoding: 'utf8' });

describe('mutant-red.sh, a source that requires a sibling (an ESLint rule, #380)', () => {
  it('makes a relative require absolute in the copy, as it does a relative import', () => {
    // Given a source that requires a sibling, and a jest that reads the mutant copy it is given
    const root = checkout();
    writeFileSync(
      path.join(root, 'src/a.ts'),
      "const { nameOf } = require('./name-of');\nexport const side = (s: string) => s === 'left' && nameOf(s);\n",
    );
    const { env } = jestStandIn(root, `cat "${root}/tests/zz-mutant-a.ts" >>"${root}/seen.txt"`);

    // When the script runs a mutant of it
    run2(env, root);

    // Then the copy the tests ran against requires the sibling by its absolute path
    expect(readFileSync(path.join(root, 'seen.txt'), 'utf8')).toContain(
      `require('${root}/src/./name-of')`,
    );
  });
});

/** The script on the checkout's `src/a.ts`, with `env`'s PATH holding the stand-in `npx`. */
const run2 = (env: { PATH: string }, root: string) =>
  spawnSync('bash', [SCRIPT, 'src/a.ts', "=== 'left'", '=== "right"', 'src/a.test.ts', 'x'], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, ...env },
  });

describe('mutant-red.sh', () => {
  it('refuses a mutant whose text is not in the source exactly once, and leaves no copy', () => {
    // Given a source without the text to replace
    const root = checkout();

    // When the script is asked to replace it
    const { status, stderr } = run(root, 'src/a.ts', "=== 'right'", 'true', 'src/a.test.ts', 'x');

    // Then it refuses, saying how often the text was found, and nothing is left behind
    expect(status).toBe(1);
    expect(stderr).toContain('found 0 times');
    expect(readdirSync(path.join(root, 'tests'))).toEqual([]);
    expect(existsSync(path.join(root, 'src/zzmutant.test.ts'))).toBe(false);
  });

  it('runs the control first, and stops without the mutant when the control fails', () => {
    // Given a checkout whose test fails against the unmutated source, with npx stood in for
    const root = checkout();
    const { env, calls } = jestStandIn(root, 'exit 1');

    // When the script is asked for a mutant
    const { status, stdout, stderr } = runWith(env, root, MUTANT);

    // Then it says the figure is wrong, fails, and never runs the mutant
    expect(status).toBe(1);
    expect(stdout + stderr).toContain("control fails: the test's figure is wrong");
    expect(calls()).toHaveLength(1);
  });

  it('runs the mutant after a control that passes', () => {
    // Given a checkout whose test passes against the unmutated source
    const root = checkout();
    const { env, calls } = jestStandIn(root, 'exit 0');

    // When the script is asked for a mutant
    const { status } = runWith(env, root, MUTANT);

    // Then the control, the whole file and the mutant run
    expect(status).toBe(0);
    expect(calls()).toHaveLength(3);
  });

  it('stops without the mutant when the test passes alone but the whole file fails', () => {
    // Given a checkout whose test passes alone, but fails once the file's other tests run before it,
    // as a test leaving state behind makes it (#220's seed tests)
    const root = checkout();
    const { env, calls } = jestStandIn(root, 'case "$*" in *-t*) exit 0 ;; *) exit 1 ;; esac');

    // When the script is asked for a mutant
    const { status, stdout, stderr } = runWith(env, root, MUTANT);

    // Then it says the file fails as a whole, fails, and never runs the mutant
    expect(status).toBe(1);
    expect(stdout + stderr).toContain('the whole file fails');
    expect(calls()).toHaveLength(2);
  });

  it('refuses a control whose name matched no test, never calling it passed (#391, #392)', () => {
    // Given a run that matches no test by the name given, as Jest says it and exits 0
    const root = checkout();
    const { env, calls } = jestStandIn(root, 'echo "Tests:       6 skipped, 6 total"; exit 0');

    // When the script is asked for a mutant
    const { status, stdout, stderr } = runWith(env, root, MUTANT);

    // Then it says no test matched the name, fails, never says the control passed, and runs nothing more
    expect(status).toBe(1);
    expect(stdout + stderr).toContain('no test matched the name');
    expect(stdout).not.toContain('control passes');
    expect(calls()).toHaveLength(1);
  });

  it('hands Jest a name holding ? and ( as itself, not as a pattern', () => {
    // Given a test named with a ? and parentheses, and a Jest that logs what it is given
    const root = checkout();
    const { env, calls } = jestStandIn(root, 'exit 0');

    // When the script is asked for a mutant of it
    runWith(env, root, [
      'src/a.ts',
      "=== 'left'",
      "=== 'right'",
      'src/a.test.ts',
      'asks Discard? (x)',
    ]);

    // Then the name reaches -t with each of them escaped
    expect(calls()[0]).toContain('-t asks Discard\\? \\(x\\)');
  });

  it("says the control passed, and heads the mutant's run as the mutant's", () => {
    // Given a checkout whose test passes against the unmutated source
    const root = checkout();
    const { env } = jestStandIn(root, 'exit 0');

    // When the script is asked for a mutant
    const { stdout } = runWith(env, root, MUTANT);

    // Then a filter for either word keeps a line that says which run it is reading
    expect(stdout).toContain('control passes');
    expect(stdout).toContain("== mutant: x, against src/a.ts with: === 'left' -> === 'right'");
  });
});

describe('mutant-red.sh, a new test red before it enters the file', () => {
  it('refuses a test already in the file that HEAD’s file lacks, and runs nothing', () => {
    // Given a git checkout whose test file gained the named test since HEAD (#363: five went in before their red)
    const root = checkout();
    spawnSync('git', ['init', '-q'], { cwd: root });
    spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'add', '-A'], { cwd: root });
    spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 's'], {
      cwd: root,
    });
    writeFileSync(path.join(root, 'src/a.test.ts'), "it('x', () => {});\nit('new', () => {});\n");
    const { env, calls } = jestStandIn(root, 'exit 0');

    // When the script is asked for that test's red
    const { status, stderr } = runWith(env, root, [...MUTANT.slice(0, 4), 'new']);

    // Then it refuses, saying to pass the test as a snippet, and runs no Jest
    expect(status).toBe(1);
    expect(stderr).toContain('--snippet');
    expect(calls()).toHaveLength(0);
  });

  it('runs the new test from --snippet, appended to its throwaway copy of the file', () => {
    // Given a new test kept in a snippet file, out of the test file, and a jest that reads the copy it runs
    const root = checkout();
    writeFileSync(path.join(root, 'new.snippet.ts'), "it('new', () => {});\n");
    const { env } = jestStandIn(root, `cat "${root}/src/zzmutant.test.ts" >>"${root}/seen.txt"`);

    // When the script is asked for that test's red with --snippet
    runWith(env, root, [...MUTANT.slice(0, 4), 'new', '--snippet', 'new.snippet.ts']);

    // Then the copy it ran holds the file's tests and the snippet after them, and the file is untouched
    const seen = readFileSync(path.join(root, 'seen.txt'), 'utf8');
    expect(seen).toContain("it('x', () => {});\nit('new', () => {});");
    expect(readFileSync(path.join(root, 'src/a.test.ts'), 'utf8')).toBe("it('x', () => {});\n");
  });

  it('runs a test HEAD’s file already holds, as a mutation gap’s committed test', () => {
    // Given a git checkout whose named test was committed
    const root = checkout();
    spawnSync('git', ['init', '-q'], { cwd: root });
    spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'add', '-A'], { cwd: root });
    spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 's'], {
      cwd: root,
    });
    const { env, calls } = jestStandIn(root, 'exit 0');

    // When the script is asked for its red
    const { status } = runWith(env, root, MUTANT);

    // Then the control, the whole file and the mutant run
    expect(status).toBe(0);
    expect(calls()).toHaveLength(3);
  });
});

describe('mutant-red.sh, a red on the lines the change adds', () => {
  /** A Jest whose third run, the mutant's, fails at `line` of the throwaway copy. */
  const failingAt = (root: string, line: number) =>
    jestStandIn(
      root,
      `[ "$(wc -l <"${root}/calls.log")" -ge 3 ] && { echo "    at Object.<anonymous> (${root}/src/zzmutant.test.ts:${line}:5)"; exit 1; } || exit 0`,
    );

  it('refuses a red that fails on a line the new test did not add, and records none', () => {
    // Given a new test in a snippet, and a mutant that fails at the copy's line 2, the file's own test
    // (line 1 is the copy's jest.mock, line 3 the snippet): on #486 a red failed on the line before the
    // new assertion, and was nearly taken for its red
    const root = checkout();
    spawnSync('git', ['init', '-q'], { cwd: root });
    writeFileSync(path.join(root, 'new.snippet.ts'), "it('new', () => {});\n");
    const { env } = failingAt(root, 2);

    // When the script is asked for the new test's red
    const { status, stderr } = runWith(env, root, [
      ...MUTANT.slice(0, 4),
      'new',
      '--snippet',
      'new.snippet.ts',
    ]);

    // Then it refuses, naming the line, and no red is recorded
    expect(status).toBe(1);
    expect(stderr).toContain('line 1 of src/a.test.ts');
    expect(existsSync(path.join(root, '.git/refactor-window-reds'))).toBe(false);
  });

  it('refuses a red on an existing test made stricter that fails on a line it kept', () => {
    // Given a committed test given a new assertion on its line 2, and a mutant that fails at the
    // copy's line 2, the test's kept line 1, as #486's first red of a stricter test did
    const root = checkout();
    writeFileSync(path.join(root, 'src/a.test.ts'), "it('x', () => {\n});\n");
    spawnSync('git', ['init', '-q'], { cwd: root });
    spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'add', '-A'], { cwd: root });
    spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 's'], {
      cwd: root,
    });
    writeFileSync(path.join(root, 'src/a.test.ts'), "it('x', () => {\n  expect(1).toBe(1);\n});\n");
    const { env } = failingAt(root, 2);

    // When the script is asked for the test's red
    const { status, stderr } = runWith(env, root, MUTANT);

    // Then it refuses, naming the line
    expect(status).toBe(1);
    expect(stderr).toContain('line 1 of src/a.test.ts');
  });

  it('records a red that fails on the snippet’s own line', () => {
    // Given a new test in a snippet, and a mutant that fails at the copy's line 3, the snippet's
    const root = checkout();
    spawnSync('git', ['init', '-q'], { cwd: root });
    writeFileSync(path.join(root, 'new.snippet.ts'), "it('new', () => {});\n");
    const { env } = failingAt(root, 3);

    // When the script is asked for the new test's red
    runWith(env, root, [...MUTANT.slice(0, 4), 'new', '--snippet', 'new.snippet.ts']);

    // Then the red is recorded
    expect(readFileSync(path.join(root, '.git/refactor-window-reds'), 'utf8')).toBe(
      "src/a.ts\t=== 'left'\n",
    );
  });
});

describe('mutant-red.sh, the red a refactor window reads', () => {
  it('records a mutant that fails its test, as its source and the text mutated, in the git dir', () => {
    // Given a git checkout whose test passes its controls and fails against the mutant (the third run)
    const root = checkout();
    spawnSync('git', ['init', '-q'], { cwd: root });
    const { env } = jestStandIn(
      root,
      `[ "$(wc -l <"${root}/calls.log")" -ge 3 ] && exit 1 || exit 0`,
    );

    // When the script runs the mutant
    runWith(env, root, MUTANT);

    // Then the red is recorded where refactor.mjs close looks for it
    expect(readFileSync(path.join(root, '.git/refactor-window-reds'), 'utf8')).toBe(
      "src/a.ts\t=== 'left'\n",
    );
  });

  it('records nothing when the test passes against the mutant too', () => {
    // Given a git checkout whose test passes its controls and the mutant alike
    const root = checkout();
    spawnSync('git', ['init', '-q'], { cwd: root });
    const { env } = jestStandIn(root, 'exit 0');

    // When the script runs the mutant
    runWith(env, root, MUTANT);

    // Then no red is recorded: no test noticed the mutant
    expect(existsSync(path.join(root, '.git/refactor-window-reds'))).toBe(false);
  });
});

/** A mutant of `src/a.ts` that is found exactly once. */
const MUTANT = ['src/a.ts', "=== 'left'", "=== 'right'", 'src/a.test.ts', 'x'];

const runWith = (env: Record<string, string>, root: string, args: string[]) =>
  spawnSync('bash', [SCRIPT, ...args], {
    cwd: root,
    env: { ...process.env, ...env },
    encoding: 'utf8',
  });

/** A PATH whose npx logs each call and then runs `body`, in place of Jest. */
const jestStandIn = (root: string, body: string) => {
  const bin = path.join(root, 'bin');
  const log = path.join(root, 'calls.log');
  mkdirSync(bin);
  writeFileSync(path.join(bin, 'npx'), `#!/usr/bin/env bash\necho "npx $*" >>"${log}"\n${body}\n`);
  chmodSync(path.join(bin, 'npx'), 0o755);
  return {
    env: { PATH: `${bin}:${process.env.PATH}` },
    calls: () => (existsSync(log) ? readFileSync(log, 'utf8').trimEnd().split('\n') : []),
  };
};
