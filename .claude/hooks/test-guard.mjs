// PreToolUse on Write and Edit, run by test-guard.sh: a write that would change or remove a committed
// test is refused, unless probity judges the file: then probity decides whether the change follows a
// decided change of behaviour or only weakens the test (probity.config.ts, *A change to an existing
// test*). A test not yet committed stays the agent's to change, and adding a test beside the
// committed ones is always let through.
//
// Which committed tests a write changes is committed-tests.mjs's.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import picomatch from 'picomatch';
import { changedCommittedTests, checkoutOf } from './committed-tests.mjs';

const call = JSON.parse(readFileSync(0, 'utf8') || '{}');
const input = call.tool_input ?? {};
const file = input.file_path;
if (typeof file !== 'string' || !/\.test\.tsx?$/.test(file)) process.exit(0);

const top = checkoutOf(file);
if (!top) process.exit(0);

/** The file as the write would leave it, or undefined when the write cannot apply. */
const after = () => {
  if (call.tool_name === 'Write') return input.content;
  if (call.tool_name !== 'Edit' || !existsSync(file)) return undefined;
  const now = readFileSync(file, 'utf8');
  const { old_string: from, new_string: to, replace_all: all } = input;
  if (typeof from !== 'string' || typeof to !== 'string' || !now.includes(from)) return undefined;
  return all ? now.split(from).join(to) : now.replace(from, () => to);
};
const written = after();
if (typeof written !== 'string') process.exit(0);

const changed = changedCommittedTests(file, written);

/**
 * Whether probity judges `file`: its config's `files` globs, read as the quoted strings of each
 * `files: [...]`, take it in and no negation among them leaves it out. Probity then decides whether a
 * changed test follows a decided change of behaviour or only weakens it (probity.config.ts).
 */
const probityJudges = () => {
  const config = path.join(top, 'probity.config.ts');
  if (!existsSync(config)) return false;
  const relative = path.relative(top, file);
  return [...readFileSync(config, 'utf8').matchAll(/files:\s*\[([^\]]*)\]/g)].some(([, list]) => {
    const globs = [...list.matchAll(/'([^']+)'|"([^"]+)"/g)].map(([, one, two]) => one ?? two);
    const taken = globs.filter((glob) => !glob.startsWith('!'));
    const left = globs.filter((glob) => glob.startsWith('!')).map((glob) => glob.slice(1));
    return picomatch(taken)(relative) && !(left.length > 0 && picomatch(left)(relative));
  });
};

if (changed.length > 0 && probityJudges()) process.exit(0);

if (changed.length > 0) {
  process.stderr.write(
    [
      `This write would change or remove ${changed.length === 1 ? 'a committed test' : 'committed tests'}:`,
      ...changed.map((key) => `  - ${key}`),
      "A committed test is the user's to change (CLAUDE.md). Add a test with Edit, beside the others",
      'and leaving them as they are. A committed one only the user can change: their yes in chat does',
      'not get a write past this guard, so ask with the exact `! <command>` for them to type in the',
      'same message, end the turn, and check `git status` and the diff when they come back.',
      '',
    ].join('\n'),
  );
  process.exit(2);
}
