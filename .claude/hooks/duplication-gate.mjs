// Called by probity.sh before probity is asked: a write that adds a test is refused while the branch
// holds source it added that copies other source (jscpd, at least 30 tokens), so the copy is folded
// into one before more tests pin both (#390's post-mortem: two pages copied a form and both were
// tested; the user's word, 8 December 2026, "port the hook"). A clone counts only when one side
// overlaps a line the branch added or changed since origin/main. Run from the file's checkout; tool
// call on stdin.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const call = JSON.parse(readFileSync(0, 'utf8'));
const file = call.tool_input?.file_path;
const relative = file ? path.relative(process.cwd(), file) : '';
if (!/\.test\.(ts|tsx|js|mjs)$/.test(relative)) process.exit(0);

/** How many tests a text declares: each `it(` and `test(`, an `.each(…)` among them. */
const tests = (text = '') => (text.match(/\b(?:it|test)(?:\.each\([^)]*\))?\(/g) ?? []).length;
const input = call.tool_input;
const before =
  call.tool_name === 'Edit' ? input.old_string : existsSync(file) ? readFileSync(file, 'utf8') : '';
const after = call.tool_name === 'Edit' ? input.new_string : input.content;
if (tests(after) <= tests(before)) process.exit(0);

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const base = git('merge-base', 'HEAD', 'origin/main');

/** Each file's lines the branch added or changed since `base`, every line of a file git does not track. */
function added() {
  const lines = new Map();
  const untracked = git('ls-files', '--others', '--exclude-standard').split('\n').filter(Boolean);
  // A file only: an untracked link to a folder (a worktree's node_modules) has no lines.
  for (const name of untracked.filter((entry) => statSync(entry).isFile())) {
    const count = readFileSync(name, 'utf8').split('\n').length;
    lines.set(name, [[1, count]]);
  }
  let current;
  for (const line of git('diff', '-U0', base).split('\n')) {
    const named = /^\+\+\+ b\/(.+)$/.exec(line);
    if (named) current = named[1];
    const hunk = /^@@ -\S+ \+(\d+)(?:,(\d+))? @@/.exec(line);
    if (hunk && current) {
      const start = Number(hunk[1]);
      const count = hunk[2] === undefined ? 1 : Number(hunk[2]);
      const end = start + count - 1;
      if (count > 0) lines.set(current, [...(lines.get(current) ?? []), [start, end]]);
    }
  }
  return lines;
}

const out = mkdtempSync(path.join(tmpdir(), 'jscpd-'));
const roots = ['app', 'src', 'eslint-rules'].filter((root) => existsSync(root));
const [command, ...prefix] = (process.env.JSCPD ?? 'npx --no-install jscpd@5.4.0').split(' ');
let duplicates;
try {
  execFileSync(command, [
    ...prefix,
    '--min-tokens',
    '30',
    '--reporters',
    'json',
    '--output',
    out,
    '--silent',
    // Without it jscpd names a file from the folder it scanned (a.ts, not src/a.ts).
    '--absolute',
    '--ignore',
    '**/*.test.*,**/node_modules/**',
    ...roots,
  ]);
  ({ duplicates } = JSON.parse(readFileSync(path.join(out, 'jscpd-report.json'), 'utf8')));
} catch (error) {
  // It fails open, and says so where it is seen: a gate that cannot run never holds a test back.
  console.error(`duplication-gate skipped: jscpd did not run (${error.message.split('\n')[0]})`);
  process.exit(0);
}

const changed = added();
const overlaps = ({ name, start, end }) =>
  (changed.get(path.relative(process.cwd(), name)) ?? []).some(
    ([from, to]) => start <= to && from <= end,
  );
// A copy of imports, comments and directives alone has nothing to fold into one, nor has one that
// runs on into a single line of code: two files' import blocks and the line after them refused 11
// writes across #394 and #395 (the user's word, 9 December 2026).
const BOILERPLATE = /^\s*(?:$|import\b|\/\/|\/\*|\*|['"]use \w+['"];?$)/;
const nothingToFold = (fragment = '') => {
  const lines = fragment.split('\n');
  const code = lines.filter((line) => !BOILERPLATE.test(line)).length;
  return code === 0 || (code === 1 && lines.some((line) => /^\s*import\b/.test(line)));
};
const ours = duplicates.filter(
  ({ firstFile, secondFile, fragment }) =>
    (overlaps(firstFile) || overlaps(secondFile)) && !nothingToFold(fragment),
);
if (ours.length === 0) process.exit(0);

const place = ({ name, start, end }) => `${path.relative(process.cwd(), name)}:${start}-${end}`;
console.error(
  [
    `${relative} adds a test while this branch holds copied source it added; fold each copy into one first, or wrap an intended one in jscpd:ignore-start / jscpd:ignore-end with why:`,
    ...ours.map(({ firstFile, secondFile }) => `  ${place(firstFile)} ↔ ${place(secondFile)}`),
  ].join('\n'),
);
process.exit(2);
