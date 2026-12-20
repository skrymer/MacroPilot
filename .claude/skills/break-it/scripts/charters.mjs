// The break-it tester's charters and their results, kept inside .git so that recording one never
// changes the code it is evidence for.
//
//   charters.mjs head <issue> [--base <commit>]
//                                           stamps the code; rows recorded on other code are dropped
//   charters.mjs charter <issue> <charter>  registers "explore … with … to discover …", prints its key
//   charters.mjs record <key> pass|fail|blocked [--snapshot <file>] [--screenshot <file>] --note <text>
//   charters.mjs check <issue>              exits 1 on no charter, or on one with no result
//   charters.mjs gate <issue> <gate> --evidence <report> | --photos <dir>
//                                           records a sign-off gate as run on the code as it stands, on
//                                           what its run left, newer than the last edit; verify's
//                                           photographs serve
//   charters.mjs gates <issue>              exits 1 unless every gate ran on the code as it stands
//   charters.mjs flows <issue> --junit <report>
//                                           records each flow the suite's report says passed, by its
//                                           content; simplify is refused while a flow the change adds
//                                           or edits, or a committed one that drives a screen it
//                                           touches (by the screen's link or its tab, `routesDriven`;
//                                           its limits are there), has no such run over its content
//                                           as it stands
//   charters.mjs restamp <issue> --on <commit>
//                                           carries gates recorded under an older list of what Stryker
//                                           reads onto today's, over the commit they were recorded on
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';

import yaml from 'js-yaml';
import ts from 'typescript';

const FORM = /^explore\s+\S.*\swith\s+\S.*\sto discover\s+\S.*$/i;
/** A small change takes few charters: its last ones were spent on what no user would meet. */
const SMALL = { lines: 100, charters: 4 };
const STATUSES = ['pass', 'fail', 'blocked'];

class Stop extends Error {}

const git = (args, env = process.env) =>
  execFileSync('git', args, { encoding: 'utf8', env, stdio: ['ignore', 'pipe', 'pipe'] }).trim();

/**
 * The tree of the working copy as it stands, untracked files included, without touching its index.
 * From an empty index, so every file is read: a copy of the real one carries its cached timestamps
 * under a newer timestamp of its own, and git then takes a same-size edit made within the second for
 * no edit at all.
 */
function treeNow() {
  const dir = mkdtempSync(path.join(tmpdir(), 'code-'));
  try {
    const env = { ...process.env, GIT_INDEX_FILE: path.join(dir, 'index') };
    execFileSync('git', ['add', '-A', ':/'], { env, stdio: 'ignore' });
    return git(['write-tree'], env);
  } finally {
    rmSync(dir, { recursive: true });
  }
}

const SCRIPT = /\.(m|c)?(j|t)sx?$/;
/**
 * Tokens the tree's shape already says: a statement's end, a list's separators, the file's end. A
 * `for` header's semicolons are kept: a part left out has no node, and only they say which it was.
 */
const SEPARATORS = new Set([
  ts.SyntaxKind.SemicolonToken,
  ts.SyntaxKind.CommaToken,
  ts.SyntaxKind.EndOfFileToken,
]);

/**
 * JSX text as the screen shows it: white space that holds a line break goes, lines are joined by one
 * space, and white space within a line stays, so text reflowed over lines is no change and a space
 * taken out of "100 g" is one. Prettier's `{" "}` for a space it moves to a line's end still counts.
 */
function jsxSays(text) {
  const lines = text.split(/\r\n|\n|\r/);
  return lines
    .map((line, at) => {
      const start = at === 0 ? line : line.replace(/^[ \t]+/, '');
      return at === lines.length - 1 ? start : start.replace(/[ \t]+$/, '');
    })
    .filter((line) => line !== '')
    .join(' ');
}

/**
 * A script as it runs: its parse tree, each node by kind around its children, so its comments and its
 * layout are left out, since neither changes what it does. The printer kept an array's line breaks and
 * its trailing comma, so Prettier wrapping one counted as a change. Parentheses the tree already
 * implies, a quote's style and a separator are left out too, and JSX text is read as JSX renders it.
 */
function asItRuns(file, text) {
  const kind = /x$/.test(file) ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, false, kind);
  const out = [];
  const walk = (node, parent) => {
    if (ts.isJSDoc(node)) return;
    // Parentheses round an optional chain end it, which the tree holds only in a flag.
    if (ts.isParenthesizedExpression(node) && !ts.isOptionalChain(node.expression)) {
      return walk(node.expression, parent);
    }
    const children = node.getChildren(source);
    if (children.length > 0) {
      out.push(`${ts.SyntaxKind[node.kind]}(`);
      children.forEach((child) => walk(child, node));
      out.push(')');
    } else if (ts.isJsxText(node)) {
      const said = jsxSays(node.text);
      if (said) out.push(JSON.stringify(said));
    } else if (ts.isStringLiteral(node)) {
      out.push(JSON.stringify(node.text));
    } else if (!SEPARATORS.has(node.kind) || ts.isForStatement(parent)) {
      out.push(node.getText(source));
    }
  };
  walk(source);
  return out.join(' ');
}

const FLOW = /^e2e\/.*\.ya?ml$/;

/**
 * A flow as it runs: its documents as data, so its comments and layout are left out, as a script's are
 * (the user's word, 9 December 2026, after #393's reworded comment owed a flow run and a code review).
 */
const flowAsItRuns = (text) => JSON.stringify(yaml.loadAll(text));

const ran = new Map();

/**
 * A file as it runs, read once a command, since the working copy does not change under one: a script's
 * parse costs most of a hash, and a command hashes the code over more than one set of paths, and a flow
 * for its run.
 */
function asItRunsNow(top, file) {
  if (!ran.has(file)) {
    const text = readFileSync(path.join(top, file), 'utf8');
    ran.set(
      file,
      SCRIPT.test(file) ? asItRuns(file, text) : FLOW.test(file) ? flowAsItRuns(text) : text,
    );
  }
  return ran.get(file);
}

const hashed = new Map();

/** `hashOf`, once a command for each set of paths. */
function codeNow(paths = [':/']) {
  const key = paths.join('\0');
  if (!hashed.has(key)) hashed.set(key, hashOf(paths));
  return hashed.get(key);
}

/**
 * The working copy as it stands, untracked files included, as one hash: every file read whole, and a
 * script as it runs, so that a change to comments alone leaves it as it was.
 */
function hashOf(paths) {
  const top = git(['rev-parse', '--show-toplevel']);
  const files = git([
    '-C',
    top,
    'ls-files',
    '--cached',
    '--others',
    '--exclude-standard',
    '--',
    ...paths,
  ])
    .split('\n')
    .filter((file) => file && existsSync(path.join(top, file)))
    .sort();
  const hash = createHash('sha256');
  for (const file of files) hash.update(`${file}\0${asItRunsNow(top, file)}\0`);
  return hash.digest('hex');
}

const dirOf = (issue) => path.resolve(git(['rev-parse', '--git-path', `break-it/${issue}`]));
const stateFile = (issue) => path.join(dirOf(issue), 'charters.json');

function issueOf(text) {
  if (!/^\d+$/.test(text ?? '')) throw new Stop(`"${text}" is not an issue number`);
  return text;
}

function load(issue) {
  const file = stateFile(issue);
  if (!existsSync(file)) throw new Stop(`issue ${issue} is not stamped: run head ${issue} first`);
  return JSON.parse(readFileSync(file, 'utf8'));
}

const save = (issue, state) => writeFileSync(stateFile(issue), JSON.stringify(state, null, 2));

function loadOnThisCode(issue) {
  const state = load(issue);
  if (state.code !== codeNow()) {
    throw new Stop(`the code changed since it was stamped: run head ${issue} and drive it again`);
  }
  return state;
}

/**
 * The lines of the app the change adds and removes, its tests left out. An epic is explored on main,
 * where nothing differs from origin/main, so it names the commit it started from.
 */
