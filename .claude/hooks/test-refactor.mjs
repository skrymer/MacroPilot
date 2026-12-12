// Called by probity.sh on a write to a test file in an open test-refactor window: exits 0 when the
// write is a refactor of the file's committed tests (refactorBreaks, committed-tests.mjs), and 1 with
// each reason it is not. Tool call on stdin.
import { existsSync, readFileSync } from 'node:fs';

import { refactorBreaks } from './committed-tests.mjs';

const call = JSON.parse(readFileSync(0, 'utf8') || '{}');
const input = call.tool_input ?? {};
const file = input.file_path;

/** The file as the write would leave it, or undefined when the write cannot apply. */
const after = () => {
  if (call.tool_name === 'Write') return input.content;
  if (call.tool_name !== 'Edit' || !existsSync(file)) return undefined;
  const now = readFileSync(file, 'utf8');
  const { old_string: from, new_string: to, replace_all: all } = input;
  if (typeof from !== 'string' || typeof to !== 'string' || !now.includes(from)) return undefined;
  return all ? now.split(from).join(to) : now.replace(from, () => to);
};

const written = typeof file === 'string' ? after() : undefined;
const breaks =
  typeof written === 'string' ? refactorBreaks(file, written) : ['the write cannot apply'];
if (breaks.length > 0) {
  process.stderr.write(
    `No refactor of the committed tests:\n${breaks.map((b) => `  - ${b}`).join('\n')}\n`,
  );
  process.exit(1);
}
