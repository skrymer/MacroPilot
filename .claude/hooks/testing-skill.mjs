// Called by probity.sh before probity is asked: a write to a screen or component test is refused until
// the session has loaded component-testing-best-practices. On #486 four screen tests were written
// without it, and each broke a rule it states (the user's word, 11 December 2026: "load the skill
// before every screen test"). Run from the file's checkout; tool call on stdin.
import { readFileSync } from 'node:fs';
import path from 'node:path';

const SKILL = 'component-testing-best-practices';

const call = JSON.parse(readFileSync(0, 'utf8'));
const relative = path.relative(process.cwd(), call.tool_input.file_path);

console.error(`${relative} is a screen or component test: load the ${SKILL} skill first.`);
process.exit(2);