function changedLines(base) {
  const counts = git([
    'diff',
    '--numstat',
    base,
    treeNow(),
    '--',
    ':/app',
    ':/src',
    ':(top,exclude,glob)**/*.test.*',
  ]);
  return counts
    .split('\n')
    .filter(Boolean)
    .flatMap((line) => line.split('\t').slice(0, 2))
    .reduce((total, count) => total + (Number(count) || 0), 0);
}

/** Where the branch left main; unknown without an origin, which is then no reason to lift the limit. */
function branchPoint() {
  try {
    return git(['merge-base', 'HEAD', 'origin/main']);
  } catch {
    return git(['rev-parse', 'HEAD']);
  }
}

function head(issue, { base = branchPoint() }) {
  mkdirSync(dirOf(issue), { recursive: true });
  const code = codeNow();
  const kept = existsSync(stateFile(issue)) && load(issue).code === code;
  if (!kept) save(issue, { code, charters: [], lines: changedLines(base) });
  console.log(dirOf(issue));
}

function charter(issue, text) {
  if (!FORM.test(text ?? '')) {
    // The word most often left out: an attack said as "interrupted by" or "by link" names none.
    const missing = /\swith\s/i.test(text ?? '') ? '' : ': it has no " with "';
    throw new Stop(
      `a charter reads "explore <area> with <attack> to discover <risk>", on one line${missing}`,
    );
  }
  const state = loadOnThisCode(issue);
  if (state.lines <= SMALL.lines && state.charters.length >= SMALL.charters) {
    throw new Stop(
      `a change of ${state.lines} lines takes ${SMALL.charters} charters: drive the riskiest of what you have`,
    );
  }
  const key = `EX-${issue}.${state.charters.length + 1}`;
  state.charters.push({ key, text: text.trim() });
  save(issue, state);
  console.log(key);
}

/** The files a result rests on, each refused when it shows nothing: a failed `ad snapshot > file` leaves it empty. */
function evidence({ snapshot, screenshot }) {
  return [snapshot, screenshot].filter(Boolean).map((file) => {
    if (!existsSync(file)) throw new Stop(`the evidence ${file} does not exist`);
    if (statSync(file).size === 0) throw new Stop(`the evidence ${file} is empty`);
    return path.resolve(file);
  });
}

function record(key, status, { note, ...files }) {
  const issue = /^EX-(\d+)\.\d+$/.exec(key ?? '')?.[1];
  if (!issue) throw new Stop(`"${key}" is not a charter key such as EX-8.1`);
  if (!STATUSES.includes(status)) throw new Stop(`the status is one of ${STATUSES.join(', ')}`);
  if (!note?.trim())
    throw new Stop('a result needs a --note naming what was tried, values included');
  const shown = evidence(files);
  if (status !== 'blocked' && shown.length === 0) {
    throw new Stop(`a ${status} needs a --snapshot, or a --screenshot where the pixels decide`);
  }
  const state = loadOnThisCode(issue);
  const found = state.charters.find((each) => each.key === key);
  if (!found) throw new Stop(`there is no charter ${key}: register it first`);
  found.result = { status, note: note.trim(), evidence: shown };
  save(issue, state);
}

/** feature-sign-off's gates, in order. */
const GATES = ['simplify', 'mutation-test', 'code-review', 'check-adrs', 'verify'];
const gatesFile = (issue) => path.join(dirOf(issue), 'gates.json');
/**
 * What Stryker reads: the code and its tests, and not the skills, the prose beside them, or the
 * tooling tests under tests/, which judge the repo and not the app (the user's word, 11 December 2026).
 */
const MUTABLE = [
  ':/',
  ':(top,exclude).claude',
  ':(top,exclude,glob)**/*.md',
  ':(top,exclude,glob)tests/*.test.ts',
];
/** The code a gate is recorded on: mutation-test's goes stale only when what it mutated or ran changes. */
const codeOf = (name) => codeNow(name === 'mutation-test' ? MUTABLE : undefined);
const loadGates = (issue) =>
  existsSync(gatesFile(issue)) ? JSON.parse(readFileSync(gatesFile(issue), 'utf8')) : {};

/** When the change was last edited: the newest of the files it touches, untracked ones included. */
function lastEdit() {
  const files = [
    ...git(['diff', '--name-only', branchPoint()]).split('\n'),
    ...git(['ls-files', '--others', '--exclude-standard']).split('\n'),
  ].filter(Boolean);
  const top = git(['rev-parse', '--show-toplevel']);
  return Math.max(
    0,
    ...files
      .map((file) => path.join(top, file))
      .filter(existsSync)
      .map((file) => statSync(file).mtimeMs),
  );
}

/** Photographs taken before the last edit are of other code. */
function stalePhotos(dir) {
  const edited = lastEdit();
  return readdirSync(dir)
    .filter((name) => name.endsWith('.png'))
    .filter((name) => statSync(path.join(dir, name)).mtimeMs < edited);
}

/**
 * Refuses a code-review report that answers a finding *not reproducible* or *nobody meets it* on
 * reasoning alone: the line must name the test that staged it, an evidence file, or a break-it
 * charter (feature-sign-off, gate 3). On #302 one answered so was break-it's one fail.
 */
function unbacked(file) {
  const bare = readFileSync(file, 'utf8')
    .split('\n')
    .filter((line) => /not reproducible|nobody meets it/i.test(line))
    .filter((line) => !BACKED.test(line));
  if (bare.length > 0) {
    throw new Stop(
      `a finding answered without a run: name a test, an evidence file or a charter on its line\n  ${bare.join('\n  ')}`,
    );
  }
}

/** What stands behind a line: a test, an evidence file, or a break-it charter. */
// A criterion left to a filed issue, said not built and naming it, is backed by that issue (the user,
// 8 December 2026, #389's post-mortem).
const BACKED = /[\w./-]+\.(?:test\.tsx?|txt|png|json|xml|ya?ml)\b|EX-\d+\.\d+|\bnot built\b.*#\d+/i;

/**
 * A line that says its evidence is still to come: a file named for a measurement not yet taken backs
 * nothing. *In verify* is the same deferral (#556: "measured on the emulator in verify").
 */
const STILL_TO_COME = /\b(?:at|in) verify\b|\bto be (?:taken|measured|written)\b/i;

/**
 * A line that cites a CONTEXT.md sentence is a rule the domain owns, so it names a test under
 * src/domain (ADR 0001, 0002): on #327 and #363 such a rule got its first green in app/ and was moved
 * into the domain by simplify, after the cost was paid. A cited term is the sign, *CONTEXT.md (Lookup)*:
 * a bare mention matched too, and on #380 a line saying CONTEXT.md names no rule was reworded to dodge
 * the pattern (narrowed on the user's word, epic 5's post-mortem).
 */
