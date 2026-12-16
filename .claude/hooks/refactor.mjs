// The refactor window: a refactor checked by the tests that cover it, not judged write by write.
//
// Probity judges a write from the last 20 events and the target file alone, so it refuses refactors
// it cannot see are ones: an extraction into another file, an existing component swapped in. The
// window replaces its judgement with a deterministic check at both ends.
//
//   node .claude/hooks/refactor.mjs open <test path>...   the named tests must pass, with no test
//                                                         file changed since HEAD; the guarded
//                                                         files are snapshotted
//   node .claude/hooks/refactor.mjs close                 the same tests, Jest's tests related to
//                                                         the changed sources, `tsc --noEmit -p .`
//                                                         and ESLint on the changed files; any failure
//                                                         restores the snapshot. Green, it still
//                                                         refuses, the window left open, while a
//                                                         condition the window put in has no red
//                                                         mutant-red.sh recorded against its file
//                                                         (one only re-indented is not put in).
//                                                         It refuses to start, the window left open,
//                                                         while this checkout's Metro or an emulator
//                                                         this clone recorded runs (#556)
//   node .claude/hooks/refactor.mjs open --tests <test path>...
//                                                         the same, and the named tests are refactored
//                                                         themselves: a write to one goes through when
//                                                         test-refactor.mjs finds the same tests, every
//                                                         assertion kept in its own test and none
//                                                         skipped or focused; close asks no red for a
//                                                         condition in them (#468)
//   node .claude/hooks/refactor.mjs close --roll-back     restores the snapshot and closes
//   node .claude/hooks/refactor.mjs status
//
// While a window is open, probity.sh lets a write to that checkout through unjudged, except a write
// to a test, which it judges as ever unless the window was opened with --tests on it. A window lasts 30 minutes; after that probity judges again,
// and only `close` ends it.
//
// - The checkout is the one the command is run from (`git rev-parse --show-toplevel` of the working
//   directory), as probity.sh follows the checkout of the file. A window opened in a worktree is
//   that worktree's alone: its state lives in the worktree's own git dir.
// - The tools are the checkout's own node_modules/.bin/{jest,tsc,eslint}, so the tests can stand
//   them in, as they do probity.
// - The guarded set is the Bash guard's (`bash-write-guard.sh hashes`), which reads probity's
//   `files` globs. The snapshot is each file's blob, written to git's object store, so a restore
//   never depends on a copy elsewhere. A red close records what it restored as
//   `refactor-window-restored` in the git dir, so the guard does not take the rollback for a Bash
//   write and undo it.
// - REFACTOR_NOW, in seconds since the epoch, stands in for the clock (tests only).
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const LIFETIME = 30 * 60;
const HOOKS = path.dirname(fileURLToPath(import.meta.url));
const GUARD = path.join(HOOKS, 'bash-write-guard.sh');
const TEST = /\.test\.tsx?$/;

const now = () => Number(process.env.REFACTOR_NOW ?? Math.floor(Date.now() / 1000));

const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' });

const refuse = (message) => {
  console.error(message);
  process.exit(1);
};

let root;
try {
  root = git(process.cwd(), 'rev-parse', '--show-toplevel').trim();
} catch {
  refuse('Not in a git checkout: run refactor.mjs from the checkout the refactor is in.');
}
const gitPath = (name) =>
  git(root, 'rev-parse', '--path-format=absolute', '--git-path', name).trim();
const STATE = gitPath('refactor-window');
const RESTORED = gitPath('refactor-window-restored');
/** Where mutant-red.sh records each red, as `<source>\t<the text it mutated>`; a window's open clears it. */
const REDS = gitPath('refactor-window-reds');

/** Every guarded file's blob, by path; `write` also stores each blob in git's object store. */
const hashes = (write) => {
  const out = execFileSync('bash', [GUARD, 'hashes', root, ...(write ? ['-w'] : [])], {
    encoding: 'utf8',
  });
  return new Map(
    out
      .split('\n')
      .filter(Boolean)
      .map((line) => line.split('\t')),
  );
};

/** Runs one of the checkout's own tools in the root, its output passed through as it is. */
const run = (tool, args) => {
  const { status } = spawnSync(path.join(root, 'node_modules/.bin', tool), args, {
    cwd: root,
    stdio: 'inherit',
  });
  return status === 0;
};

/**
 * Runs the named tests by their paths. Jest otherwise takes each as a pattern, and an Expo Router
 * group's parentheses, `app/(tabs)/…`, make one that matches no file: the run passes on the rest.
 */
