import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const REFACTOR = path.join(__dirname, 'refactor.mjs');
const CONFIG = path.join(__dirname, '../../probity.config.ts');

/** The environment without git's own variables, which would point the throwaway repo at the real one. */
const ISOLATED = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')),
);

/** What the throwaway checkout's `src/a.ts` starts as, and what a refactor turns it into. */
const ORIGINAL = 'export const a = 1;\n';
const REFACTORED = 'export const a = 0 + 1;\n';

const git = (cwd: string, ...args: string[]) =>
  spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], {
    cwd,
    env: ISOLATED,
    encoding: 'utf8',
  });

/** Installs `body` as the bash script `node_modules/.bin/<name>` in `root`. */
const standIn = (root: string, name: string, body: string) => {
  const bin = path.join(root, 'node_modules/.bin', name);
  writeFileSync(bin, `#!/usr/bin/env bash\n${body}\n`);
  chmodSync(bin, 0o755);
};

/**
 * A checkout with this repo's probity config, `src/a.ts`, `src/b.ts` and their test committed, and
 * stand-ins for Jest, tsc and ESLint that report what they were run with and pass.
 */
const checkout = () => {
  const root = mkdtempSync(path.join(tmpdir(), 'refactor-'));
  git(root, 'init', '-q');
  mkdirSync(path.join(root, 'src'));
  writeFileSync(path.join(root, 'src/a.ts'), ORIGINAL);
  writeFileSync(path.join(root, 'src/b.ts'), ORIGINAL);
  writeFileSync(path.join(root, 'src/a.test.ts'), ORIGINAL);
  copyFileSync(CONFIG, path.join(root, 'probity.config.ts'));
  git(root, 'add', '-A');
  git(root, 'commit', '-qm', 'start');
  mkdirSync(path.join(root, 'node_modules/.bin'), { recursive: true });
  for (const tool of ['jest', 'tsc', 'eslint']) {
    standIn(root, tool, `echo "${tool} ran in $PWD with $*" >&2\nexit 0`);
  }
  return root;
};

/** Runs `refactor.mjs` with `args` from `cwd`, the time on the clock `now` when given. */
const refactor = (cwd: string, args: string[], now?: number) =>
  spawnSync('node', [REFACTOR, ...args], {
    cwd,
    env: { ...ISOLATED, ...(now === undefined ? {} : { REFACTOR_NOW: String(now) }) },
    encoding: 'utf8',
  });

const read = (root: string, file: string) => readFileSync(path.join(root, file), 'utf8');

