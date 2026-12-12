// Which committed tests a write to a test file changes or removes: read by test-guard.mjs, which
// refuses such a write outside probity's files, and by probity.config.ts, which asks a record of a
// decision for one only when it changes a committed test (CLAUDE.md, *Working rules*).
//
// Tests are found by the TypeScript parser, not by pattern: each `it`/`test` call (with `.each`,
// `.only`, `.skip`), named by its describes and its own name, compared by its whole text.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

import ts from 'typescript';

const git = (cwd, ...args) => {
  try {
    return execFileSync('git', args, {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    return undefined;
  }
};

/** The checkout `file` is in, or undefined when its folder is in none. */
export const checkoutOf = (file) => {
  const folder = path.dirname(file);
  if (!existsSync(folder)) return undefined;
  return git(folder, 'rev-parse', '--show-toplevel')?.trim() || undefined;
};

const TEST = new Set(['it', 'test']);
const DESCRIBE = new Set(['describe']);

/** The base name of a call's callee: `it` for `it(…)`, `it.each(…)(…)`, `it.only(…)`. */
const calleeName = (expression) => {
  if (ts.isIdentifier(expression)) return expression.text;
  if (ts.isPropertyAccessExpression(expression)) return calleeName(expression.expression);
  if (ts.isCallExpression(expression)) return calleeName(expression.expression);
  if (ts.isTaggedTemplateExpression(expression)) return calleeName(expression.tag);
  return undefined;
};

const titleOf = (node) => {
  const [first] = node.arguments;
  return first && (ts.isStringLiteralLike(first) || ts.isTemplateLiteral(first))
    ? first.getText().slice(1, -1)
    : (first?.getText() ?? '');
};

/**
 * The declarations of the module's own names an `.each` reads its cases from, as text: a row taken out
 * of `PAIRS` changes `it.each(PAIRS)` though the call's own text stays the same.
 */
const tablesOf = (node, tree) => {
  const each = node.expression;
  if (!ts.isCallExpression(each)) return '';
  const names = each.arguments.filter(ts.isIdentifier).map((id) => id.text);
  return tree.statements
    .filter(ts.isVariableStatement)
    .flatMap((statement) => statement.declarationList.declarations)
    .filter(
      (declaration) => ts.isIdentifier(declaration.name) && names.includes(declaration.name.text),
    )
    .map((declaration) => declaration.getText())
    .join('\n');
};

/** A test's whole text, with the tables its `.each` reads. */
const wholeText = (node, tree) => `${tablesOf(node, tree)}\n${node.getText()}`;

/** Each `expect(…)` statement in a test, its spaces collapsed, as a refactor must keep them. */
const assertionsOf = (node) => {
  const found = [];
  const visit = (child) => {
    if (ts.isExpressionStatement(child) && calleeName(child.expression) === 'expect') {
      found.push(child.expression.getText().replace(/\s+/g, ' '));
    }
    ts.forEachChild(child, visit);
  };
  visit(node);
  return found;
};

/** The modifiers on a test's call, `skip`, `only`, `todo`, joined: `it.skip(…)` is `skip`. */
const modifiersOf = (node) => {
  const found = [];
  for (let at = node.expression; at;) {
    if (ts.isPropertyAccessExpression(at)) {
      if (['skip', 'only', 'todo', 'failing'].includes(at.name.text)) found.push(at.name.text);
      at = at.expression;
    } else if (ts.isCallExpression(at)) at = at.expression;
    else at = undefined;
  }
  return found.sort().join('.');
};

/**
 * Each test in `source`: its describes and name joined by ›, to what `read` takes of each test so
 * named (its whole text, by default).
 */
const testsIn = (source, name, read = wholeText) => {
  const tree = ts.createSourceFile(name, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found = new Map();
  const visit = (node, describes) => {
    if (ts.isCallExpression(node)) {
      const callee = calleeName(node.expression);
      if (TEST.has(callee)) {
        const key = [...describes, titleOf(node)].join(' › ');
        found.set(key, [...(found.get(key) ?? []), read(node, tree)]);
        return;
      }
      if (DESCRIBE.has(callee)) {
        node.arguments.slice(1).forEach((child) => visit(child, [...describes, titleOf(node)]));
        return;
      }
    }
    ts.forEachChild(node, (child) => visit(child, describes));
  };
  visit(tree, []);
  return found;
};

/**
 * Why `written` is no refactor of the tests in `file` as committed at HEAD, one reason a line; empty
 * when it is one (#468; the user's word, 9 December 2026, *as long as it can't be used as a loophole*).
 */
export const refactorBreaks = (file, written) => {
  const top = checkoutOf(file);
  const committed = top && git(top, 'show', `HEAD:${path.relative(top, file)}`);
  if (!top || committed === undefined) return ['the file is not committed'];
  const before = testsIn(committed, file, assertionsOf);
  const now = testsIn(written, file, assertionsOf);
  // Every assertion a test held stays in that test, counted, so none moves into a helper or goes.
  const dropped = [...before].flatMap(([key, tests]) => {
    const kept = (now.get(key) ?? []).flat();
    return tests.flat().flatMap((assertion) => {
      const at = kept.indexOf(assertion);
      if (at === -1) return [`an assertion is gone from ${key}: ${assertion}`];
      kept.splice(at, 1);
      return [];
    });
  });
  // A test skipped, focused or marked todo runs otherwise than it did, its text kept or not.
  const modifiersBefore = testsIn(committed, file, modifiersOf);
  const modifiersNow = testsIn(written, file, modifiersOf);
  const turned = [...modifiersNow]
    .filter(
      ([key, flags]) => flags.sort().join() !== (modifiersBefore.get(key) ?? flags).sort().join(),
    )
    .map(
      ([key, flags]) => `a test now runs as ${flags.filter(Boolean).join(', ') || 'plain'}: ${key}`,
    );
  return [
    ...[...before.keys()]
      .filter((key) => !now.has(key))
      .map((key) => `a test is gone or renamed: ${key}`),
    ...[...now.keys()].filter((key) => !before.has(key)).map((key) => `a test is new: ${key}`),
    ...dropped,
    ...turned,
  ];
};

/**
 * The names of the tests in `file` as committed at HEAD that `written`, the file as a write would
 * leave it, changes or removes; empty when the file is in no checkout or not committed.
 */
export const changedCommittedTests = (file, written) => {
  const top = checkoutOf(file);
  if (!top) return [];
  const committed = git(top, 'show', `HEAD:${path.relative(top, file)}`);
  if (committed === undefined) return [];
  const before = testsIn(committed, file);
  const now = testsIn(written, file);
  return [...before].flatMap(([key, texts]) => {
    const kept = [...(now.get(key) ?? [])];
    return texts.some((text) => {
      const at = kept.indexOf(text);
      if (at === -1) return true;
      kept.splice(at, 1);
      return false;
    })
      ? [key]
      : [];
  });
};
