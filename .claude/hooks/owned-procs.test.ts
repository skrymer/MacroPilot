import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const SCRIPT = path.join(__dirname, 'owned-procs.mjs');

/** Runs the script with `args`, its records in `dir`, as the session `session` owned by `owner`. */
const run = (dir: string, args: string[], env: Record<string, string> = {}, input = '') =>
  spawnSync('node', [SCRIPT, ...args], {
    encoding: 'utf8',
    input,
    env: { ...process.env, OWNED_PROCS_DIR: dir, ...env },
  });

/** Whether `pid` is a live process (a zombie counts as gone). */
const alive = (pid: number) => {
  try {
    process.kill(pid, 0);
  } catch {
    return false;
  }
  const r = spawnSync('ps', ['-o', 'stat=', '-p', String(pid)], { encoding: 'utf8' });
  return r.stdout.trim() !== '' && !r.stdout.trim().startsWith('Z');
};

/** A shell with a child of its own, as `metro.sh` has `npx expo` under it. Returns both pids. */
const tree = async () => {
  const shell = spawn('bash', ['-c', 'sleep 300 & echo $!; wait'], { detached: true });
  const child = await new Promise<number>((resolve) =>
    shell.stdout.once('data', (d: Buffer) => resolve(Number(d.toString().trim()))),
  );
  shell.unref();
  return { parent: shell.pid!, child };
};

/** The pid of a process that has already exited: an owner that is gone. */
const goneOwner = () => {
  const r = spawnSync('bash', ['-c', 'echo $$']);
  return r.stdout.toString().trim();
};

/** Waits up to 3 s for `check`. */
const eventually = async (check: () => boolean) => {
  for (let i = 0; i < 30 && !check(); i++) await new Promise((r) => setTimeout(r, 100));
  return check();
};

const records = (dir: string) => readdirSync(dir).filter((f) => f.endsWith('.json'));