describe('refactor.mjs open', () => {
  it.each([
    ['changed', 'src/a.test.ts'],
    ['new', 'src/new/c.test.tsx'],
  ])('refuses while a test file is %s since HEAD', (_, file) => {
    // Given a checkout with a test file differing from HEAD
    const root = checkout();
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), 'export const changed = 1;\n');

    // When a window is opened
    const { status, stderr } = refactor(root, ['open', 'src/a.test.ts']);

    // Then it is refused, naming the test, and no window is open
    expect(status).not.toBe(0);
    expect(stderr).toContain(file);
    expect(refactor(root, ['status']).stdout).toContain('No refactor window');
  });

  it('refuses when no test is named', () => {
    // Given a clean checkout
    const root = checkout();

    // When a window is opened without naming the tests that cover the code
    const { status, stderr } = refactor(root, ['open']);

    // Then it is refused, saying why
    expect(status).not.toBe(0);
    expect(stderr).toContain('Name the tests');
  });

  it('refuses a path that is not a test file, which Jest would run nothing of', () => {
    // Given a clean checkout
    const root = checkout();

    // When a window is opened on a directory beside a test file
    const { status, stderr } = refactor(root, ['open', 'src', 'src/a.test.ts']);

    // Then it is refused, naming the path, and no window is open
    expect(status).not.toBe(0);
    expect(stderr).toContain('src');
    expect(refactor(root, ['status']).stdout).toContain('No refactor window');
  });

  it('refuses when the named tests fail', () => {
    // Given a checkout whose tests fail
    const root = checkout();
    standIn(root, 'jest', 'echo "jest: 1 failed" >&2\nexit 1');

    // When a window is opened
    const { status, stderr } = refactor(root, ['open', 'src/a.test.ts']);

    // Then it is refused, and no window is open
    expect(status).not.toBe(0);
    expect(stderr).toContain('jest: 1 failed');
    expect(refactor(root, ['status']).stdout).toContain('No refactor window');
  });

  it('opens with the named tests green, run from the checkout’s root', () => {
    // Given a clean checkout whose tests pass
    const root = checkout();

    // When a window is opened from a directory inside it
    const { status, stdout, stderr } = refactor(path.join(root, 'src'), ['open', 'src/a.test.ts']);

    // Then the tests ran from the root, and the window is open with how to close it
    expect(status).toBe(0);
    expect(stderr).toContain(`jest ran in ${root} with src/a.test.ts`);
    expect(stdout).toContain('refactor.mjs close');
    expect(refactor(root, ['status']).stdout).toContain('open');
  });

  it('hands Jest the tests as paths, so a route’s parentheses are not a pattern that matches none', () => {
    // Given a clean checkout whose tests pass
    const root = checkout();

    // When a window is opened
    const { stderr } = refactor(root, ['open', 'src/a.test.ts']);

    // Then Jest was told to run them by path
    expect(stderr).toContain('with src/a.test.ts --runTestsByPath');
  });

  it('refuses a second window while one is open', () => {
    // Given an open window
    const root = checkout();
    refactor(root, ['open', 'src/a.test.ts']);

    // When another is opened
    const { status, stderr } = refactor(root, ['open', 'src/a.test.ts']);

    // Then it is refused
    expect(status).not.toBe(0);
    expect(stderr).toContain('already open');
  });
});

describe('refactor.mjs status', () => {
  it('says the window has expired after 30 minutes', () => {
    // Given a window opened at a known time
    const root = checkout();
    refactor(root, ['open', 'src/a.test.ts'], 1_000_000);

    // When its status is asked 30 minutes later
    const { stdout } = refactor(root, ['status'], 1_000_000 + 30 * 60);

    // Then it says it has expired
    expect(stdout).toContain('expired');
  });
});

