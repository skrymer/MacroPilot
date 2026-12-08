// Called by probity.sh before probity is asked: a Write of a new screen under app/ is refused until the
// session has read DESIGN.md whole, its Read given no offset and no limit. On #389 New recipe was built
// against what the agent recalled of Trim, and its card, its buttons and its words were redone (the
// user's word, 8 December 2026: "build it reading the entire design file if only done once per
// session"). Run from the file's checkout; tool call on stdin.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const call = JSON.parse(readFileSync(0, 'utf8'));
const file = call.tool_input?.file_path;
const relative = file ? path.relative(process.cwd(), file) : '';
// A new screen only: not a test, not a prototype (judged by eye and thrown away), not a file there already.
const screen =
  /^app\//.test(relative) &&
  !/\.test\./.test(relative) &&
  !/^app\/prototype\//.test(relative) &&
  !existsSync(file);
if (!screen) process.exit(0);

// With no transcript to read (a hook run by hand) it stands aside, and probity judges the write as before.
if (!call.transcript_path || !existsSync(call.transcript_path)) process.exit(0);

const design = path.join(process.cwd(), 'DESIGN.md');
const entries = readFileSync(call.transcript_path, 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((line) => JSON.parse(line));
// A compaction keeps only a summary of what was read, so a Read before the last one counts for nothing.
const boundary = entries.findLastIndex(
  (entry) => entry.type === 'system' && entry.subtype === 'compact_boundary',
);
const readWhole = entries
  .slice(boundary + 1)
  .some(
    (entry) =>
      entry.type === 'assistant' &&
      (entry.message?.content ?? []).some(
        (part) =>
          part.type === 'tool_use' &&
          part.name === 'Read' &&
          part.input?.file_path === design &&
          part.input.offset === undefined &&
          part.input.limit === undefined,
      ),
  );
if (readWhole) process.exit(0);

console.error(
  `${relative} is a new screen, and DESIGN.md was not read whole this session: Read ${design} with no offset or limit first, once a session (the user's word, 8 December 2026, #389).`,
);
process.exit(2);