const jest = (tests) => run('jest', [...tests, '--runTestsByPath']);

const readState = () => (existsSync(STATE) ? JSON.parse(readFileSync(STATE, 'utf8')) : undefined);

/** The files, by path, whose blob differs between the snapshot and now. */
const changes = (before, after) =>
  [...new Set([...before.keys(), ...after.keys()])]
    .filter((p) => before.get(p) !== after.get(p))
    .sort();

/** Test files changed since HEAD, untracked ones included. */
const changedTests = () => {
  const entries = git(root, 'status', '--porcelain', '-z', '--untracked-files=all').split('\0');
  const paths = [];
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    if (!entry) continue;
    paths.push(entry.slice(3));
    // A rename or copy is followed by the path it came from.
    if (/^[RC]/.test(entry)) paths.push(entries[++i]);
  }
  return paths.filter((p) => TEST.test(p));
};

const open = (args) => {
  // `--tests`: the named tests are themselves refactored, each write to one let through when
  // test-refactor.mjs finds every test and assertion kept (#468).
  const refactorsTests = args.includes('--tests');
  const tests = args.filter((arg) => arg !== '--tests');
  const state = readState();
  if (state)
    refuse(
      `A refactor window is already open in ${root}, since ${new Date(state.openedAt * 1000).toISOString()}: close it first (node .claude/hooks/refactor.mjs close).`,
    );
  if (tests.length === 0)
    refuse(
      'Name the tests that cover the code: node .claude/hooks/refactor.mjs open <test path>...',
    );
  // Jest takes a directory by path and runs nothing of it, so the window would open and close on no test.
  const notTests = tests.filter((p) => !TEST.test(p));
  if (notTests.length > 0)
    refuse(
      `Refused: name test files, not directories or other paths:\n${notTests.map((p) => `  ${p}`).join('\n')}`,
    );
  const changed = changedTests();
  if (changed.length > 0)
    refuse(
      `Refused: a window opens only on committed tests, and these differ from HEAD:\n${changed.map((p) => `  ${p}`).join('\n')}\nCommit them first.`,
    );
  if (!jest(tests)) refuse('Refused: the tests that cover the code must pass first.');
  const snapshot = gitPath('refactor-window-snapshot');
  writeFileSync(snapshot, [...hashes(true)].map(([p, blob]) => `${p}\t${blob}\n`).join(''));
  rmSync(RESTORED, { force: true });
  rmSync(REDS, { force: true });
  rmSync(MEASURED, { force: true });
  writeFileSync(
    STATE,
    JSON.stringify({ root, tests, refactorsTests, openedAt: now(), snapshot }, null, 2),
  );
  console.log(
    `Refactor window open in ${root} for ${LIFETIME / 60} minutes: probity lets production writes through unjudged, ${refactorsTests ? `and a write to ${tests.join(' ')} that keeps every test and assertion` : 'tests excepted'}.\nClose it with: node .claude/hooks/refactor.mjs close (it reruns ${tests.join(' ')}, tsc and ESLint, and rolls back if any fails).`,
  );
};

/** What a window did to one file: its lines against the snapshot's blob, or that the file is new or gone. */
const windowDiff = (file, blob) => {
  const now = path.join(root, file);
  if (blob === undefined) return `--- ${file}: new in the window`;
  if (!existsSync(now)) return `--- ${file}: deleted in the window`;
  const then = path.join(tmpdir(), `refactor-before-${process.pid}-${path.basename(file)}`);
  writeFileSync(then, execFileSync('git', ['cat-file', 'blob', blob], { cwd: root }));
  const out = spawnSync('git', ['diff', '--no-index', '--unified=2', '--', then, now], {
    encoding: 'utf8',
  }).stdout;
  rmSync(then, { force: true });
  return `--- ${file}\n${out
    .split('\n')
    .filter((line) => !/^(diff --git|index |--- |\+\+\+ )/.test(line))
    .join('\n')}`;
};