describe('refactor.mjs close', () => {
  it('refuses when no window is open', () => {
    // Given a checkout with no window
    const root = checkout();

    // When the window is closed
    const { status, stderr } = refactor(root, ['close']);

    // Then it is refused, saying so
    expect(status).not.toBe(0);
    expect(stderr).toContain('No refactor window');
  });

  it('keeps a refactor that passes, closes the window and names the files it changed', () => {
    // Given an open window in which src/a.ts was refactored and src/c.ts created
    const root = checkout();
    refactor(root, ['open', 'src/a.test.ts']);
    writeFileSync(path.join(root, 'src/a.ts'), REFACTORED);
    writeFileSync(path.join(root, 'src/c.ts'), ORIGINAL);

    // When the window is closed
    const { status, stdout, stderr } = refactor(root, ['close']);

    // Then the tests, the types and the changed files' lint ran, the change stands and is named
    expect(status).toBe(0);
    expect(stderr).toContain(`jest ran in ${root} with src/a.test.ts`);
    expect(stderr).toContain('tsc ran in');
    expect(stderr).toContain('with --noEmit -p .');
    expect(stderr).toMatch(/eslint ran in .* with src\/a\.ts src\/c\.ts\n/);
    expect(read(root, 'src/a.ts')).toBe(REFACTORED);
    expect(stdout).toContain('src/a.ts');
    expect(stdout).toContain('src/c.ts');
    expect(refactor(root, ['status']).stdout).toContain('No refactor window');
  });

  it('rolls back when a test related to a changed file fails, though the named tests pass', () => {
    // Given an open window over src/a.test.ts in which src/b.ts was changed, and a Jest that fails the
    // tests related to src/b.ts
    const root = checkout();
    refactor(root, ['open', 'src/a.test.ts']);
    writeFileSync(path.join(root, 'src/b.ts'), REFACTORED);
    standIn(
      root,
      'jest',
      'echo "jest ran with $*" >&2\n[[ "$*" == *--findRelatedTests*src/b.ts* ]] && exit 1\nexit 0',
    );

    // When the window is closed
    const { status, stderr } = refactor(root, ['close']);

    // Then it is red, naming the related tests, and src/b.ts is back as it was
    expect(stderr).toContain('related');
    expect(read(root, 'src/b.ts')).toBe(ORIGINAL);
    expect(status).not.toBe(0);
  });

  it('refuses to close while this checkout’s Metro is up, keeping the window and the change', () => {
    // Given an open window in which src/a.ts was refactored, and a `ps` that shows this checkout's
    // Metro (on #556 a close beside Metro and the emulator failed 18 tests it never touched)
    const root = checkout();
    refactor(root, ['open', 'src/a.test.ts']);
    writeFileSync(path.join(root, 'src/a.ts'), REFACTORED);
    const bin = mkdtempSync(path.join(tmpdir(), 'ps-'));
    writeFileSync(
      path.join(bin, 'ps'),
      `#!/usr/bin/env bash\necho '  PID ARGS'\necho ' 3303893 node ${root}/node_modules/.bin/expo start --dev-client --port 8081'\n`,
    );
    chmodSync(path.join(bin, 'ps'), 0o755);

    // When the window is closed
    const { status, stderr } = spawnSync('node', [REFACTOR, 'close'], {
      cwd: root,
      env: { ...ISOLATED, PATH: `${bin}:${ISOLATED.PATH}` },
      encoding: 'utf8',
    });

    // Then it is refused naming the Metro's pid, no test ran, and the window and the change stand
    expect(status).not.toBe(0);
    expect(stderr).toContain('3303893');
    expect(stderr).not.toContain('jest ran');
    expect(read(root, 'src/a.ts')).toBe(REFACTORED);
    expect(refactor(root, ['status']).stdout).toContain('A refactor window is open');
  });

  it('refuses to close while an emulator this clone started is running, keeping the window', () => {
    // Given an open window, and an emulator recorded by owned-procs.mjs and still running
    const root = checkout();
    refactor(root, ['open', 'src/a.test.ts']);
    const emulator = spawnSync('bash', ['-c', 'sleep 300 >/dev/null 2>&1 & echo $!'], {
      encoding: 'utf8',
    }).stdout.trim();
    spawnSync('node', [path.join(__dirname, 'owned-procs.mjs'), 'record', emulator, 'emulator'], {
      cwd: root,
      env: ISOLATED,
    });

    // When the window is closed
    const { status, stderr } = refactor(root, ['close']);
    process.kill(Number(emulator), 'SIGKILL');

    // Then it is refused naming the emulator's pid, and the window stands
    expect(status).not.toBe(0);
    expect(stderr).toContain(`${emulator} emulator`);
    expect(refactor(root, ['status']).stdout).toContain('A refactor window is open');
  });

  it('prints what the window changed line by line, so a green close is read and not trusted', () => {
    // Given an open window in which src/a.ts was refactored and src/c.ts created
    const root = checkout();
    refactor(root, ['open', 'src/a.test.ts']);
    writeFileSync(path.join(root, 'src/a.ts'), REFACTORED);
    writeFileSync(path.join(root, 'src/c.ts'), ORIGINAL);

    // When the window is closed green
    const { stdout } = refactor(root, ['close']);

    // Then the line it removed and the line it put in are shown, and the new file is said to be new
    expect(stdout).toContain('-export const a = 1;');
    expect(stdout).toContain('+export const a = 0 + 1;');
    expect(stdout).toMatch(/src\/c\.ts[^\n]*new/);
  });

  it('refuses to close while a condition the window put in has no mutant red, keeping the window and the change', () => {
    // Given an open window in which src/a.ts gained a guard (#363: a window kept a guard that a second way made dead)
    const root = checkout();
    refactor(root, ['open', 'src/a.test.ts']);
    const guarded = 'export const a = process.argv.length > 99 && 1 ? 1 : 1;\n';
    writeFileSync(path.join(root, 'src/a.ts'), guarded);

    // When the window is closed green, with no mutant red run on the guard
    const { status, stderr } = refactor(root, ['close']);

    // Then the close is refused, naming the condition and the mutant-red.sh to run on it, and the window and the change stand
    expect(status).not.toBe(0);
    expect(stderr).toContain('Conditions the window put in');
    expect(stderr).toContain('process.argv.length > 99 && 1 ? 1 : 1');
    expect(stderr).toContain('.claude/skills/rn-dev/scripts/mutant-red.sh src/a.ts');
    expect(read(root, 'src/a.ts')).toBe(guarded);
    expect(refactor(root, ['status']).stdout).toContain('A refactor window is open');
  });

  it('closes once mutant-red.sh has recorded a red for each condition the window put in', () => {
    // Given an open window in which src/a.ts gained a guard, and a red recorded against it as mutant-red.sh records one
    const root = checkout();
    refactor(root, ['open', 'src/a.test.ts']);
    writeFileSync(
      path.join(root, 'src/a.ts'),
      'export const a = process.argv.length > 99 && 1 ? 1 : 1;\n',
    );
    const reds = git(
      root,
      'rev-parse',
      '--path-format=absolute',
      '--git-path',
      'refactor-window-reds',
    ).stdout.trim();
    writeFileSync(reds, 'src/a.ts\tprocess.argv.length > 99\n');

    // When the window is closed green
    const { status } = refactor(root, ['close']);

    // Then it closes
    expect(status).toBe(0);
    expect(refactor(root, ['status']).stdout).toContain('No refactor window');
  });

  it('counts no red recorded against another file, even of the same text', () => {
    // Given an open window in which src/a.ts gained a guard, and a red of that text recorded against src/b.ts
    const root = checkout();
    refactor(root, ['open', 'src/a.test.ts']);
    writeFileSync(
      path.join(root, 'src/a.ts'),
      'export const a = process.argv.length > 99 && 1 ? 1 : 1;\n',
    );
    const reds = git(
      root,
      'rev-parse',
      '--path-format=absolute',
      '--git-path',
      'refactor-window-reds',
    ).stdout.trim();
    writeFileSync(reds, 'src/b.ts\tprocess.argv.length > 99\n');

    // When the window is closed green
    const { status } = refactor(root, ['close']);

    // Then it is refused: no test was shown to notice src/a.ts's guard
    expect(status).not.toBe(0);
  });

  it('counts no red recorded before the window opened', () => {
    // Given a red recorded against src/a.ts before the window opened, and a guard of that text put in during it
    const root = checkout();
    const reds = git(
      root,
      'rev-parse',
      '--path-format=absolute',
      '--git-path',
      'refactor-window-reds',
    ).stdout.trim();
    writeFileSync(reds, 'src/a.ts\tprocess.argv.length > 99\n');
    refactor(root, ['open', 'src/a.test.ts']);
    writeFileSync(
      path.join(root, 'src/a.ts'),
      'export const a = process.argv.length > 99 && 1 ? 1 : 1;\n',
    );

    // When the window is closed green
    const { status } = refactor(root, ['close']);

    // Then it is refused: the old red says nothing of this window's guard
    expect(status).not.toBe(0);
  });

  it('closes on a recorded pixel measurement for a condition whose arms are both className literals', () => {
    // Given an open window in which src/a.ts gained a condition that only picks a className, which
    // no Jest test can show (#490: the red-per-condition rule bent such cleanups; the user's word,
    // 12 December 2026), and a photo of it measured
    const root = checkout();
    refactor(root, ['open', 'src/a.test.ts']);
    writeFileSync(
      path.join(root, 'src/a.ts'),
      "export const a = (over) => ({ className: over ? 'text-over' : 'text-ink-mid' });\n",
    );
    const photo = path.join(mkdtempSync(path.join(tmpdir(), 'photo-')), 'over.png');
    writeFileSync(photo, 'png');
    refactor(root, ['measured', 'src/a.ts', "over ? 'text-over'", photo]);

    // When the window is closed green, with no mutant red run on the condition
    const { status } = refactor(root, ['close']);

    // Then it closes
    expect(status).toBe(0);
    expect(refactor(root, ['status']).stdout).toContain('No refactor window');
  });

  it('keeps a window open on a measurement of a condition with an arm that is not a className literal', () => {
    // Given an open window in which src/a.ts gained a condition that picks a number, and a photo of it
    const root = checkout();
    refactor(root, ['open', 'src/a.test.ts']);
    writeFileSync(path.join(root, 'src/a.ts'), 'export const a = (over) => (over ? 2 : 3);\n');
    const photo = path.join(mkdtempSync(path.join(tmpdir(), 'photo-')), 'over.png');
    writeFileSync(photo, 'png');
    refactor(root, ['measured', 'src/a.ts', 'over ? 2', photo]);

    // When the window is closed green, with no mutant red run on the condition
    const { status, stderr } = refactor(root, ['close']);

    // Then it is refused: a test can show a number, so the condition owes its red
    expect(status).not.toBe(0);
    expect(stderr).toContain('over ? 2 : 3');
  });

  it('rolls back and closes on close --roll-back, the way out of a window held open by a condition', () => {
    // Given an open window held open by a guard no red pins
    const root = checkout();
    refactor(root, ['open', 'src/a.test.ts']);
    writeFileSync(
      path.join(root, 'src/a.ts'),
      'export const a = process.argv.length > 99 && 1 ? 1 : 1;\n',
    );
    refactor(root, ['close']);

    // When it is closed with --roll-back
    const { status } = refactor(root, ['close', '--roll-back']);

    // Then the source is as the window found it, and the window is closed
    expect(status).toBe(0);
    expect(read(root, 'src/a.ts')).toBe(ORIGINAL);
    expect(refactor(root, ['status']).stdout).toContain('No refactor window');
  });

  it('asks no red for a condition the window only re-indented, its text unchanged', () => {
    // Given src/a.ts committed with a guard, and an open window that wraps it in a block, moving it
    // in two spaces and changing nothing else
    const root = checkout();
    const guard = 'if (process.argv.length > 99) console.log(1);';
    writeFileSync(path.join(root, 'src/a.ts'), `${guard}\n`);
    git(root, 'commit', '-qam', 'guard');
    refactor(root, ['open', 'src/a.test.ts']);
    writeFileSync(path.join(root, 'src/a.ts'), `{\n  ${guard}\n}\n`);

    // When the window is closed green, with no mutant red run on the guard
    const { status, stderr } = refactor(root, ['close']);

    // Then it closes: the guard is the one the tests already ran over, not one the window put in
    expect(stderr).not.toContain('Conditions the window put in');
    expect(status).toBe(0);
  });

  it('asks no red for a condition Prettier joined onto one line as it moved, its text unchanged', () => {
    // Given src/a.ts committed with a call spread over lines, one argument a condition, and an open
    // window that moves it out two spaces and joins it onto one line, as Prettier does
    const root = checkout();
    writeFileSync(
      path.join(root, 'src/a.ts'),
      '{\n  console.log(\n    1,\n    process.argv.length > 99 ? 2 : 3,\n  );\n}\n',
    );
    git(root, 'commit', '-qam', 'spread');
    refactor(root, ['open', 'src/a.test.ts']);
    writeFileSync(
      path.join(root, 'src/a.ts'),
      'console.log(1, process.argv.length > 99 ? 2 : 3);\n',
    );

    // When the window is closed green, with no mutant red run on the condition
    const { status, stderr } = refactor(root, ['close']);

    // Then it closes: the condition is the one the tests already ran over
    expect(stderr).not.toContain('Conditions the window put in');
    expect(status).toBe(0);
  });

  it('asks no red for a condition put into a test the window was opened on, which Stryker never mutates', () => {
    // Given a window opened on its tests, in which src/a.test.ts gained a helper with a condition
    const root = checkout();
    refactor(root, ['open', '--tests', 'src/a.test.ts']);
    writeFileSync(
      path.join(root, 'src/a.test.ts'),
      `const open = (foods) => foods.length > 0 && foods;\n${ORIGINAL}`,
    );

    // When the window is closed green, with no mutant red run on the condition
    const { status, stderr } = refactor(root, ['close']);

    // Then it closes: the tests that ran green before and after are its check
    expect(stderr).not.toContain('Conditions the window put in');
    expect(status).toBe(0);
  });

  it('rolls a test the window was opened on back to the window’s start when it closes red', () => {
    // Given a window opened on its tests, in which src/a.test.ts was rewritten, and a Jest that fails
    const root = checkout();
    refactor(root, ['open', '--tests', 'src/a.test.ts']);
    writeFileSync(path.join(root, 'src/a.test.ts'), REFACTORED);
    standIn(root, 'jest', 'echo "jest: failed" >&2\nexit 1');

    // When the window is closed
    const { status } = refactor(root, ['close']);

    // Then the test is as the window found it
    expect(status).not.toBe(0);
    expect(read(root, 'src/a.test.ts')).toBe(ORIGINAL);
  });

  it('says no condition was put in when a window changed none', () => {
    // Given an open window in which src/a.ts was refactored without a condition
    const root = checkout();
    refactor(root, ['open', 'src/a.test.ts']);
    writeFileSync(path.join(root, 'src/a.ts'), REFACTORED);

    // When the window is closed green
    const { stdout } = refactor(root, ['close']);

    // Then there is no list of conditions
    expect(stdout).not.toContain('Conditions the window put in');
  });

  it.each([
    ['the tests fail', 'jest'],
    ['the types do not check', 'tsc'],
    ['the lint fails', 'eslint'],
  ])('rolls the source back to the window’s start when %s', (_, tool) => {
    // Given an open window in which a file was changed, one created and one deleted
    const root = checkout();
    refactor(root, ['open', 'src/a.test.ts']);
    writeFileSync(path.join(root, 'src/a.ts'), REFACTORED);
    writeFileSync(path.join(root, 'src/c.ts'), ORIGINAL);
    rmSync(path.join(root, 'src/b.ts'));
    standIn(root, tool, `echo "${tool}: failed" >&2\nexit 1`);

    // When the window is closed
    const { status, stdout, stderr } = refactor(root, ['close']);

    // Then each file is as the window found it, what failed is named, and the window is closed
    expect(status).not.toBe(0);
    expect(read(root, 'src/a.ts')).toBe(ORIGINAL);
    expect(existsSync(path.join(root, 'src/c.ts'))).toBe(false);
    expect(read(root, 'src/b.ts')).toBe(ORIGINAL);
    expect(`${stdout}${stderr}`).toContain(`${tool}: failed`);
    expect(`${stdout}${stderr}`).toContain('rolled back');
    expect(refactor(root, ['status']).stdout).toContain('No refactor window');
  });

  it('rolls back to the window’s start, not to HEAD', () => {
    // Given src/a.ts changed before the window opened, then changed again in it
    const root = checkout();
    writeFileSync(path.join(root, 'src/a.ts'), REFACTORED);
    refactor(root, ['open', 'src/a.test.ts']);
    writeFileSync(path.join(root, 'src/a.ts'), 'export const a = 2 - 1;\n');
    standIn(root, 'jest', 'exit 1');

    // When the window closes red
    refactor(root, ['close']);

    // Then src/a.ts is as the window found it
    expect(read(root, 'src/a.ts')).toBe(REFACTORED);
  });
});
