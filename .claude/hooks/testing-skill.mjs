// Called by probity.sh before probity is asked: a write to a screen or component test is refused until
// the session has loaded component-testing-best-practices. On #486 four screen tests were written
// without it, and each broke a rule it states (the user's word, 11 December 2026: "load the skill
// before every screen test"). Run from the file's checkout; tool call on stdin.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const SKILL = 'component-testing-best-practices';

const call = JSON.parse(readFileSync(0, 'utf8'));
const relative = path.relative(process.cwd(), call.tool_input.file_path);
// A screen or component test only: a domain test renders nothing, and tooling tests sit elsewhere.
if (!/^(app|src)\/.*\.test\.tsx$/.test(relative)) process.exit(0);

// With no transcript to read (a hook run by hand) it stands aside, and probity judges the write as before.
if (!call.transcript_path || !existsSync(call.transcript_path)) process.exit(0);

const entries = readFileSync(call.transcript_path, 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((line) => JSON.parse(line));
// A compaction keeps only a summary of the skill, so a load before the last one counts for nothing.
const boundary = entries.findLastIndex(
  (entry) => entry.type === 'system' && entry.subtype === 'compact_boundary',
);
// Loaded by the Skill tool, by its own name or scoped (`projectSettings:<name>`), or typed by the user
// as a command, which arrives as the user's message.
const loaded = entries
  .slice(boundary + 1)
  .some((entry) =>
    entry.type === 'user'
      ? typeof entry.message?.content === 'string' &&
        entry.message.content.startsWith(`<command-name>/${SKILL}</command-name>`)
      : entry.type === 'assistant' &&
        (entry.message?.content ?? []).some(
          (part) =>
            part.type === 'tool_use' &&
            part.name === 'Skill' &&
            String(part.input?.skill).split(':').at(-1) === SKILL,
        ),
  );
if (loaded) process.exit(0);

console.error(`${relative} is a screen or component test: load the ${SKILL} skill first.`);
process.exit(2);