/** A line that decides something: an `if`, a `&&` or `||`, or a ternary. `?.` and `??` are not one. */
const DECIDES = /\b(?:if|while)\s*\(|&&|\|\||\s\?\s/;

/**
 * The lines a window put in that decide something, from its printed diff. A green close says nothing
 * of a guard no test pins: on #363 a window added a second way to the same result and kept the guard
 * that skipped the first, which then changed nothing, and Stryker found it two gates later. A line
 * whose trimmed text the same diff removed was only re-indented, and the tests already ran over it
 * (the user's word, 11 December 2026: on #486 a dead wrapper's removal moved four conditions in, two
 * of them pixels no Jest test can show). So is one whose text, spaces aside, is a run of removed lines
 * joined, as Prettier joins a call it moved out until it fits, dropping its trailing comma (on #486,
 * the dots' radius).
 */
const conditionsPutIn = (file, diff) => {
  const lines = diff.split('\n');
  const bare = (text) => text.replace(/\s+/g, '').replace(/,([)\]}])/g, '$1');
  const removedRuns = new Set();
  lines.forEach((_, start) => {
    let joined = '';
    for (let i = start; lines[i]?.startsWith('-'); i++) {
      joined += lines[i].slice(1);
      removedRuns.add(bare(joined));
    }
  });
  return lines
    .filter((line) => line.startsWith('+') && DECIDES.test(line))
    .filter((line) => !removedRuns.has(bare(line.slice(1))))
    .map((line) => ({ file, line: line.slice(1).trim() }));
};

