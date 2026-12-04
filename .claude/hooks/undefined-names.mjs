// Called by probity.sh before probity is asked: an Edit or Write of a production file (not a test)
// under app/ or src/ is linted as the file would read after it, and refused when it uses a JSX
// component it never imports, or imports a module that is not there. Probity refused that same
// write, an LLM call each time: four times an issue across epic 4, when the use went in before its
// import (#291). Run from the file's checkout, with its ESLint and its config; tool call on stdin.
// A plain function used before its import is not seen: that needs TypeScript, too slow for a hook.
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const RULES = ['react/jsx-no-undef', 'import/no-unresolved'];

const call = JSON.parse(readFileSync(0, 'utf8'));
const input = call.tool_input ?? {};
const file = input.file_path;
const relative = file ? path.relative(process.cwd(), file) : '';
const judged =
  /^(app|src)\//.test(relative) && /\.(ts|tsx)$/.test(relative) && !/\.test\./.test(relative);
if (!judged) process.exit(0);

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

const text = after();
if (text === undefined) process.exit(0);

const { ESLint } = createRequire(path.join(process.cwd(), 'package.json'))('eslint');
const [result] = await new ESLint().lintText(text, { filePath: file });
const faults = (result?.messages ?? []).filter((message) => RULES.includes(message.ruleId));
if (faults.length === 0) process.exit(0);

console.error(
  [
    `${relative} would use what it does not import:`,
    ...faults.map((fault) => `  ${fault.line}:${fault.column} ${fault.message} (${fault.ruleId})`),
    'Send the import (or the module) first, alone in its message, then the use (rn-dev, Test strategy).',
  ].join('\n'),
);
process.exit(2);
