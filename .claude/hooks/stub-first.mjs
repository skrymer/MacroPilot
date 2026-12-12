// Called by probity.sh before probity is asked: a production write under app/ or src/ is refused when
// the session's last Jest run was red only because a function was missing (a ReferenceError, or an
// import that is not a function), and the write gives that function more than a stub. Such a red
// licenses only the stub: an empty body, one `throw`, or one return of a literal. The behaviour waits
// for a red on an assertion about it (rn-dev, *Test strategy*). On #487 probity refused
// `breakdownOver` whole, "only observed failing with a ReferenceError", an LLM call to say so.
// Run from the file's checkout; tool call on stdin.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import ts from 'typescript';

const call = JSON.parse(readFileSync(0, 'utf8'));
const input = call.tool_input ?? {};
const file = input.file_path;
const relative = file ? path.relative(process.cwd(), file) : '';
const judged =
  /^(app|src)\//.test(relative) && /\.(ts|tsx)$/.test(relative) && !/\.test\./.test(relative);
if (!judged) process.exit(0);
// With no transcript to read (a hook run by hand) it stands aside, and probity judges the write as before.
if (!call.transcript_path || !existsSync(call.transcript_path)) process.exit(0);

/** The text of a tool result, whether Claude Code wrote it as a string or as text blocks. */
const textOf = (content) =>
  typeof content === 'string'
    ? content
    : Array.isArray(content)
      ? content.map((block) => (block?.type === 'text' ? block.text : '')).join('\n')
      : '';

/** The last Jest summary the session saw, from a run's own output or a Read of the file it went to. */
const lastRun = readFileSync(call.transcript_path, 'utf8')
  .split('\n')
  .filter(Boolean)
  .flatMap((line) => {
    const entry = JSON.parse(line);
    if (entry.type !== 'user' || !Array.isArray(entry.message?.content)) return [];
    return entry.message.content
      .filter((part) => part.type === 'tool_result')
      .map((part) => textOf(part.content));
  })
  .filter((text) => /^Tests:\s/m.test(text))
  .at(-1);
if (!lastRun || !/^Tests:.*\bfailed\b/m.test(lastRun)) process.exit(0);

const MISSING = [
  /ReferenceError: ([\w$]+) is not defined/g,
  /TypeError: (?:\(0 , )?(?:[\w$]+\.)*([\w$]+)\)? is not a function/g,
];
const missing = new Set(
  MISSING.flatMap((pattern) => [...lastRun.matchAll(pattern)].map((m) => m[1])),
);

const before = existsSync(file) ? readFileSync(file, 'utf8') : '';

/**
 * The names each failing test imports from the file being written that the file does not declare: a
 * call through a destructured import fails as `undefined is not a function`, which names nothing (#490).
 */
function importedButUndeclared() {
  const target = file.replace(/\.(ts|tsx)$/, '');
  const declared = (name) =>
    new RegExp(`\\b(?:function|const|let|var|class)\\s+${name.replace(/\$/g, '\\$')}\\b`).test(
      before,
    );
  return [...lastRun.matchAll(/^FAIL\s+(\S+)/gm)].flatMap(([, test]) => {
    const testFile = path.resolve(test);
    if (!existsSync(testFile)) return [];
    const source = ts.createSourceFile(
      testFile,
      readFileSync(testFile, 'utf8'),
      ts.ScriptTarget.Latest,
    );
    return source.statements.flatMap((statement) => {
      if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier))
        return [];
      const from = path.resolve(path.dirname(testFile), statement.moduleSpecifier.text);
      const bindings = statement.importClause?.namedBindings;
      if (from !== target || !bindings || !ts.isNamedImports(bindings)) return [];
      return bindings.elements
        .map((element) => (element.propertyName ?? element.name).text)
        .filter((name) => !declared(name));
    });
  });
}

if (missing.delete('undefined')) for (const name of importedButUndeclared()) missing.add(name);
if (missing.size === 0) process.exit(0);

/** The file as it would read after the call, or nothing when the call cannot be applied. */
function after() {
  if (call.tool_name === 'Write') return input.content;
  if (call.tool_name !== 'Edit' || !before.includes(input.old_string)) return undefined;
  return input.replace_all
    ? before.split(input.old_string).join(input.new_string)
    : before.replace(input.old_string, () => input.new_string);
}

/** Each function the text declares by name, `function f` or `const f = () =>`, with its body. */
function functionsIn(text) {
  const found = new Map();
  const source = ts.createSourceFile(
    relative,
    text,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const visit = (node) => {
    if (ts.isFunctionDeclaration(node) && node.name && node.body) {
      found.set(node.name.text, node.body);
    }
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer &&
      (ts.isArrowFunction(node.initializer) || ts.isFunctionExpression(node.initializer))
    ) {
      found.set(node.name.text, node.initializer.body);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

/** A value a stub may return: a literal, `undefined`, or an empty array or object. */
function inert(expression) {
  if (!expression) return true;
  const bare = ts.isParenthesizedExpression(expression) ? expression.expression : expression;
  return (
    ts.isLiteralExpression(bare) ||
    [ts.SyntaxKind.TrueKeyword, ts.SyntaxKind.FalseKeyword, ts.SyntaxKind.NullKeyword].includes(
      bare.kind,
    ) ||
    (ts.isIdentifier(bare) && bare.text === 'undefined') ||
    (ts.isArrayLiteralExpression(bare) && bare.elements.length === 0) ||
    (ts.isObjectLiteralExpression(bare) && bare.properties.length === 0)
  );
}

/** A body that is a stub: empty, one `throw`, or one return of an inert value. */
function stub(body) {
  if (!ts.isBlock(body)) return inert(body);
  if (body.statements.length === 0) return true;
  if (body.statements.length > 1) return false;
  const [only] = body.statements;
  return ts.isThrowStatement(only) || (ts.isReturnStatement(only) && inert(only.expression));
}

const text = after();
if (text === undefined) process.exit(0);
const had = functionsIn(before);
const whole = [...functionsIn(text)]
  .filter(([name, body]) => missing.has(name) && !had.has(name) && !stub(body))
  .map(([name]) => name);
if (whole.length === 0) process.exit(0);

console.error(
  [
    `The last test run was red only because ${whole.join(', ')} did not exist, which licenses its stub alone.`,
    'Send the stub first (an empty body, one throw, or one return of a literal), run the test red on its',
    'assertion, then write the body (rn-dev, Test strategy).',
  ].join('\n'),
);
process.exit(2);
