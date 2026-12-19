import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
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

  it('asks for a new iOS build when the native fingerprint differs from the last build’s', () => {
    // Given the last iOS build recorded at one fingerprint, and main's native code at another
    const { origin, clone } = cloneOfOrigin();
    mkdirSync(path.join(origin, '.claude/skills/verify'), { recursive: true });
    writeFileSync(
      path.join(origin, '.claude/skills/verify/ios-build.json'),
      JSON.stringify({ hash: 'aaaa', built: '2026-12-14' }),
    );
    git(origin, 'add', '-A');
    git(origin, 'commit', '-qm', 'the last build');
    git(clone, 'pull', '-q');

    // When the iPhone handoff is prepared
    const { stdout } = handoff(clone, { HANDOFF_FINGERPRINT: 'echo \'{"hash":"bbbb"}\'' });

    // Then Step 0 starts with a new EAS build, naming the build it replaces
    expect(stdout).toContain('eas build --profile development --platform ios');
    expect(stdout).toContain('2026-12-14');
  });

  it('asks for the new build to be recorded as a file Prettier accepts', () => {
    // Given the last iOS build recorded at one fingerprint, and main's native code at another
    const { clone } = cloneOfOrigin();
    mkdirSync(path.join(clone, '.claude/skills/verify'), { recursive: true });
    writeFileSync(
      path.join(clone, '.claude/skills/verify/ios-build.json'),
      JSON.stringify({ hash: 'aaaa', built: '2026-12-14' }),
    );

    // When the handoff's record command is run as printed
    const { stdout } = handoff(clone, { HANDOFF_FINGERPRINT: 'echo \'{"hash":"bbbb"}\'' });
    const record = /record it: (echo .* > \.claude\/skills\/verify\/ios-build\.json)/.exec(stdout);
    spawnSync('bash', ['-c', record?.[1] ?? 'false'], { cwd: clone, env: ISOLATED });

    // Then the file it writes passes Prettier's check, which CI runs
    const prettier = spawnSync(
      path.join(__dirname, '../node_modules/.bin/prettier'),
      ['--check', '.claude/skills/verify/ios-build.json'],
      { cwd: clone, env: ISOLATED, encoding: 'utf8' },
    );
    expect(record).not.toBeNull();
    expect(prettier.status).toBe(0);
  });

  it('stops, saying how to start one, while no Metro answers on its port', () => {
    // Given a checkout at origin/main, and nothing listening on the Metro port
    const { clone } = cloneOfOrigin();

    // When the iPhone handoff is prepared
    const { status, stderr } = handoff(clone, {
      HANDOFF_FINGERPRINT: 'echo \'{"hash":"aaaa"}\'',
      METRO_PORT: '1',
    });

    // Then it stops before Step 0, naming the start command for that port
    expect(status).toBe(1);
    expect(stderr).toContain('METRO_PORT=1 .claude/skills/debug/scripts/metro.sh');
  });

  it('prints Step 0 with the URL to open, on Metro’s own port, once Metro answers', async () => {
    // Given a checkout at origin/main, its native code the last build's, and a Metro answering
    const { clone } = cloneOfOrigin();
    mkdirSync(path.join(clone, '.claude/skills/verify'), { recursive: true });
    writeFileSync(
      path.join(clone, '.claude/skills/verify/ios-build.json'),
      JSON.stringify({ hash: 'aaaa', built: '2026-12-14' }),
    );
    const metro = createServer((_, response) => response.end('packager-status:running'));
    await new Promise<void>((resolve) => metro.listen(0, resolve));
    const { port } = metro.address() as AddressInfo;

    // When the iPhone handoff is prepared
    const { status, stdout } = await new Promise<{ status: number | null; stdout: string }>(
      (resolve) => {
        let out = '';
        const child = spawn(SCRIPT, [clone], {
          env: {
            ...ISOLATED,
            HANDOFF_FINGERPRINT: 'echo \'{"hash":"aaaa"}\'',
            METRO_PORT: `${port}`,
          },
        });
        child.stdout.on('data', (chunk) => (out += chunk));
        child.on('close', (code) => resolve({ status: code, stdout: out }));
      },
    );
    metro.close();

    // Then Step 0 names the URL on that port, asks for no build, and warns off 8081
    expect(status).toBe(0);
    expect(stdout).toMatch(new RegExp(`Step 0: .*http://[0-9.]+:${port}`));
    expect(stdout).not.toContain('eas build');
    expect(stdout).toContain('8081');
  });
});
