import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const NEW_CLASSES = path.join(__dirname, 'new-classes.sh');
const METRO = path.join(__dirname, 'metro.sh');

/**
 * The environment without git's own variables. A git hook (the pre-push one runs this suite) sets
 * `GIT_DIR` and friends, and git obeys them over the working directory: these throwaway repos would
 * commit into the real one and mark it bare (they did, once).
 */
const ISOLATED = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')),
);

const git = (root: string, ...args: string[]) =>
  spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], {
    cwd: root,
    env: ISOLATED,
    encoding: 'utf8',
  });

/** A checkout whose `main` holds one screen, drawn with `bg-ground` and `h-grid-2`. */
const checkout = () => {
  const root = mkdtempSync(path.join(tmpdir(), 'new-classes-'));
  mkdirSync(path.join(root, 'src'));
  writeFileSync(
    path.join(root, 'src/Card.tsx'),
    'export const Card = () => <View className="bg-ground h-grid-2" />;\n',
  );
  git(root, 'init', '-q', '-b', 'main');
  git(root, 'add', '-A');
  git(root, 'commit', '-qm', 'base');
  return root;
};

const marker = (root: string) => path.join(root, 'metro-cleared');

const run = (root: string) =>
  spawnSync('bash', [NEW_CLASSES, 'main'], {
    cwd: root,
    env: { ...ISOLATED, METRO_CLEARED: marker(root) },
    encoding: 'utf8',
  });

/** Sets `file`'s modified time `seconds` from now. */
const touch = (file: string, seconds: number) => {
  if (!existsSync(file)) writeFileSync(file, '');
  const at = Date.now() / 1000 + seconds;
  utimesSync(file, at, at);
};

describe('new-classes.sh', () => {
  it('refuses to go on while a class no file used before is in the diff, naming it and the restart', () => {
    // Given an edit that draws the card with h-grid-1, which main never used
    const root = checkout();
    writeFileSync(
      path.join(root, 'src/Card.tsx'),
      'export const Card = () => <View className="h-grid-1 bg-ground" />;\n',
    );

    // When the diff is checked
    const { status, stdout, stderr } = run(root);

    // Then it fails, naming the new class alone and how to restart Metro
    expect(status).toBe(1);
    expect(stdout + stderr).toContain('h-grid-1');
    expect(stdout + stderr).not.toMatch(/\bbg-ground\b/);
    expect(stdout + stderr).toContain('.claude/skills/debug/scripts/metro.sh <log> --clear');
  });

  it('lets an edit through that only uses classes main already has', () => {
    // Given an edit that reorders the card's classes
    const root = checkout();
    writeFileSync(
      path.join(root, 'src/Card.tsx'),
      'export const Card = () => <View className="h-grid-2 bg-ground" />;\n',
    );

    // When the diff is checked
    const { status } = run(root);

    // Then it passes
    expect(status).toBe(0);
  });

  it('finds a new class in a file git does not track yet', () => {
    // Given a new screen drawn with bg-within
    const root = checkout();
    writeFileSync(
      path.join(root, 'src/Bar.tsx'),
      'export const Bar = () => <View className={`bg-within`} />;\n',
    );

    // When the diff is checked
    const { status, stdout, stderr } = run(root);

    // Then it fails, naming it
    expect(status).toBe(1);
    expect(stdout + stderr).toContain('bg-within');
  });

  it('lets a new class through once Metro was started with --clear after the edit', () => {
    // Given an edit adding h-grid-1, and a Metro cleared a minute after it
    const root = checkout();
    const card = path.join(root, 'src/Card.tsx');
    writeFileSync(card, 'export const Card = () => <View className="h-grid-1" />;\n');
    touch(card, -60);
    touch(marker(root), 0);

    // When the diff is checked
    const { status } = run(root);

    // Then it passes
    expect(status).toBe(0);
  });

  it('refuses a new class edited in after the last cleared start', () => {
    // Given a Metro cleared a minute before an edit adding h-grid-1
    const root = checkout();
    const card = path.join(root, 'src/Card.tsx');
    touch(marker(root), -60);
    writeFileSync(card, 'export const Card = () => <View className="h-grid-1" />;\n');
    touch(card, 0);

    // When the diff is checked
    const { status } = run(root);

    // Then it fails
    expect(status).toBe(1);
  });
});

describe('metro.sh', () => {
  /** A PATH where nothing listens on the port, and expo is stood in for. */
  const standIns = () => {
    const bin = mkdtempSync(path.join(tmpdir(), 'metro-bin-'));
    const tools = { lsof: 'exit 1', hostname: 'echo 10.0.0.2', npx: 'exit 0' };
    for (const [name, body] of Object.entries(tools)) {
      writeFileSync(path.join(bin, name), `#!/usr/bin/env bash\n${body}\n`);
      chmodSync(path.join(bin, name), 0o755);
    }
    return bin;
  };

  const start = (cleared: string, ...args: string[]) => {
    const log = path.join(mkdtempSync(path.join(tmpdir(), 'metro-log-')), 'metro.log');
    return spawnSync('bash', [METRO, log, ...args], {
      env: { ...ISOLATED, PATH: `${standIns()}:${process.env.PATH}`, METRO_CLEARED: cleared },
      encoding: 'utf8',
    });
  };

  it('marks a start with --clear', () => {
    // Given no mark
    const cleared = path.join(mkdtempSync(path.join(tmpdir(), 'metro-')), 'metro-cleared');

    // When Metro starts with --clear
    start(cleared, '--clear');

    // Then the mark is there
    expect(existsSync(cleared)).toBe(true);
  });

  it('leaves no mark for a start without --clear', () => {
    // Given no mark
    const cleared = path.join(mkdtempSync(path.join(tmpdir(), 'metro-')), 'metro-cleared');

    // When Metro starts without it
    start(cleared);

    // Then there is none
    expect(existsSync(cleared)).toBe(false);
  });
});
