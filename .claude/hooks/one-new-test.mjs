// Called by probity.sh before probity is asked: an Edit or Write of a test file is refused when the
// file would hold more than one test HEAD's lacks. Probity allows one new test per write and rolls
// back a write with two, an LLM call each time: four sightings by #395 (post-mortem ledger). A test
// not committed yet counts as new, so each green is committed before the next red (rn-dev).
// Tool call on stdin; run from the file's checkout.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const call = JSON.parse(readFileSync(0, 'utf8'));
const input = call.tool_input ?? {};
const file = input.file_path;
const relative = file ? path.relative(process.cwd(), file) : '';
if (!/\.test\.tsx?$/.test(relative) || relative.startsWith('..')) process.exit(0);

/** The file as it would read after the call, or nothing when the call cannot be applied. */
function after() {
  if (call.tool_name === 'Write') return input.content;
  if (call.tool_name !== 'Edit' || !existsSync(file)) return undefined;
  const before = readFileSync(file, 'utf8');
  if (!before.includes(input.old_string)) return undefined;
  return input.replace_all
    ? before.split(input.old_string).join(input.new_string)
    : before.replace(input.old_string, () => input.new_string);
}

/** Each test's name: `it('…'`, `test('…'`, and an `it.each([…])('…'` after its table. */
const names = (text) =>
  [...text.matchAll(/(?:\b(?:it|test)|\]\))\(\s*(['"`])((?:\\.|(?!\1).)*)\1/g)].map((m) => m[2]);

const text = after();
if (text === undefined) process.exit(0);
let head = '';
try {
  head = execFileSync('git', ['show', `HEAD:./${relative}`], { encoding: 'utf8', stdio: 'pipe' });
} catch {
  // A file HEAD lacks: every test in it is new.
}
const committed = new Set(names(head));
const fresh = names(text).filter((name) => !committed.has(name));
if (fresh.length <= 1) process.exit(0);

console.error(
  `This write leaves ${fresh.length} tests HEAD lacks in ${relative}, and probity takes one new test a write:\n` +
    fresh.map((name) => `  - ${name}`).join('\n') +
    '\nSend one, show its red and green, commit it, then the next (rn-dev, *Test strategy*).',
);
process.exit(2);