/** The reds mutant-red.sh recorded since the window opened, each its source and the text it mutated. */
const reds = () =>
  existsSync(REDS)
    ? readFileSync(REDS, 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((line) => {
          const [file, from] = line.split('\t');
          return { file, from };
        })
    : [];

/** Where `measured` records each pixel measurement, as `<source>\t<the condition's text>\t<photo>`. */
const MEASURED = gitPath('refactor-window-measured');

/** The measurements recorded since the window opened, each its source and the condition's text. */
const measurements = () =>
  existsSync(MEASURED)
    ? readFileSync(MEASURED, 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((line) => {
          const [file, from] = line.split('\t');
          return { file, from };
        })
    : [];

/** A string literal holding class names alone, as NativeWind reads them. */
const CLASSES = String.raw`(?:'[a-z0-9 :/.%#\[\]-]*'|"[a-z0-9 :/.%#\[\]-]*")`;
/** A line whose one condition has only such literals for arms: a ternary between two, or `&&` before one. */
const PICKS_A_CLASS = new RegExp(
  String.raw`^[^?&|]*(?:\s\?\s*${CLASSES}\s*:\s*${CLASSES}|&&\s*${CLASSES})[^?&|]*$`,
);

/**
 * A condition is shown pinned by a red recorded against its file, of text the line holds, or, when its
 * arms are only className literals, which no Jest test can show, by a pixel measurement recorded so
 * (#490's simplify bent two such cleanups to get reds; the user's word, 12 December 2026).
 */
const unpinned = (conditions, recorded, measured) =>
  conditions.filter(
    ({ file, line }) =>
      !recorded.some((red) => red.file === file && line.includes(red.from)) &&
      !(PICKS_A_CLASS.test(line) && measured.some((m) => m.file === file && line.includes(m.from))),
  );

const toRun = ({ file, line }) =>
  `  ${file}: ${line}\n    .claude/skills/rn-dev/scripts/mutant-red.sh ${file} "<the condition>" "<it made true or false>" <a test> "<its name>"`;

/** Puts each changed file back as the snapshot has it, and records it so the Bash guard leaves it. */
const restore = (changed, before) => {
  for (const p of changed) {
    const file = path.join(root, p);
    const blob = before.get(p);
    if (blob === undefined) {
      rmSync(file, { force: true });
    } else {
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, execFileSync('git', ['cat-file', 'blob', blob], { cwd: root }));
    }
  }
  writeFileSync(RESTORED, changed.map((p) => `${p}\t${before.get(p) ?? ''}\n`).join(''));
};

/**
 * This checkout's Metro, and the emulator this clone's sessions started, each a `pid args` line. A
 * close beside them runs the window's tests on a loaded machine: on #556 one closed red on 18 tests
 * the window never touched, timing out beside a qemu at 418% CPU, and the refactor was rolled back.
 */
const busy = () =>
  [
    execFileSync('bash', [path.join(HOOKS, 'checkout-metro.sh'), root], { encoding: 'utf8' }),
    execFileSync('node', [path.join(HOOKS, 'owned-procs.mjs'), 'live', 'emulator'], {
      cwd: root,
      encoding: 'utf8',
    }),
  ]
    .join('')
    .split('\n')
    .filter(Boolean);

const close = (args) => {
  const state = readState();
  if (!state) refuse(`No refactor window is open in ${root}.`);
  const running = args.includes('--roll-back') ? [] : busy();
  if (running.length > 0)
    refuse(
      `Refused: stop this checkout's Metro and the emulator before a close runs the tests (kill by pid, never pkill -f; adb emu kill for the emulator). The window stays open:\n${running.map((line) => `  ${line.trim().split(/\s+/).slice(0, 2).join(' ')}`).join('\n')}`,
    );
  const before = new Map(
    readFileSync(state.snapshot, 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((line) => line.split('\t')),
  );
  const changed = changes(before, hashes(false));
  // The way out of a window a condition holds open: the refactor goes, the window with it.
  if (args.includes('--roll-back')) {
    restore(changed, before);
    rmSync(STATE, { force: true });
    rmSync(state.snapshot, { force: true });
    console.log(
      `Rolled back to the window's start, and the window is closed:\n${changed.map((p) => `  ${p}`).join('\n') || '  nothing'}`,
    );
    return;
  }
  const linted = changed.filter((p) => existsSync(path.join(root, p)));
  // The named tests are the author's choice: on #467 a shared hook's window ran some of its callers'
  // tests, and four others, red, were found one at a time after.
  const sources = linted.filter((p) => !TEST.test(p));
  const failed = [
    jest(state.tests) ? undefined : `the tests (${state.tests.join(' ')})`,
    sources.length === 0 || run('jest', ['--findRelatedTests', ...sources, '--passWithNoTests'])
      ? undefined
      : `the tests related to ${sources.join(' ')}`,
    run('tsc', ['--noEmit', '-p', '.']) ? undefined : 'the type check',
    linted.length === 0 || run('eslint', linted) ? undefined : `ESLint on ${linted.join(' ')}`,
  ].filter(Boolean);
  const end = () => {
    rmSync(STATE, { force: true });
    rmSync(state.snapshot, { force: true });
  };
  if (failed.length === 0) {
    // Green says nothing of a line the tests do not pin (on #326 a window closed green over a
    // rewrite that offered a fibre the rule did not): the diff is printed to be read.
    const diffs = changed.map((p) => [p, windowDiff(p, before.get(p))]);
    for (const [, diff] of diffs) console.log(diff);
    // A condition the window put in stays open until a test is shown to notice it: on six of epic 5's
    // issues one rode in unpinned, and Stryker or code review found it later.
    // A test the window was opened on is not asked: Stryker never mutates a test, and its own run,
    // green before and after, is its check (#468).
    const refactoredTests = state.refactorsTests ? state.tests : [];
    const open = unpinned(
      diffs
        .filter(([p]) => !refactoredTests.includes(p))
        .flatMap(([p, diff]) => conditionsPutIn(p, diff)),
      reds(),
      measurements(),
    );
    if (open.length > 0) {
      refuse(
        `Conditions the window put in: for each, show a test notices it with mutant-red.sh (rn-dev, *Test strategy*), which records the red, or delete it, then close again. The window stays open; close --roll-back undoes the refactor instead:\n${open.map(toRun).join('\n')}`,
      );
    }
    end();
    console.log(
      `Refactor window closed in ${root}. Changed in it:\n${changed.map((p) => `  ${p}`).join('\n') || '  nothing'}`,
    );
    return;
  }
  restore(changed, before);
  end();
  refuse(
    `Failed: ${failed.join(', ')}. The source was rolled back to the window's start, and the window is closed:\n${changed.map((p) => `  ${p}`).join('\n')}`,
  );
};

const status = () => {
  const state = readState();
  if (!state) {
    console.log(`No refactor window is open in ${root}.`);
    return;
  }
  const left = state.openedAt + LIFETIME - now();
  console.log(
    left > 0
      ? `A refactor window is open in ${root}, ${Math.ceil(left / 60)} minutes left, for ${state.tests.join(' ')}.`
      : `The refactor window in ${root} has expired: probity judges every write again. Close it (node .claude/hooks/refactor.mjs close) to keep or roll back what it changed.`,
  );
};

/** Records a pixel measurement of a condition in an open window: its file, its text, the photo. */
const measured = ([file, from, photo]) => {
  if (!readState()) refuse(`No refactor window is open in ${root}.`);
  if (!file || !from || !photo || !existsSync(photo))
    refuse(
      'Usage: node .claude/hooks/refactor.mjs measured <source> "<the condition>" <the photo that measures it>',
    );
  writeFileSync(MEASURED, `${file}\t${from}\t${photo}\n`, { flag: 'a' });
  console.log(`Recorded: ${file}: ${from}, measured in ${photo}`);
};

const [command, ...args] = process.argv.slice(2);
if (command === 'open') open(args);
else if (command === 'close') close(args);
else if (command === 'status') status();
else if (command === 'measured') measured(args);
else
  refuse('Usage: node .claude/hooks/refactor.mjs open <test path>... | close | status | measured');
