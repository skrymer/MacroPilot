#!/usr/bin/env node
// Remembers the long-lived processes a Claude session starts (Metro, an emulator) so that they stop
// with it, instead of holding memory and a port until someone finds them.
//
//   owned-procs.mjs record <pid> <label>   by the script that started it; the owner is this
//                                          session (CLAUDE_CODE_SESSION_ID) and its Claude (CLAUDE_PID)
//   owned-procs.mjs end                    the SessionEnd hook: stops what the ending session recorded
//   owned-procs.mjs sweep                  stops what a session that is gone left (a crash skips end)
//   owned-procs.mjs live <label>           prints `pid label` of each recorded <label> still running,
//                                          for refactor.mjs's close, which refuses beside an emulator
//
// - A record is one file per pid in the common git dir, so every worktree of the clone shares them.
// - What is stopped is the recorded pid and every process under it: `metro.sh` runs `npx expo`,
//   which runs Metro, which runs nativewind's workers. TERM first, KILL after 5 s.
// - A record names the process's start time, so a pid reused after a reboot or a long run is never
//   stopped in its place; such a record is only forgotten.
// - Another live session's processes are never touched.
import { execFileSync } from 'node:child_process';
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';

const dir = () =>
  process.env.OWNED_PROCS_DIR ??
  path.join(
    execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], {
      encoding: 'utf8',
    }).trim(),
    'owned-procs',
  );

/** The start time of `pid` in clock ticks since boot, or undefined when there is no such process. */
const startOf = (pid) => {
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, 'utf8');
    // Fields after the command, which is in parentheses and may hold spaces.
    return stat.slice(stat.lastIndexOf(')') + 2).split(' ')[19];
  } catch {
    return undefined;
  }
};

const parentOf = (pid) => {
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, 'utf8');
    return Number(stat.slice(stat.lastIndexOf(')') + 2).split(' ')[1]);
  } catch {
    return undefined;
  }
};

const isAlive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code === 'EPERM';
  }
};

/** `pid` and every process under it. */
const treeOf = (pid) => {
  const all = readdirSync('/proc')
    .filter((n) => /^\d+$/.test(n))
    .map(Number);
  const tree = [pid];
  for (let i = 0; i < tree.length; i++) {
    for (const p of all) if (parentOf(p) === tree[i]) tree.push(p);
  }
  return tree;
};

const signal = (pids, sig) => {
  for (const p of pids) {
    try {
      process.kill(p, sig);
    } catch {}
  }
};

const stop = (pid) => {
  const tree = treeOf(pid);
  signal(tree, 'SIGTERM');
  const until = Date.now() + 5000;
  while (Date.now() < until && tree.some(isRunning)) {
    execFileSync('sleep', ['0.1']);
  }
  signal(tree.filter(isRunning), 'SIGKILL');
};

/** Alive and not a zombie waiting for its parent. */
const isRunning = (pid) => {
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, 'utf8');
    return stat.slice(stat.lastIndexOf(')') + 2)[0] !== 'Z';
  } catch {
    return false;
  }
};

const records = () => {
  let names;
  try {
    names = readdirSync(dir()).filter((n) => n.endsWith('.json'));
  } catch {
    return [];
  }
  return names.flatMap((name) => {
    const file = path.join(dir(), name);
    try {
      return [{ file, ...JSON.parse(readFileSync(file, 'utf8')) }];
    } catch {
      return [];
    }
  });
};

/** Stops the record's process when it is still the one recorded, and forgets the record. */
const settle = (record) => {
  if (startOf(record.pid) === record.start) {
    stop(record.pid);
    console.log(`owned-procs: stopped ${record.label} (pid ${record.pid})`);
  }
  rmSync(record.file, { force: true });
};

const [command, ...args] = process.argv.slice(2);
if (command === 'record') {
  const [pid, label] = args;
  const start = process.env.OWNED_PROCS_START ?? startOf(pid);
  if (!pid || !label || start === undefined) {
    console.error('usage: owned-procs.mjs record <live pid> <label>');
    process.exit(2);
  }
  mkdirSync(dir(), { recursive: true });
  writeFileSync(
    path.join(dir(), `${pid}.json`),
    JSON.stringify({
      pid: Number(pid),
      label,
      start,
      session: process.env.CLAUDE_CODE_SESSION_ID ?? '',
      owner: Number(process.env.CLAUDE_PID ?? process.ppid),
    }),
  );
} else if (command === 'end') {
  let session = '';
  let reason = '';
  try {
    ({ session_id: session = '', reason = '' } = JSON.parse(readFileSync(0, 'utf8')));
  } catch {}
  const own = records().filter((record) => session && record.session === session);
  for (const record of own) settle(record);
  // What the hook heard, so that it can be seen to have fired: a session's id may change on /clear.
  // Only where something was ever recorded.
  const stopped = own.map((record) => `${record.label} (pid ${record.pid})`).join(', ');
  if (existsSync(dir())) {
    appendFileSync(
      path.join(dir(), 'end.log'),
      `${new Date().toISOString()} session ${session} (${reason}): stopped ${stopped || 'nothing'}\n`,
    );
  }
} else if (command === 'sweep') {
  for (const record of records()) {
    if (startOf(record.pid) !== record.start) rmSync(record.file, { force: true });
    else if (!isAlive(record.owner)) settle(record);
  }
} else if (command === 'live') {
  for (const record of records()) {
    if (record.label === args[0] && startOf(record.pid) === record.start) {
      console.log(`${record.pid} ${record.label}`);
    }
  }
} else {
  console.error('usage: owned-procs.mjs record <pid> <label> | end | sweep | live <label>');
  process.exit(2);
}