const DOMAIN_RULE = /CONTEXT\.md\s*\(/;
const DOMAIN_TEST = /src\/domain\/[\w./-]*\.test\.tsx?/;

/**
 * A line that cites an ADR names the test or lint rule's test that holds what it says: on #375 an ADR
 * amendment said the domain imports none of src/device, backed by the ADR itself and a note, and
 * nothing checked it until simplify found the lint rule did not name the directory.
 */
const ADR_CITED = /docs\/adr\/|\bADR \d{4}\b/;
const A_TEST = /[\w./-]+\.test\.tsx?\b|\.ya?ml\b/;

/**
 * A flow is a happy path's or what Jest cannot drive's (ADR 0011): a line backed by one alone says
 * which, or names its Jest test too. On #392 the let-go stood on a flow alone though Jest could drive
 * it, and Stryker found the gap after the build (the user's word, 9 December 2026, epic 6's post-mortem).
 */
const FLOW_BACKED = /[\w./-]+\.ya?ml\b/;
const JEST_BACKED = /[\w./-]+\.test\.tsx?\b/;
const FLOW_OWNS = /\bhappy path\b|\bJest cannot\b/i;

/**
 * An issue's acceptance line names the screen test that drives it, or says what Jest cannot: on #544
 * the AC's figure on Today was left to verify's walk, and code review wrote both screen tests after the
 * code, at the cost of four simplify rounds (the post-mortem of #544 and #545).
 */
const AC_LINE = /^\s*[-*]\s*#\d+ AC\b/;
const SCREEN_TEST = /[\w./-]+\.test\.tsx\b/;

/**
 * Refuses simplify's report, at its usual name `gates/simplify.md`, without a `criteria.md` beside
 * it whose every line maps one of the issue's criteria, a DESIGN.md sentence the change writes or a
 * PRD story the issue names to its test or measurement (feature-sign-off's entry). On #323 a
 * DESIGN.md line and a PRD story were built only after the build was called done.
 */
function criteriaMapped(file) {
  if (path.basename(file) !== 'simplify.md') return;
  const criteria = path.join(path.dirname(file), 'criteria.md');
  if (!existsSync(criteria)) {
    throw new Stop(
      `no ${criteria}: map each criterion, DESIGN.md sentence and PRD story to its test or measurement`,
    );
  }
  const bare = readFileSync(criteria, 'utf8')
    .split('\n')
    .filter(
      // Every line but a heading or a blank one: on #389 an un-bulleted line backed by nothing passed.
      (line) =>
        line.trim() !== '' &&
        !/^\s*#/.test(line) &&
        !REFERENCE_LINE.test(line) &&
        !DESIGN.test(line) &&
        !FLOW_LINE.test(line) &&
        !OWES_NONE.test(line) &&
        !RETIRES.test(line) &&
        (!BACKED.test(line) ||
          STILL_TO_COME.test(line) ||
          (AC_LINE.test(line) && !SCREEN_TEST.test(line) && !/\bJest cannot\b/i.test(line)) ||
          (DOMAIN_RULE.test(line) && !DOMAIN_TEST.test(line)) ||
          (ADR_CITED.test(line) && !A_TEST.test(line))),
    );
  if (bare.length > 0) {
    throw new Stop(`in ${criteria}, a line backed by nothing:\n  ${bare.join('\n  ')}`);
  }
  retiredGone(criteria);
  const lines = readFileSync(criteria, 'utf8').split('\n');
  const flowAlone = lines.filter(
    (line) =>
      !FLOW_LINE.test(line) &&
      FLOW_BACKED.test(line) &&
      !JEST_BACKED.test(line) &&
      !FLOW_OWNS.test(line),
  );
  if (flowAlone.length > 0) {
    throw new Stop(
      `in ${criteria}, a line backed by a flow alone: name its Jest test too, or say "happy path" or "Jest cannot …" (ADR 0011):\n  ${flowAlone.join('\n  ')}`,
    );
  }
  if (addsAColumn() && !lines.some((line) => MIGRATION.test(line))) {
    throw new Stop(
      `this change adds a column under src/storage/: add to ${criteria} a "- Migration:" line naming its three tests, made before and kept, two calls at once, and fails part way (ADR 0008's amendment), each in a .test.ts`,
    );
  }
  if (awaitsAPort() && !lines.some((line) => PENDING.test(line))) {
    throw new Stop(
      `this change awaits a port's call in a screen: add to ${criteria} a "- Pending:" line naming the screen test that holds the fake while it is pending (what shows, what a press does), or "- Pending: none owed, <why>"`,
    );
  }
  if (asksToDiscard() && !lines.some((line) => DISCARD.test(line))) {
    throw new Stop(
      `this change asks before a form is left: add to ${criteria} a "- Discard:" line naming the screen test that holds, from each way into the page, the question it asks while changed and that it asks none once saved (DESIGN.md, *Asking and telling*)`,
    );
  }
  if (formatsAFigure() && !lines.some((line) => ROUNDING.test(line))) {
    throw new Stop(
      `this change formats a figure on a screen: add to ${criteria} a "- Rounding:" line naming the test at the half and at float noise, its expected value read from the other place that shows the figure, or "- Rounding: none owed, <why>" (DESIGN.md, *Figures*)`,
    );
  }
  const readsEntries = addsToScreens(READS_ENTRIES);
  if (
    (readsEntries || addsToScreens(SETS_KCAL)) &&
    !lines.some((line) => FIGURES.test(line) || (!readsEntries && FIGURES_NONE.test(line)))
  ) {
    throw new Stop(
      `this change works out a figure from Entries on a screen: add to ${criteria} a "- Figures:" line naming the test of each kind DESIGN.md *Figures* sets, weighed, estimated with its about, unknown and zero, an estimate's total with its about included; calories set from no Entry may say "- Figures: none owed, <why>"`,
    );
  }
  if (changesAPort() && !lines.some((line) => FAKE.test(line))) {
    throw new Stop(
      `this change adds or changes a method on a port under src/storage/: add to ${criteria} a "- Fake:" line naming the test that holds, in its fake, every refusal and rule the real method holds, or "- Fake: none owed, <why>" (ADR 0001, *a fake says only what the real thing could say*)`,
    );
  }
  if (changesAScreen() && !lines.some((line) => DESIGN.test(line))) {
    throw new Stop(
      `this change alters a screen already there: add to ${criteria} a "- Design:" line naming each DESIGN.md line about it (grep DESIGN.md and app/design.tsx for its title), each "agrees" or "changed in <commit>", or "- Design: none owed, <why>"`,
    );
  }
  if (addsToScreens(OVER_A_READ)) {
    const states = lines.filter((line) => STATES.test(line));
    if (states.length === 0) {
      throw new Stop(
        `this change adds a condition over a read on a screen: add to ${criteria} a "- States:" line naming, for not read, unreadable, empty and some, a test this change adds or changes, with a query held as well where the screen filters (rn-dev, *Test strategy*)`,
      );
    }
    const missing = Object.keys(READ_STATES).filter(
      (state) => !states.some((line) => READ_STATES[state].test(line)),
    );
    if (missing.length > 0) {
      throw new Stop(
        `in ${criteria}, the "- States:" line leaves out ${missing.join(', ')}: name a test this change adds or changes for each of not read, unreadable, empty and some`,
      );
    }
    const changed = testsChanged();
    const unchanged = states
      .flatMap((line) => line.match(TEST_NAMED) ?? [])
      .filter((test) => !changed.includes(test));
    if (unchanged.length > 0) {
      throw new Stop(
        `in ${criteria}, a "- States:" line names a test this change left unchanged, which backs no state: ${unchanged.join(', ')}`,
      );
    }
  }
  const screens = screensAdded();
  if (screens.length > 0) {
    const changed = flowsChanged();
    const held = lines.some(
      (line) =>
        FLOW_LINE.test(line) &&
        (NONE_OWED.test(line) || changed.some((flow) => line.includes(flow))),
    );
    if (!held) {
      throw new Stop(
        `this change adds ${screens.join(', ')}: add to ${criteria} a "- Flow:" line naming the e2e flow the change adds or edits for its happy path, run in the build, or "- Flow: none owed, <why>" (verify, Part 0)`,
      );
    }
  }
  if (drawsOnAScreen() && !lines.some((line) => REFERENCE.test(line))) {
    throw new Stop(
      `this change draws on a screen: add to ${criteria} a "- Reference:" line naming the reference's file and commit whose words and show conditions its first tests took, or "- Reference: not a port" (rn-dev, *Test strategy*)`,
    );
  }
}

/**
 * A screen ported from the reference takes its words and show conditions from the reference's source
 * into its first tests (rn-dev): on #282 and again on #487 they were read only after the build.
 */
const REFERENCE_LINE = /^\s*[-*]\s*Reference:/i;

/** `- Retires: <phrase>, <phrase>`: the phrases a decision leaves setting nothing apart. */
const RETIRES = /^\s*[-*]\s*Retires:\s*(.+)$/i;

/**
 * Refuses criteria.md while a test's name or its Given still holds a phrase the change retires. On
 * #388 *for good* outlived the decision that retired it, and on #548 *to a user who counts calories*
 * stood in two names and six Givens after the other side was gone, found by a fourth simplify round.
 */
function retiredGone(criteria) {
  const phrases = readFileSync(criteria, 'utf8')
    .split('\n')
    .flatMap((line) => RETIRES.exec(line)?.[1].split(',') ?? [])
    .map((phrase) => phrase.trim().toLowerCase())
    .filter(Boolean);
  if (phrases.length === 0) return;
  const top = git(['rev-parse', '--show-toplevel']);
  const tests = git([
    'ls-files',
    '--cached',
    '--others',
    '--exclude-standard',
    '*.test.ts',
    '*.test.tsx',
  ])
    .split('\n')
    .filter(Boolean);
  const held = tests.flatMap((file) =>
    readFileSync(path.join(top, file), 'utf8')
      .split('\n')
      .map((line, i) => ({ line, at: `${file}:${i + 1}` }))
      .filter(
        ({ line }) =>
          /\b(?:it|test|describe)(?:\.each\(.*?\))?\(\s*['"`]|\/\/\s*Given\b/.test(line) &&
          phrases.some((phrase) => line.toLowerCase().includes(phrase)),
      )
      .map(({ line, at }) => `${at}: ${line.trim()}`),
  );
  if (held.length > 0) {
    throw new Stop(
      `a phrase criteria.md retires still names a test or its Given:\n  ${held.join('\n  ')}`,
    );
  }
}
const REFERENCE = /^\s*[-*]\s*Reference:\s*(?:\S*\w\.\w+\b.*\b[0-9a-f]{7,40}\b|not a port\b)/i;

/**
 * A line of JSX: a tag opened or closed after white space or punctuation, so a generic's `<T>`,
 * which follows a name, is not one.
 */
const JSX_LINE = /(?:^|[\s({[=?:&|,>])<\/?[A-Za-z][\w.]*(?=[\s/>]|$)/;

/** Whether the change adds, in app/ or src/components/ and outside their tests, a line of JSX. */
const drawsOnAScreen = () => addsToScreens(JSX_LINE);

/**
 * A new screen's happy path has its flow in the build, run before simplify (verify, Part 0): on #487
 * it was written at verify, and simplify rounds 8 to 10 reviewed that YAML alone.
 */
const FLOW_LINE = /^\s*[-*]\s*Flow:/i;
const NONE_OWED = /\bnone owed\b\W+\w/i;

/** The screens and components the change adds, outside their tests, each a .tsx that draws JSX. */
function screensAdded() {
  const top = git(['rev-parse', '--show-toplevel']);
  const where = [':/app', ':/src/components'];
  return [
    ...git(['diff', '--name-only', '--diff-filter=A', branchPoint(), '--', ...where]).split('\n'),
    ...git(['ls-files', '--others', '--exclude-standard', '--', ...where]).split('\n'),
  ].filter(
    (file) =>
      /\.tsx$/.test(file) &&
      !/\.test\./.test(file) &&
      existsSync(path.join(top, file)) &&
      readFileSync(path.join(top, file), 'utf8')
        .split('\n')
        .some((line) => JSX_LINE.test(line)),
  );
}

/**
 * Refuses code review's report while a criteria.md line that a flow alone backs, as a happy path or as
 * what Jest cannot drive, has no `- Flow-only:` line in it naming that criterion: whether Jest could is
 * a reviewer's judgement, which no pattern makes. On epic 6's bug bash "Jest cannot make the swipe"
 * backed a cancel Jest drives (the user's word, 9 December 2026, its post-mortem).
 */
function flowOwnedAnswered(file) {
  const criteria = path.join(path.dirname(file), 'criteria.md');
  if (!existsSync(criteria)) return;
  const answers = readFileSync(file, 'utf8')
    .split('\n')
    .filter((line) => /^\s*[-*]\s*Flow-only:/i.test(line));
  const unanswered = readFileSync(criteria, 'utf8')
    .split('\n')
    .filter((line) => FLOW_BACKED.test(line) && !JEST_BACKED.test(line) && FLOW_OWNS.test(line))
    .map((line) =>
      line
        .replace(/^\s*[-*]\s*/, '')
        .split(/[(:]/)[0]
        .trim(),
    )
    .filter((criterion) => !answers.some((answer) => answer.includes(criterion)));
  if (unanswered.length > 0) {
    throw new Stop(
      `in ${file}, no "- Flow-only: <criterion>: <its Jest route, or why there is none>" for:\n  ${unanswered.join('\n  ')}`,
    );
  }
}

/**
 * A page that asks before it is left asks from each way in: on #393 Edit ingredient, opened by a row's
 * press, asked Add ingredient's *Discard this ingredient?*, and code review found it after the DESIGN.md
 * sentence #392 wrote had not held it.
 */
const ASKS_TO_DISCARD = /\buse(?:Form)?Discard\(/;
const DISCARD = /^\s*[-*]\s*Discard:.*\.test\.tsx\b/i;

/**
 * A figure formatted on a screen, beside a judgement, is rounded the way the judgement went, from the
 * domain's kept figure (DESIGN.md, *Figures*): on #489 History's totals read 164 g of 164 g beside
 * *Protein short*, then a floor of 124.00000000000001 read 125 g, found by code review and simplify.
 */
const FORMATS_A_FIGURE = /(?<![\w.])(?:grams|kcal|talliedKcal|wholeUp|wholeDown)\(/;
const ROUNDING =
  /^\s*[-*]\s*Rounding:(?:(?=.*\bhalf\b)(?=.*\bnoise\b)(?=.*\bread from\b).*\.test\.tsx?\b|\s*none owed\W+\w)/i;
/** A line that says no test is owed, and why: backed by its reason. */
const OWES_NONE = /^\s*[-*]\s*(?:Rounding|Fake|Figures):\s*none owed\W+\w/i;

/**
 * A figure worked out from Entries on a screen is set as DESIGN.md *Figures* sets each kind: weighed
 * solid, estimated with *about*, unknown in words, a known zero as a figure, and a total takes the
 * surest kind in it. On #492 a day's Calories against its budget was written fresh beside History's
 * totals line and dropped *about* for a day of estimates alone; check-adrs found it at gate 4, after
 * simplify rounds 5 to 8, a Stryker run, a port change and renames. A reader of Entries always owes the
 * four; a `kcal(` alone may be a Food's figure, and says why none is owed.
 */
const READS_ENTRIES =
  /\b(?:listOn|listBetween|listCaloriesFrom|useCaloriesFrom|useEntriesBetween|useWindowEntries)\(/;
const SETS_KCAL = /(?<![\w.])(?:kcal|talliedKcal)\(/;
const FIGURES =
  /^\s*[-*]\s*Figures:(?=.*\bweighed\b)(?=.*\babout\b)(?=.*\bunknown\b)(?=.*\bzero\b).*\.test\.tsx?\b/i;
const FIGURES_NONE = /^\s*[-*]\s*Figures:\s*none owed\W+\w/i;

/**
 * A port's fake holds every refusal and rule the real method holds, not its signature alone (ADR 0001):
 * on #488 the fake's removeWeighIn removed the last weigh-in the real store refuses, found by check-adrs.
 */
const A_METHOD = /^\+\s*[a-z]\w*\??\s*\(/;
const FAKE = /^\s*[-*]\s*Fake:(?:.*\.test\.tsx?\b|\s*none owed\W+\w)/i;

/**
 * A condition widened over a read is tested against every state of the read (rn-dev, *Test strategy*):
 * on #558 the filter drawn on an empty catalog was backed for unreadable Foods by tests left unchanged,
 * with nothing typed, and code review, simplify and Stryker each found a state it drew wrong.
 */
const OVER_A_READ = /\bArray\.isArray\(|'unread(?:able)?'/;
const STATES = /^\s*[-*]\s*States:.*\.test\.tsx?\b/i;
// A path's segments, an Expo Router group's `(tabs)` among them, so app/(tabs)/(profile)/ reads whole.
const TEST_NAMED = /(?:[\w.-]+|\([\w-]+\))(?:\/(?:[\w.-]+|\([\w-]+\)))*\.test\.tsx?\b/g;
const READ_STATES = {
  'not read': /\bnot read\b/i,
  unreadable: /\bunreadable\b/i,
  empty: /\bempty\b/i,
  some: /\bsome\b/i,
};

/** The tests the change adds or changes, from the checkout's top, each still there. */
function testsChanged() {
  const top = git(['rev-parse', '--show-toplevel']);
  return [
    ...git(['diff', '--name-only', branchPoint(), '--', ':/']).split('\n'),
    ...git(['ls-files', '--others', '--exclude-standard', '--full-name', '--', ':/']).split('\n'),
  ].filter((file) => /\.test\.tsx?$/.test(file) && existsSync(path.join(top, file)));
}

/**
 * A change to what a screen already there shows checks what DESIGN.md says of it: on #559 Add ingredient
 * came to offer Common foods while DESIGN.md said it offered none, and check-adrs and a second code
 * review found two stale sentences, past simplify's rounds and a flow suite.
 */
const DESIGN = /^\s*[-*]\s*Design:\s*(?:.*\bDESIGN\.md:\d+|none owed\W+\w)/i;

/**
 * Whether the change modifies, under app/ and outside its tests and the design page, a screen at the
 * branch point, in a checkout with a DESIGN.md to say anything of it.
 */
function changesAScreen() {
  const top = git(['rev-parse', '--show-toplevel']);
  if (!existsSync(path.join(top, 'DESIGN.md'))) return false;
  return (
    git([
      'diff',
      '--name-only',
      '--diff-filter=M',
      branchPoint(),
      treeNow(),
      '--',
      ':/app',
      ':(top,exclude,glob)**/*.test.*',
      ':(top,exclude)app/design.tsx',
    ]) !== ''
  );
}

/** Whether the change adds or changes, in a port's interface under src/storage/, a method's line. */
function changesAPort() {
  return git([
    'diff',
    '-U0',
    branchPoint(),
    treeNow(),
    '--',
    ':(top,glob)src/storage/*Store.ts',
    ':(top,exclude,glob)src/storage/InMemory*',
    ':(top,exclude,glob)src/storage/Sqlite*',
  ])
    .split('\n')
    .some((line) => A_METHOD.test(line));
}

/** Whether the change adds, in app/ or src/components/ and outside their tests, a call to a figures.ts formatter. */
const formatsAFigure = () => addsToScreens(FORMATS_A_FIGURE);

/** Whether the change adds, in app/ or src/components/ and outside their tests, a line that asks to discard. */
const asksToDiscard = () => addsToScreens(ASKS_TO_DISCARD);

/**
 * A screen or component that awaits a port's call, or aborts one, has a state while it is pending: on
 * #323, #325 and #327 what showed or what a press did then was missed, and code review found it.
 */
const AWAITS_A_PORT = /\bawait\s+[a-z]\w*\.\w+\(|\bnew AbortController\(/;
const PENDING = /^\s*[-*]\s*Pending:.*(?:\.test\.tsx\b|none owed)/i;

/** Whether the change adds, in app/ or src/components/ and outside their tests, a line that awaits a port. */
const awaitsAPort = () => addsToScreens(AWAITS_A_PORT);

/** Whether the change adds, in app/ or src/components/ and outside their tests, a line matching `pattern`. */
function addsToScreens(pattern) {
  return git([
    'diff',
    '-U0',
    branchPoint(),
    treeNow(),
    '--',
    ':/app',
    ':/src/components',
    ':(top,exclude,glob)**/*.test.*',
  ])
    .split('\n')
    .some((line) => line.startsWith('+') && !line.startsWith('+++') && pattern.test(line));
}

/**
 * A migration's three tests come with its ALTER (ADR 0008's amendment): on #392 they were written only
 * after check-adrs found them missing, past four simplify rounds.
 */
const ADDS_A_COLUMN = /\bADD COLUMN\b/i;
const MIGRATION = /^\s*[-*]\s*Migration:.*made before.*at once.*part way.*\.test\.ts\b/i;

/** Whether the change adds, under src/storage/ and outside its tests, a line that adds a column. */
function addsAColumn() {
  return git([
    'diff',
    '-U0',
    branchPoint(),
    treeNow(),
    '--',
    ':/src/storage',
    ':(top,exclude,glob)**/*.test.*',
  ])
    .split('\n')
    .some((line) => line.startsWith('+') && !line.startsWith('+++') && ADDS_A_COLUMN.test(line));
}

const flowsFile = (issue) => path.join(dirOf(issue), 'flows.json');
/** A flow or a step by what it runs, so a run stands over a change to its comments alone. */
const contentOf = (top, file) => createHash('sha256').update(asItRunsNow(top, file)).digest('hex');

/** The flows the change adds or edits, from the checkout's top, each still there. */
function flowsChanged() {
  const top = git(['rev-parse', '--show-toplevel']);
  return [
    ...git(['diff', '--name-only', branchPoint(), '--', ':/e2e']).split('\n'),
    ...git(['ls-files', '--others', '--exclude-standard', '--', ':/e2e']).split('\n'),
  ].filter((file) => FLOW.test(file) && existsSync(path.join(top, file)));
}

/**
 * Refuses simplify while a flow the change adds or edits has no passing run over its content as it
 * stands (#390: a flow written in the build was first run at verify, and failed), and while a flow
 * that drives a screen the change touches has none (#492: `your-weight.yaml` asserted the readout the
 * change extended, was first run in verify's 36-minute suite, and failed, voiding all five stamps).
 */
function flowsRun(issue) {
  const top = git(['rev-parse', '--show-toplevel']);
  const passed = existsSync(flowsFile(issue))
    ? JSON.parse(readFileSync(flowsFile(issue), 'utf8'))
    : {};
  const owed = [...new Set([...flowsChanged(), ...flowsDriving(screensTouched())])];
  const unrun = owed.filter((file) => passed[file] !== contentOf(top, file));
  if (unrun.length > 0) {
    throw new Stop(
      `no passing run over these flows as they stand, each one the change adds or edits or one that drives a screen it touches: ${unrun.join(', ')}. Run them, then charters.mjs flows ${issue} --junit <report>`,
    );
  }
}

/** Each tab by the label a flow taps, and the route of the screen it opens. */
const TABS = { Today: '', Progress: 'progress', Foods: 'foods', Profile: 'profile' };
const SCHEME = 'macropilot://';

/** The route an app/ file is opened at: its path with its groups, `index` and extension left out. */
const routeOf = (file) =>
  file
    .replace(/^app\//, '')
    .replace(/\.tsx?$/, '')
    .split('/')
    .filter((part) => !/^\(.*\)$/.test(part) && part !== 'index')
    .join('/');

/** The file an import names, from the checkout's top and without its extension; none for a package. */
function importedFile(from, spec) {
  if (spec.startsWith('@/')) return `src/${spec.slice(2)}`;
  if (spec.startsWith('.')) return path.posix.join(path.posix.dirname(from), spec);
  return undefined;
}

const SOURCE_FILE = /\.tsx?$/;
const withoutExtension = (file) => file.replace(SOURCE_FILE, '');

/**
 * The routes of the screens the change touches: a screen under app/ it edits or adds, and one that
 * imports, directly or through other components, a file under src/components/ it edits or adds.
 *
 * Limits, kept so the mapping stays one a test can hold: a layout (`_layout`) or `+` file is no
 * screen here; an import is followed only by its `@/` or relative path, never a package or an index
 * file; and a change under src/domain/ or src/storage/ touches no screen here, though one shows it.
 */
function screensTouched() {
  const top = git(['rev-parse', '--show-toplevel']);
  const where = [':/app', ':/src/components'];
  const sources = (args) =>
    git(args)
      .split('\n')
      .filter(
        (file) =>
          SOURCE_FILE.test(file) && !/\.test\./.test(file) && existsSync(path.join(top, file)),
      );
  const changed = [
    ...sources(['diff', '--name-only', branchPoint(), '--', ...where]),
    ...sources(['ls-files', '--others', '--exclude-standard', '--', ...where]),
  ];
  const touched = new Set(
    changed.filter((file) => file.startsWith('src/components/')).map(withoutExtension),
  );
  if (touched.size === 0 && !changed.some((file) => file.startsWith('app/'))) return [];
  const all = [
    ...new Set(sources(['ls-files', '--cached', '--others', '--exclude-standard', '--', ...where])),
  ];
  const imports = new Map(
    all.map((file) => [
      file,
      [...readFileSync(path.join(top, file), 'utf8').matchAll(/\bfrom\s+['"]([^'"]+)['"]/g)]
        .map(([, spec]) => importedFile(file, spec))
        .filter(Boolean),
    ]),
  );
  const importsTouched = (file) => imports.get(file).some((named) => touched.has(named));
  for (let grew = true; grew;) {
    grew = false;
    for (const file of all) {
      if (file.startsWith('src/components/') && !touched.has(withoutExtension(file))) {
        if (importsTouched(file)) {
          touched.add(withoutExtension(file));
          grew = true;
        }
      }
    }
  }
  const screens = all.filter(
    (file) =>
      file.startsWith('app/') &&
      !/^[_+]/.test(path.posix.basename(file)) &&
      (changed.includes(file) || importsTouched(file)),
  );
  return [...new Set(screens.map(routeOf))];
}

/**
 * The routes a flow drives: each it, or a step it runs, opens by its link (`openLink:
 * 'macropilot://history'`) or by tapping its tab's label (`tapOn: 'Progress'`).
 *
 * Limits: a screen reached by a press inside another (History from Progress's row, Log from Today's
 * +) is driven only by a flow that opens its link; and Today, where steps/start.yaml lands every flow,
 * is driven only by one that opens `macropilot://` or taps its tab, since counting the landing would
 * owe the whole suite for every change to it.
 */
function routesDriven(flow) {
  const routes = new Set();
  const visit = (node) => {
    if (Array.isArray(node)) node.forEach(visit);
    else if (node && typeof node === 'object') {
      for (const [key, value] of Object.entries(node)) {
        const named = typeof value === 'string' ? value : (value?.link ?? value?.text);
        if (key === 'openLink' && named?.startsWith(SCHEME)) {
          routes.add(
            named
              .slice(SCHEME.length)
              .split(/[?#]/)[0]
              .replace(/^\/+|\/+$/g, ''),
          );
        }
        if (key === 'tapOn' && Object.hasOwn(TABS, named ?? '')) routes.add(TABS[named]);
        visit(value);
      }
    }
  };
  for (const file of [flow, ...stepsOf(flow)]) visit(yaml.loadAll(readFileSync(file, 'utf8')));
  return routes;
}

/** The flows under e2e/, not their steps, that drive one of these routes. */
function flowsDriving(routes) {
  if (routes.length === 0) return [];
  const top = git(['rev-parse', '--show-toplevel']);
  return git(['ls-files', '--cached', '--others', '--exclude-standard', '--', ':/e2e'])
    .split('\n')
    .filter((file) => /^e2e\/[^/]+\.ya?ml$/.test(file) && existsSync(path.join(top, file)))
    .filter((file) => {
      const driven = routesDriven(path.join(top, file));
      return routes.some((route) => driven.has(route));
    });
}

const ANGLES = ['reuse', 'simplification', 'efficiency', 'altitude'];
/** Where Claude Code keeps each session's subagents: `<project>/<session>/subagents/agent-<id>.*`. */
const TRANSCRIPTS = process.env.CHARTERS_TRANSCRIPTS ?? path.join(homedir(), '.claude', 'projects');

/** The one angle a simplify-reviewer was sent, from its first prompt; none for another agent or several. */
function angleOf(id) {
  for (const project of readdirSync(TRANSCRIPTS)) {
    for (const session of readdirSync(path.join(TRANSCRIPTS, project))) {
      const base = path.join(TRANSCRIPTS, project, session, 'subagents', `agent-${id}`);
      if (!existsSync(`${base}.meta.json`)) continue;
      if (JSON.parse(readFileSync(`${base}.meta.json`, 'utf8')).agentType !== 'simplify-reviewer') {
        return undefined;
      }
      const [first] = readFileSync(`${base}.jsonl`, 'utf8').split('\n');
      const prompt = JSON.parse(first).message?.content;
      const text = typeof prompt === 'string' ? prompt : (prompt?.[0]?.text ?? '');
      return new RegExp(`^Angle: (${ANGLES.join('|')})\\.`).exec(text)?.[1];
    }
  }
  return undefined;
}

/** When a reviewer started, from its transcript's first line; none where the transcript gives none. */
function startOf(id) {
  for (const project of readdirSync(TRANSCRIPTS)) {
    for (const session of readdirSync(path.join(TRANSCRIPTS, project))) {
      const transcript = path.join(TRANSCRIPTS, project, session, 'subagents', `agent-${id}.jsonl`);
      if (!existsSync(transcript)) continue;
      const { timestamp } = JSON.parse(readFileSync(transcript, 'utf8').split('\n')[0]);
      return timestamp ? Date.parse(timestamp) : undefined;
    }
  }
  return undefined;
}

/**
 * Refuses a report naming a photo this checkout's latest session never opened with Read (the user's
 * word, 19 December 2026: on #560 verify.md said its photos were looked at while one was opened only
 * after the post-mortem's miner asked).
 */
function photosOpened(file) {
  const named = [...readFileSync(file, 'utf8').matchAll(/[\w./-]+\.png\b/g)].map(([name]) => name);
  if (named.length === 0) return;
  const project = path.join(TRANSCRIPTS, process.cwd().replace(/[^A-Za-z0-9]/g, '-'));
  const sessions = existsSync(project)
    ? readdirSync(project)
        .filter((name) => name.endsWith('.jsonl'))
        .map((name) => path.join(project, name))
    : [];
  const [latest] = sessions.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
  const opened = (latest ? readFileSync(latest, 'utf8').split('\n') : [])
    .filter((line) => line.includes('"Read"') && line.includes('.png'))
    .flatMap((line) => JSON.parse(line).message?.content ?? [])
    .filter((part) => part?.type === 'tool_use' && part.name === 'Read')
    .map((part) => part.input?.file_path ?? '');
  const unopened = [...new Set(named)].filter(
    (name) => !opened.some((read) => read === name || read.endsWith(`/${name}`)),
  );
  if (unopened.length > 0) {
    throw new Stop(
      `photos named but never opened: open each with Read\n  ${unopened.join('\n  ')}`,
    );
  }
}

const criteriaFile = (issue) => path.join(dirOf(issue), 'criteria.json');

/**
 * Refuses simplify whose first reviewer started before `criteria` last passed on its own (the user's
 * word, 14 December 2026: on #323, #489 and #491 reviewers were sent over an unbacked criteria.md, and
 * the rounds were paid for again).
 */
function criteriaFirst(issue, file) {
  const starts = [...readFileSync(file, 'utf8').matchAll(/^Reviewers:(.*)$/gm)]
    .flatMap(([, ids]) => ids.trim().split(/\s+/).filter(Boolean))
    .map(startOf)
    .filter((start) => start !== undefined);
  if (starts.length === 0) return;
  const passed = existsSync(criteriaFile(issue))
    ? JSON.parse(readFileSync(criteriaFile(issue), 'utf8')).passed
    : undefined;
  if (passed === undefined || passed > Math.min(...starts)) {
    throw new Stop(
      `criteria.md is checked before simplify's first reviewer starts: run charters.mjs criteria ${issue} --evidence <gates>/criteria.md, then the reviewers`,
    );
  }
}

/**
 * Refuses simplify unless each round named four simplify-reviewer agents, one an angle (the user's
 * word, 6 and 10 December 2026: on #467 three rounds sent one reviewer every angle).
 */
function fourReviewers(file) {
  const named = [...readFileSync(file, 'utf8').matchAll(/^Reviewers:(.*)$/gm)];
  const rounds = named.length > 0 ? named : [[undefined, '']];
  for (const [, ids] of rounds) {
    const taken = new Set(ids.trim().split(/\s+/).filter(Boolean).map(angleOf));
    const untaken = ANGLES.filter((angle) => !taken.has(angle));
    if (untaken.length > 0) {
      throw new Stop(
        `a simplify round names four simplify-reviewer agents, one an angle, as \`Reviewers: <id> <id> <id> <id>\`; no reviewer of its own took: ${untaken.join(', ')}`,
      );
    }
  }
}

const PRETTIER = createRequire(import.meta.url).resolve('prettier/bin/prettier.cjs');

/**
 * Refuses simplify while a file the change touched is not as Prettier writes it: formatted after the
 * gates, it voids every stamp (#467, at verify). A checkout that keeps no Prettier config holds no format.
 */
function formatted() {
  const top = git(['rev-parse', '--show-toplevel']);
  if (!existsSync(path.join(top, '.prettierrc'))) return;
  const touched = [
    ...git(['diff', '--name-only', branchPoint()]).split('\n'),
    ...git(['ls-files', '--others', '--exclude-standard']).split('\n'),
  ].filter((file) => file && existsSync(path.join(top, file)));
  if (touched.length === 0) return;
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    [PRETTIER, '--list-different', '--ignore-unknown', ...touched],
    { cwd: top, encoding: 'utf8' },
  );
  if (status !== 0) {
    throw new Stop(
      `not as Prettier writes them, so format them before any gate: ${(stdout + stderr).trim().split('\n').join(', ')}`,
    );
  }
}

/**
 * Every `runFlow` file named anywhere in a flow's parsed documents: a bare name, or a map's `file`. One
 * behind a `when` is left out: the flow may have passed without running it.
 */
function runFlowsIn(node, found = []) {
  if (Array.isArray(node)) node.forEach((item) => runFlowsIn(item, found));
  else if (node && typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) {
      const named = typeof value === 'string' ? value : value?.file;
      if (key === 'runFlow' && typeof named === 'string' && !value?.when) found.push(named);
      runFlowsIn(value, found);
    }
  }
  return found;
}

/**
 * The steps a flow runs, and the steps those run. A step has no testcase of its own: it ran, as it
 * stands, inside the flow that passed.
 */
function stepsOf(flow, seen = new Set()) {
  for (const step of runFlowsIn(yaml.loadAll(readFileSync(flow, 'utf8')))) {
    const file = path.resolve(path.dirname(flow), step);
    if (seen.has(file) || !existsSync(file)) continue;
    seen.add(file);
    stepsOf(file, seen);
  }
  return seen;
}

/** Records each flow a JUnit report says passed, and each step it ran, by its content as it stands. */
function flows(issue, { junit }) {
  if (!junit) throw new Stop('flows is recorded from the suite run: --junit <report>');
  const top = git(['rev-parse', '--show-toplevel']);
  const passed = existsSync(flowsFile(issue))
    ? JSON.parse(readFileSync(flowsFile(issue), 'utf8'))
    : {};
  for (const [, attributes, body] of readFileSync(junit, 'utf8').matchAll(
    /<testcase\b([^>]*)>([\s\S]*?)<\/testcase>/g,
  )) {
    const file = /\bfile="([^"]+)"/.exec(attributes)?.[1];
    if (!file || /<(failure|error)\b/.test(body)) continue;
    for (const step of [file, ...stepsOf(file)]) {
      const relative = path.relative(top, step);
      passed[relative] = contentOf(top, relative);
    }
  }
  mkdirSync(dirOf(issue), { recursive: true });
  writeFileSync(flowsFile(issue), JSON.stringify(passed, null, 2));
}

function gate(issue, name, { photos, evidence: report }) {
  if (!GATES.includes(name)) throw new Stop(`a gate is one of ${GATES.join(', ')}`);
  if (!report && !(photos && name === 'verify')) {
    throw new Stop(`${name} is recorded on what its run left: --evidence <report>`);
  }
  toolingApart();
  if (report) {
    const [file] = evidence({ snapshot: report });
    if (statSync(file).mtimeMs < lastEdit()) {
      throw new Stop(`${file} is older than the last edit, so run ${name} again`);
    }
    if (name === 'code-review') {
      unbacked(file);
      flowOwnedAnswered(file);
    }
    if (name === 'simplify') {
      criteriaMapped(file);
      flowsRun(issue);
      formatted();
      fourReviewers(file);
      criteriaFirst(issue, file);
    }
    photosOpened(file);
    reReadOverProse(issue, name, file);
    sectionsKept(issue, name, file);
  }
  if (photos) {
    const stale = stalePhotos(photos);
    if (stale.length > 0) {
      throw new Stop(`older than the code they are of, so take them again: ${stale.join(', ')}`);
    }
  }
  mkdirSync(dirOf(issue), { recursive: true });
  const gates = loadGates(issue);
  gates[name] = codeOf(name);
  gates.mutable = { ...gates.mutable, [name]: codeNow(MUTABLE) };
  gates.tree = { ...gates.tree, [name]: treeNow() };
  if (report) {
    const [file] = evidence({ snapshot: report });
    const headings = sectionsOf(readFileSync(file, 'utf8')).map((s) => s.split('\n')[0]);
    gates.sections = { ...gates.sections, [name]: { file, hashes: sectionHashes(file), headings } };
  }
  writeFileSync(gatesFile(issue), JSON.stringify(gates, null, 2));
}

/** A report's rounds: its sections from each `##` heading, not the text before the first. */
const sectionsOf = (text) => text.split(/^(?=##\s)/m).filter((s) => /^##\s/.test(s));

const sectionHashes = (file) =>
  sectionsOf(readFileSync(file, 'utf8')).map((section) =>
    createHash('sha256').update(section.trimEnd()).digest('hex'),
  );

/**
 * A report's sections that an earlier stamp of the gate read stand as they were: a round is added
 * below them, never written over (#486, #487, #490: headings renamed to get a stamp, the sixth check
 * met by wording).
 */
function sectionsKept(issue, name, file) {
  const earlier = loadGates(issue).sections?.[name];
  if (!earlier || earlier.file !== file) return;
  const now = sectionHashes(file);
  const rewritten = earlier.hashes.findIndex((hash, i) => now[i] !== hash);
  if (rewritten === -1) return;
  throw new Stop(
    `${file}: a section an earlier ${name} stamp read was rewritten (${earlier.headings[rewritten]}); put it back as it was and add the new round below`,
  );
}

/**
 * Whether the code changed since `tree` only by a merge of origin/main: each file Stryker reads that
 * differs from it is as main has it, or holds the change's own lines as the gate saw them, which
 * git combined with main's (the user's word, 12 December 2026, epic #11's question 22).
 */
function mainAlone(tree) {
  if (!tree) return false;
  const now = treeNow();
  const changed = git(['diff', '--name-only', tree, now, '--', ...MUTABLE])
    .split('\n')
    .filter(Boolean);
  try {
    const unlikeMain = git(['diff', '--name-only', 'origin/main', now, '--', ...changed])
      .split('\n')
      .filter(Boolean);
    if (unlikeMain.length === 0) return true;
    const base = baseOf(tree);
    return (
      base !== undefined &&
      unlikeMain.every((file) => ownLines(base, tree, file) === ownLines('origin/main', now, file))
    );
  } catch {
    return false;
  }
}

/** The lines a diff of `file` adds and removes, without where they stand, which main's lines move. */
const ownLines = (from, to, file) =>
  git(['diff', '-U0', from, to, '--', file])
    .split('\n')
    .filter((line) => /^[-+](?!-- |\+\+ )/.test(line))
    .join('\n');

/** The main commit the change stood on when its code was `tree`: from the commit holding that tree. */
function baseOf(tree) {
  const commit = git(['log', '--format=%H %T', 'HEAD'])
    .split('\n')
    .find((line) => line.endsWith(` ${tree}`))
    ?.split(' ')[0];
  return commit && git(['merge-base', commit, 'origin/main']);
}

/** A report's section saying the gate was read again by hand, not run. */
const RE_READ = /^#+\s.*\bre-?read\b/im;

/** A report's last section, from its last `##` heading: the round that stands, earlier ones history. */
const lastSection = (text) => text.split(/^(?=##\s)/m).at(-1);

/**
 * A gate is read again by hand only over a delta of prose, of a tooling test, or of a merge of
 * origin/main alone (feature-sign-off; the user's word on #363, *do not add an exemption*, and on epic
 * #11): a re-read over the change's own code or an app test since its last run is refused, and the
 * gate is run again in full.
 */
function reReadOverProse(issue, name, file) {
  const gates = loadGates(issue);
  const ranOn = gates.mutable?.[name];
  if (
    ranOn &&
    RE_READ.test(lastSection(readFileSync(file, 'utf8'))) &&
    ranOn !== codeNow(MUTABLE) &&
    !mainAlone(gates.tree?.[name])
  ) {
    throw new Stop(
      `${file} says ${name} was re-read by hand, but code or a test changed since it ran: run ${name} again in full`,
    );
  }
}

/** `hashOf` over a commit's tree for each set of paths, read from a worktree of its own. */
function codeAt(commit, ...pathSets) {
  const dir = mkdtempSync(path.join(tmpdir(), 'at-'));
  const back = process.cwd();
  git(['worktree', 'add', '--detach', dir, commit]);
  try {
    process.chdir(dir);
    ran.clear();
    return pathSets.map(hashOf);
  } finally {
    process.chdir(back);
    ran.clear();
    git(['worktree', 'remove', '--force', dir]);
  }
}

/**
 * Carries gates recorded under an older list of what Stryker reads onto today's list, over the commit
 * they were recorded on, so the rules that keep mutation-test and allow a re-read judge them as they
 * judge a gate recorded today (the user's word, 12 December 2026, on epic #11's stacked branches).
 */
function restamp(issue, { on }) {
  const gates = loadGates(issue);
  const [tree, code] = codeAt(on, [':/'], MUTABLE);
  const elsewhere = GATES.filter((name) => name !== 'mutation-test' && gates[name] !== tree);
  if (elsewhere.length > 0) {
    throw new Stop(`${elsewhere.join(', ')} not recorded on ${on}: run each again in full`);
  }
  // The four saw the code Stryker read under the older list as it was when each was recorded.
  const unseen = GATES.filter((name) => gates.mutable?.[name] !== gates['mutation-test']);
  if (unseen.length > 0) {
    throw new Stop(`mutation-test ran on other code than ${unseen.join(', ')}: run it again`);
  }
  gates['mutation-test'] = code;
  gates.mutable = Object.fromEntries(GATES.map((name) => [name, code]));
  const recordedOn = git(['rev-parse', `${on}^{tree}`]);
  gates.tree = Object.fromEntries(GATES.map((name) => [name, recordedOn]));
  writeFileSync(gatesFile(issue), JSON.stringify(gates, null, 2));
}

/** Every gate on the code as it stands: a fix made after one sends it round again. */
function checkGates(issue) {
  const gates = loadGates(issue);
  const states = GATES.map((name) => [
    name,
    !gates[name] ? 'missing' : gates[name] === codeOf(name) ? 'ok' : 'stale',
  ]);
  for (const [name, state] of states) console.log(`${name} ${state}`);
  const owed = states.filter(([, state]) => state !== 'ok').length;
  if (owed > 0) throw new Stop(`INCOMPLETE: ${owed} of ${GATES.length} gates to run on this code`);
  console.log(`${GATES.length} gates, every one on this code`);
}

/** The sign-off's own tooling: a fix to it in a feature's diff voids the feature's stamps. */
const SIGN_OFF_TOOLING =
  /^(?:\.claude\/hooks\/|\.claude\/skills\/break-it\/scripts\/charters\.mjs$)/;

/**
 * A feature, changing app/ or src/, carries no fix to the sign-off's tooling: that goes on a branch of
 * its own, merged first (feature-sign-off). On #561 a charters.mjs fix was committed on the feature,
 * then moved by a worktree, a cherry-pick, a revert and a merge of main back in.
 */
/** The files the branch changed since it left main, those not yet tracked included, deletions left out. */
function changedFiles() {
  const top = git(['rev-parse', '--show-toplevel']);
  return [
    ...git(['diff', '--name-only', branchPoint(), '--', ':/']).split('\n'),
    ...git(['ls-files', '--others', '--exclude-standard', '--full-name', '--', ':/']).split('\n'),
  ].filter((file) => file && existsSync(path.join(top, file)));
}

function toolingApart() {
  const changed = changedFiles();
  const tooling = changed.filter((file) => SIGN_OFF_TOOLING.test(file));
  if (tooling.length > 0 && changed.some((file) => /^(?:app|src)\//.test(file))) {
    throw new Stop(
      `this feature changes the sign-off's tooling; fix it on a branch of its own, merged first:\n  ${tooling.join('\n  ')}`,
    );
  }
}

/**
 * A change that writes CONTEXT.md has the sentence read against the user's decision it cites before the
 * gates: `decision-check.md` beside criteria.md. On #544 and #545 the build added a condition neither
 * decision stated, found by code review and check-adrs at sign-off, at the cost of three rounds of every
 * gate (the user's word, 20 December 2026, their post-mortem).
 */
function decisionChecked(criteria) {
  if (!changedFiles().includes('CONTEXT.md')) return;
  const check = path.join(path.dirname(path.resolve(criteria)), 'decision-check.md');
  if (!existsSync(check)) {
    throw new Stop(
      `this change writes CONTEXT.md: have the adr-checker read each new sentence against the decision it cites, at the first red, and write ${check}`,
    );
  }
  const checker = /^Checker:\s*(\S+)/m.exec(readFileSync(check, 'utf8'))?.[1];
  if (!checker || agentTypeOf(checker) !== 'adr-checker') {
    throw new Stop(`${check} names no adr-checker's run: a line "Checker: <its agent id>"`);
  }
}

/** The type of agent an id ran as, from its transcript's meta; none for an id no session holds. */
function agentTypeOf(id) {
  for (const project of readdirSync(TRANSCRIPTS)) {
    for (const session of readdirSync(path.join(TRANSCRIPTS, project))) {
      const meta = path.join(TRANSCRIPTS, project, session, 'subagents', `agent-${id}.meta.json`);
      if (existsSync(meta)) return JSON.parse(readFileSync(meta, 'utf8')).agentType;
    }
  }
  return undefined;
}

/**
 * Runs simplify's stamp's checks on criteria.md alone, at sign-off's entry, so a line backed by
 * nothing is found before the reviewers' rounds are paid for (on #491 two rounds, eight reviewers).
 */
function criteria(issue, { evidence: file }) {
  if (!file) throw new Stop('criteria is checked on its file: --evidence <gates>/criteria.md');
  toolingApart();
  decisionChecked(file);
  criteriaMapped(path.join(path.dirname(path.resolve(file)), 'simplify.md'));
  photosOpened(file);
  mkdirSync(dirOf(issue), { recursive: true });
  writeFileSync(criteriaFile(issue), JSON.stringify({ passed: Date.now() }));
  console.log(`${file}: every line backed`);
}

function check(issue) {
  const { charters } = loadOnThisCode(issue);
  for (const { key, text, result } of charters) {
    console.log(`${key} ${result?.status ?? 'missing'}: ${text}`);
    if (result) console.log(`  ${[result.note, ...result.evidence].join('\n  ')}`);
  }
  const missing = charters.filter(({ result }) => !result).length;
  if (charters.length === 0) throw new Stop('INCOMPLETE: no charter was explored');
  if (missing > 0) throw new Stop(`INCOMPLETE: ${missing} of ${charters.length} have no result`);
  console.log(`${charters.length} explored, every one with a result`);
}

try {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      snapshot: { type: 'string' },
      screenshot: { type: 'string' },
      note: { type: 'string' },
      base: { type: 'string' },
      photos: { type: 'string' },
      evidence: { type: 'string' },
      junit: { type: 'string' },
      on: { type: 'string' },
    },
  });
  const [command, first, second] = positionals;
  if (command === 'head') head(issueOf(first), values);
  else if (command === 'charter') charter(issueOf(first), second);
  else if (command === 'record') record(first, second, values);
  else if (command === 'check') check(issueOf(first));
  else if (command === 'gate') gate(issueOf(first), second, values);
  else if (command === 'gates') checkGates(issueOf(first));
  else if (command === 'flows') flows(issueOf(first), values);
  else if (command === 'restamp') restamp(issueOf(first), values);
  else if (command === 'criteria') criteria(issueOf(first), values);
  else
    throw new Stop(
      'usage: charters.mjs head | charter | record | check | gate | gates | flows | restamp | criteria',
    );
} catch (error) {
  console.error(error instanceof Stop ? error.message : error);
  process.exitCode = 1;
}
