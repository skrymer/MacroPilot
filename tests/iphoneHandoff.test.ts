import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const SCRIPT = path.join(__dirname, '../.claude/skills/verify/scripts/iphone-handoff.sh');

/** The environment without git's own variables, which a git hook sets and git obeys over the cwd. */
const ISOLATED = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')),
);

const git = (cwd: string, ...args: string[]) =>
  spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], {
    cwd,
    env: ISOLATED,
    encoding: 'utf8',
  });

/** Commits `file` to `root`. */
const commit = (root: string, file: string) => {
  mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  writeFileSync(path.join(root, file), `${file}\n`);
  git(root, 'add', '-A');
  git(root, 'commit', '-qm', file);
};

/** A clone of a fresh origin with one commit, so the clone's HEAD is origin/main. */
const cloneOfOrigin = () => {
  const origin = mkdtempSync(path.join(tmpdir(), 'origin-'));
  git(origin, 'init', '-q', '-b', 'main');
  commit(origin, 'app/index.tsx');
  const clone = path.join(mkdtempSync(path.join(tmpdir(), 'serving-')), 'clone');
  git(path.dirname(clone), 'clone', '-q', origin, clone);
  return { origin, clone };
};

const handoff = (checkout: string, env: Record<string, string> = {}) =>
  spawnSync(SCRIPT, [checkout], { env: { ...ISOLATED, ...env }, encoding: 'utf8' });

describe('iphone-handoff.sh', () => {
  it('refuses to hand over from a checkout behind origin/main', () => {
    // Given a checkout one commit behind origin/main
    const { origin, clone } = cloneOfOrigin();
    commit(origin, 'app/history.tsx');

    // When the iPhone handoff is prepared from it
    const { status, stderr } = handoff(clone);

    // Then it is refused, saying how far behind it is
    expect(status).toBe(1);
    expect(stderr).toContain('1 commit behind origin/main');
  });
});