describe('owned-procs', () => {
  const started: number[] = [];
  afterAll(() => {
    for (const pid of started) {
      try {
        process.kill(pid, 'SIGKILL');
      } catch {}
    }
  });

  it('stops the process tree its session recorded when the session ends, and forgets it', async () => {
    // Given a Metro-like tree recorded by session A
    const dir = mkdtempSync(path.join(tmpdir(), 'owned-'));
    const { parent, child } = await tree();
    started.push(parent, child);
    run(dir, ['record', String(parent), 'metro'], {
      CLAUDE_CODE_SESSION_ID: 'A',
      CLAUDE_PID: String(process.pid),
    });

    // When session A ends
    const ended = run(dir, ['end'], {}, JSON.stringify({ session_id: 'A' }));

    // Then the shell and its child are gone, and so is the record
    expect(ended.status).toBe(0);
    expect(await eventually(() => !alive(parent) && !alive(child))).toBe(true);
    expect(records(dir)).toEqual([]);
  });

  it('logs each session end it heard, with what it stopped, so the hook can be seen to fire', async () => {
    // Given a tree recorded by session A
    const dir = mkdtempSync(path.join(tmpdir(), 'owned-'));
    const { parent, child } = await tree();
    started.push(parent, child);
    run(dir, ['record', String(parent), 'metro:8081'], {
      CLAUDE_CODE_SESSION_ID: 'A',
      CLAUDE_PID: String(process.pid),
    });

    // When session A ends, for the reason other
    run(dir, ['end'], {}, JSON.stringify({ session_id: 'A', reason: 'other' }));

    // Then end.log names the session, the reason and the process stopped
    expect(readFileSync(path.join(dir, 'end.log'), 'utf8')).toMatch(
      new RegExp(`session A \\(other\\): stopped metro:8081 \\(pid ${parent}\\)`),
    );
  });

  it('leaves another session’s process when a session ends', async () => {
    // Given a tree recorded by session B
    const dir = mkdtempSync(path.join(tmpdir(), 'owned-'));
    const { parent, child } = await tree();
    started.push(parent, child);
    run(dir, ['record', String(parent), 'metro'], {
      CLAUDE_CODE_SESSION_ID: 'B',
      CLAUDE_PID: String(process.pid),
    });

    // When session A ends
    run(dir, ['end'], {}, JSON.stringify({ session_id: 'A' }));

    // Then B's tree runs on, still recorded
    expect(alive(parent)).toBe(true);
    expect(records(dir)).toHaveLength(1);
  });

  it('sweeps a process whose owning session is gone, and keeps one whose owner is alive', async () => {
    // Given one tree recorded by a session whose Claude has exited, and one by a live one
    const dir = mkdtempSync(path.join(tmpdir(), 'owned-'));
    const orphan = await tree();
    const kept = await tree();
    started.push(orphan.parent, orphan.child, kept.parent, kept.child);
    run(dir, ['record', String(orphan.parent), 'metro'], {
      CLAUDE_CODE_SESSION_ID: 'gone',
      CLAUDE_PID: goneOwner(),
    });
    run(dir, ['record', String(kept.parent), 'metro'], {
      CLAUDE_CODE_SESSION_ID: 'live',
      CLAUDE_PID: String(process.pid),
    });

    // When leftovers are swept
    const swept = run(dir, ['sweep']);

    // Then the orphan's tree is stopped and said so, and the live one's runs on
    expect(swept.stdout).toContain(`stopped metro (pid ${orphan.parent})`);
    expect(await eventually(() => !alive(orphan.parent) && !alive(orphan.child))).toBe(true);
    expect(alive(kept.parent)).toBe(true);
    expect(records(dir)).toHaveLength(1);
  });

  it('forgets a record whose pid has been reused by another process, without stopping it', async () => {
    // Given a tree recorded, then its record made to name a start time it never had
    const dir = mkdtempSync(path.join(tmpdir(), 'owned-'));
    const { parent, child } = await tree();
    started.push(parent, child);
    run(dir, ['record', String(parent), 'metro'], {
      CLAUDE_CODE_SESSION_ID: 'A',
      CLAUDE_PID: goneOwner(),
      OWNED_PROCS_START: '1',
    });

    // When leftovers are swept
    run(dir, ['sweep']);

    // Then the process runs on, and the stale record is gone
    expect(alive(parent)).toBe(true);
    expect(records(dir)).toEqual([]);
  });

  it('lists the recorded processes of one label still running, leaving out one whose pid was reused', async () => {
    // Given an emulator recorded and running, a second one whose pid was reused, and a Metro
    const dir = mkdtempSync(path.join(tmpdir(), 'owned-'));
    const emulator = await tree();
    const reused = await tree();
    const metro = await tree();
    started.push(
      emulator.parent,
      emulator.child,
      reused.parent,
      reused.child,
      metro.parent,
      metro.child,
    );
    const owner = { CLAUDE_CODE_SESSION_ID: 'A', CLAUDE_PID: String(process.pid) };
    run(dir, ['record', String(emulator.parent), 'emulator'], owner);
    run(dir, ['record', String(reused.parent), 'emulator'], { ...owner, OWNED_PROCS_START: '1' });
    run(dir, ['record', String(metro.parent), 'metro:8081'], owner);

    // When the running emulators are asked for
    const live = run(dir, ['live', 'emulator']);

    // Then only the first is printed, by its pid and label
    expect(live.status).toBe(0);
    expect(live.stdout).toBe(`${emulator.parent} emulator\n`);
  });

  it('does nothing when there are no records', () => {
    // Given a directory that does not exist yet
    const dir = path.join(mkdtempSync(path.join(tmpdir(), 'owned-')), 'none');

    // When a session ends and leftovers are swept
    const ended = run(dir, ['end'], {}, JSON.stringify({ session_id: 'A' }));
    const swept = run(dir, ['sweep']);

    // Then both succeed quietly
    expect([ended.status, swept.status]).toEqual([0, 0]);
    expect(existsSync(dir)).toBe(false);
  });
});
