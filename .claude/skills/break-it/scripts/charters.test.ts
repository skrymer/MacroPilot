import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const SCRIPT = path.join(__dirname, 'charters.mjs');
const CHARTER = 'explore the log form with a double tap to discover a duplicate entry';

/** Where reviewers' transcripts are found, kept as Claude Code keeps them: <project>/<session>/subagents. */
const TRANSCRIPTS = mkdtempSync(path.join(tmpdir(), 'transcripts-'));

/**
 * The environment without git's own variables, which a git hook sets and git obeys over the cwd, and
 * with the reviewers' transcripts here.
 */
const ISOLATED = {
  ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_'))),
  CHARTERS_TRANSCRIPTS: TRANSCRIPTS,
};

let reviewers = 0;
/** A simplify-reviewer's transcript for each angle given, and the report's line that names them. */
const reviewersFor = (angles: string[]) => {
  const subagents = path.join(TRANSCRIPTS, 'project', 'session', 'subagents');
  mkdirSync(subagents, { recursive: true });
  const ids = angles.map((angle) => {
    const id = `a${String(reviewers++).padStart(16, '0')}`;
    writeFileSync(
      path.join(subagents, `agent-${id}.meta.json`),
      JSON.stringify({ agentType: 'simplify-reviewer' }),
    );
    writeFileSync(
      path.join(subagents, `agent-${id}.jsonl`),
      `${JSON.stringify({ type: 'user', message: { role: 'user', content: `Angle: ${angle}. Review the diff.` } })}\n`,
    );
    return id;
  });
  return `Reviewers: ${ids.join(' ')}\n`;
};

/** Reviewers as `reviewersFor` makes them, each transcript's first line stamped with when it started. */
const reviewersStartedAt = (angles: string[], timestamp: string) => {
  const line = reviewersFor(angles);
  const subagents = path.join(TRANSCRIPTS, 'project', 'session', 'subagents');
  for (const id of line.replace('Reviewers:', '').trim().split(' ')) {
    const transcript = path.join(subagents, `agent-${id}.jsonl`);
    const first = JSON.parse(readFileSync(transcript, 'utf8').split('\n')[0] ?? '');
    writeFileSync(transcript, `${JSON.stringify({ ...first, timestamp })}\n`);
  }
  return line;
};

/** Four reviewers, one an angle, as simplify's report names them. */
const REVIEWERS = reviewersFor(['reuse', 'simplification', 'efficiency', 'altitude']);

/** A snapshot that shows a screen, as a gate's evidence. */
const EVIDENCE = '@e2 [group] "Today" [selected]\n';

/** A git repo holding one committed file, and evidence of each kind outside it. */
const repo = () => {
  const root = mkdtempSync(path.join(tmpdir(), 'charters-'));
  const git = (...args: string[]) => spawnSync('git', args, { cwd: root, env: ISOLATED });
  git('init', '-q');
  writeFileSync(path.join(root, 'a.ts'), 'export const a = 1;\n');
  git('add', '-A');
  git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'a');
  const shot = path.join(mkdtempSync(path.join(tmpdir(), 'shot-')), 'shot.png');
  writeFileSync(shot, 'png');
  const snapshot = path.join(path.dirname(shot), 'snapshot.txt');
  writeFileSync(snapshot, EVIDENCE);
  const empty = path.join(path.dirname(shot), 'empty.txt');
  writeFileSync(empty, '');
  return { root, shot, snapshot, empty };
};

const run = (root: string, ...args: string[]) => {
  const { status, stdout, stderr } = spawnSync('node', [SCRIPT, ...args], {
    cwd: root,
    env: ISOLATED,
    encoding: 'utf8',
  });
  return { status, output: stdout + stderr };
};

/** A repo stamped for issue 8, with one charter registered. */
const chartered = () => {
  const made = repo();
  run(made.root, 'head', '8');
  run(made.root, 'charter', '8', CHARTER);
  return made;
};

describe('charters.mjs', () => {
  it('numbers each charter within its issue', () => {
    // Given an issue with one charter already
    const { root } = chartered();

    // When another is registered
    const { output } = run(root, 'charter', '8', CHARTER);

    // Then it takes the next key
    expect(output.trim()).toBe('EX-8.2');
  });

  it('names the missing "with" when a charter says its attack some other way', () => {
    // Given a stamped issue
    const { root } = chartered();

    // When a charter gives its attack as "interrupted by", without the word "with"
    const { status, output } = run(
      root,
      'charter',
      '8',
      'explore the log form interrupted by an unknown link to discover a lost entry',
    );

    // Then it is refused, saying that "with" is what is missing
    expect(status).toBe(1);
    expect(output).toContain('no " with "');
  });

  it('refuses a charter that names no risk', () => {
    // Given a stamped issue
    const { root } = chartered();

    // When a charter without a risk is registered
    const { status, output } = run(root, 'charter', '8', 'explore the log form with a double tap');

    // Then it is refused, with the form a charter takes
    expect(status).toBe(1);
    expect(output).toContain('to discover');
  });

  it('fails the check when nothing was explored', () => {
    // Given a stamped issue with no charter
    const { root } = repo();
    run(root, 'head', '8');

    // When it is checked
    const { status, output } = run(root, 'check', '8');

    // Then it is incomplete
    expect(status).toBe(1);
    expect(output).toContain('no charter');
  });

  it('fails the check on a charter with no result, naming it', () => {
    // Given a charter nobody drove
    const { root } = chartered();

    // When the issue is checked
    const { status, output } = run(root, 'check', '8');

    // Then it is incomplete, and the charter is named
    expect(status).toBe(1);
    expect(output).toContain(`EX-8.1 missing: ${CHARTER}`);
  });

  it('passes the check once every charter has a result, a failing one included', () => {
    // Given a charter driven to a failure
    const { root, shot } = chartered();
    run(root, 'record', 'EX-8.1', 'fail', '--screenshot', shot, '--note', 'two rows, 60 ms apart');

    // When the issue is checked
    const { status, output } = run(root, 'check', '8');

    // Then the exploration is complete, and the failure and its note are shown
    expect(status).toBe(0);
    expect(output).toContain('EX-8.1 fail');
    expect(output).toContain('two rows, 60 ms apart');
  });

  it('shows the latest result of a charter driven twice', () => {
    // Given a charter blocked, then driven to a pass
    const { root, shot } = chartered();
    run(root, 'record', 'EX-8.1', 'blocked', '--note', 'Metro was down');
    run(root, 'record', 'EX-8.1', 'pass', '--screenshot', shot, '--note', 'one row');

    // When the issue is checked
    const { output } = run(root, 'check', '8');

    // Then only the pass stands
    expect(output).toContain('EX-8.1 pass');
    expect(output).not.toContain('blocked');
  });

  it.each([
    ['no note', ['pass', '--screenshot', 'SHOT'], 'note'],
    ['neither a snapshot nor a screenshot', ['pass', '--note', 'one row'], '--snapshot'],
    ['an empty snapshot', ['pass', '--snapshot', 'EMPTY', '--note', 'one row'], 'empty'],
    [
      'evidence that does not exist',
      ['fail', '--screenshot', '/nowhere.png', '--note', 'x'],
      'does not exist',
    ],
    ['an unknown status', ['skipped', '--note', 'x'], 'status'],
  ])('refuses a result with %s', (_, args, named) => {
    // Given a registered charter
    const { root, shot, empty } = chartered();
    const files: Record<string, string> = { SHOT: shot, EMPTY: empty };

    // When a result lacking what makes it evidence is recorded
    const { status, output } = run(
      root,
      'record',
      'EX-8.1',
      ...args.map((arg) => files[arg] ?? arg),
    );

    // Then it is refused, saying what is wrong
    expect(status).toBe(1);
    expect(output).toContain(named);
  });

  it('takes a snapshot as evidence, and shows where it is', () => {
    // Given a registered charter, and the accessibility tree it ended on
    const { root, snapshot } = chartered();

    // When a pass is recorded with the snapshot
    run(root, 'record', 'EX-8.1', 'pass', '--snapshot', snapshot, '--note', 'one row');

    // Then the result stands, and names its evidence
    const { status, output } = run(root, 'check', '8');
    expect(status).toBe(0);
    expect(output).toContain(snapshot);
  });

  it('takes a blocked result without evidence, since there may be no screen', () => {
    // Given a registered charter
    const { root } = chartered();

    // When it is recorded blocked
    const { status } = run(root, 'record', 'EX-8.1', 'blocked', '--note', 'Metro was down');

    // Then it is kept
    expect(status).toBe(0);
  });

  it('refuses a result for a charter nobody registered', () => {
    // Given an issue with one charter
    const { root, shot } = chartered();

    // When a result is recorded for a second
    const { status } = run(root, 'record', 'EX-8.2', 'pass', '--screenshot', shot, '--note', 'x');

    // Then it is refused
    expect(status).toBe(1);
  });

  it.each([
    ['a tracked file edited', 'a.ts'],
    ['an untracked file added', 'b.ts'],
  ])('refuses a result once the code has changed, by %s', (_, file) => {
    // Given a charter registered on the stamped code
    const { root, shot } = chartered();
    writeFileSync(path.join(root, file), 'export const a = 2;\n');

    // When a result is recorded on other code
    const { status, output } = run(
      root,
      'record',
      'EX-8.1',
      'pass',
      '--screenshot',
      shot,
      '--note',
      'x',
    );

    // Then it is refused, since it would be evidence for code that was not driven
    expect(status).toBe(1);
    expect(output).toContain('head');
  });

  it('drops the results of other code when stamped again', () => {
    // Given a driven charter, and the code then changed
    const { root, shot } = chartered();
    run(root, 'record', 'EX-8.1', 'pass', '--screenshot', shot, '--note', 'x');
    writeFileSync(path.join(root, 'a.ts'), 'export const a = 2;\n');

    // When the code is stamped again
    run(root, 'head', '8');

    // Then the charter and its result are gone
    expect(run(root, 'check', '8').output).toContain('no charter');
  });

  it('keeps the results when stamped again on the same code', () => {
    // Given a driven charter
    const { root, shot } = chartered();
    run(root, 'record', 'EX-8.1', 'pass', '--screenshot', shot, '--note', 'x');

    // When the same code is stamped again
    run(root, 'head', '8');

    // Then the result stands
    expect(run(root, 'check', '8').status).toBe(0);
  });

  /** A repo whose change is `lines` new lines in `file`, stamped, with four charters registered. */
  const fourCharters = (file: string, lines: number, ...head: string[]) => {
    const { root } = repo();
    const git = (...args: string[]) => spawnSync('git', args, { cwd: root, env: ISOLATED });
    git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), 'const a = 1;\n'.repeat(lines));
    run(root, 'head', '8', ...head);
    for (let n = 1; n <= 4; n += 1) run(root, 'charter', '8', CHARTER);
    return root;
  };

  it('refuses a fifth charter on a change of 100 lines', () => {
    // Given a small change with four charters
    const root = fourCharters('src/a.ts', 100);

    // When a fifth is registered
    const { status, output } = run(root, 'charter', '8', CHARTER);

    // Then it is refused, saying how big the change is
    expect(status).toBe(1);
    expect(output).toContain('100 lines');
  });

  it('takes a fifth charter on a change of more than 100 lines', () => {
    // Given a larger change with four charters
    const root = fourCharters('app/a.tsx', 101);

    // When a fifth is registered
    const { output } = run(root, 'charter', '8', CHARTER);

    // Then it takes the next key
    expect(output.trim()).toBe('EX-8.5');
  });

  it.each([
    ['tests', 'src/a.test.ts'],
    ['what is not the app', 'docs/a.md'],
  ])('does not count %s as part of the change', (_, file) => {
    // Given a change of 500 lines that a user cannot meet
    const root = fourCharters(file, 500);

    // When a fifth charter is registered
    const { status } = run(root, 'charter', '8', CHARTER);

    // Then it is refused
    expect(status).toBe(1);
  });

  it('measures an epic, on main, from the commit it is given', () => {
    // Given an epic's change, already on main
    const { root } = repo();
    const git = (...args: string[]) =>
      spawnSync('git', args, { cwd: root, env: ISOLATED, encoding: 'utf8' }).stdout.trim();
    const before = git('rev-parse', 'HEAD');
    mkdirSync(path.join(root, 'src'));
    writeFileSync(path.join(root, 'src/a.ts'), 'const a = 1;\n'.repeat(300));
    git('add', '-A');
    git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'epic');
    git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    run(root, 'head', '8', '--base', before);
    for (let n = 1; n <= 4; n += 1) run(root, 'charter', '8', CHARTER);

    // When a fifth charter is registered
    const { output } = run(root, 'charter', '8', CHARTER);

    // Then it takes the next key
    expect(output.trim()).toBe('EX-8.5');
  });

  it('leaves the checkout and its index as they were', () => {
    // Given a repo with an untracked file
    const { root } = repo();
    writeFileSync(path.join(root, 'b.ts'), 'export const b = 1;\n');

    // When the code is stamped
    run(root, 'head', '8');

    // Then git still sees only the untracked file
    const status = spawnSync('git', ['status', '--short'], {
      cwd: root,
      env: ISOLATED,
      encoding: 'utf8',
    });
    expect(status.stdout).toBe('?? b.ts\n');
  });
});

describe('charters.mjs gates', () => {
  const ALL = ['simplify', 'mutation-test', 'code-review', 'check-adrs', 'verify'];
  /**
   * A repo whose five gates were each recorded on the code as it stands, on a report of each run; its
   * one file holds `code` when given.
   */
  const gated = (code?: string) => {
    const made = repo();
    if (code !== undefined) writeFileSync(path.join(made.root, 'a.ts'), code);
    // The evidence is written after the code: older than the last edit, every gate is refused.
    writeFileSync(made.snapshot, `${EVIDENCE}${REVIEWERS}`);
    for (const gate of ALL) run(made.root, 'gate', '8', gate, '--evidence', made.snapshot);
    return made;
  };

  /** Evidence written a minute before now, so an edit made now is newer than it. */
  const aged = (file: string) => {
    const old = new Date(Date.now() - 60_000);
    utimesSync(file, old, old);
    return file;
  };

  /** A JUnit report of the flow's passing run, as agent-device writes one. */
  const passingJunit = (flow: string) => {
    const junit = path.join(mkdtempSync(path.join(tmpdir(), 'junit-')), 'flows.xml');
    writeFileSync(
      junit,
      `<testsuites><testsuite><testcase name="${path.basename(flow)}" file="${flow}"><system-out>status: passed</system-out></testcase></testsuite></testsuites>\n`,
    );
    return junit;
  };

  /** Simplify's report, written now, beside a criteria.md mapping New recipe to its flow. */
  const simplifyReport = () => {
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const report = path.join(gates, 'simplify.md');
    writeFileSync(report, `# /simplify\nNothing to clean.\n${REVIEWERS}`);
    writeFileSync(
      path.join(gates, 'criteria.md'),
      '- New recipe opens (happy path): e2e/new-recipe.yaml\n',
    );
    return report;
  };

  it('fails, naming each gate, when none was recorded', () => {
    // Given an issue no gate was recorded for
    const { root } = repo();

    // When its gates are checked
    const { status, output } = run(root, 'gates', '8');

    // Then it fails, and names every gate as missing
    expect(status).toBe(1);
    for (const gate of ALL) expect(output).toContain(`${gate} missing`);
  });

  it('passes when every gate was recorded on the code as it stands', () => {
    // Given an issue whose five gates were recorded on this code
    const { root } = gated();

    // When its gates are checked
    const { status, output } = run(root, 'gates', '8');

    // Then it passes
    expect(status).toBe(0);
    expect(output).toContain('5 gates, every one on this code');
  });

  it('refuses a gate whose report names a photo nobody in the session opened, naming it', () => {
    // Given this checkout's session, which opened one of the two photos its verify report names
    const { root, shot } = repo();
    const unopened = path.join(path.dirname(shot), 'unopened.png');
    writeFileSync(unopened, 'png');
    const session = path.join(TRANSCRIPTS, root.replace(/[^A-Za-z0-9]/g, '-'));
    mkdirSync(session, { recursive: true });
    const read = { type: 'tool_use', name: 'Read', input: { file_path: shot } };
    writeFileSync(
      path.join(session, 'session.jsonl'),
      `${JSON.stringify({ type: 'assistant', message: { content: [read] } })}\n`,
    );
    const report = path.join(mkdtempSync(path.join(tmpdir(), 'report-')), 'verify.md');
    writeFileSync(report, `AC1 looked at in ${shot} and ${unopened}\n`);

    // When verify is recorded on it
    const { status, output } = run(root, 'gate', '8', 'verify', '--evidence', report);

    // Then it is refused, naming the photo not opened and not the one opened
    expect(status).toBe(1);
    expect(output).toContain('unopened.png');
    expect(output).not.toContain('shot.png');
  });

  it('fails a gate recorded before the code changed, naming it', () => {
    // Given five gates recorded, then a fix made after them
    const { root } = gated();
    writeFileSync(path.join(root, 'a.ts'), 'export const a = 2;\n');
    utimesSync(
      path.join(root, 'a.ts'),
      new Date(Date.now() - 60_000),
      new Date(Date.now() - 60_000),
    );
    const report = path.join(mkdtempSync(path.join(tmpdir(), 'report-')), 'verify.txt');
    writeFileSync(report, 'PASS');
    run(root, 'gate', '8', 'verify', '--evidence', report);

    // When its gates are checked
    const { status, output } = run(root, 'gates', '8');

    // Then the four run before the fix are to run again, and verify is not
    expect(status).toBe(1);
    expect(output).toContain('code-review stale');
    expect(output).toContain('mutation-test stale');
    expect(output).toContain('verify ok');
  });

  it('keeps every gate on a change to the code’s comments alone, which changes nothing it does', () => {
    // Given five gates recorded, then a comment added to the code and a line of it rewrapped
    const { root } = gated();
    writeFileSync(path.join(root, 'a.ts'), '/** The first. */\nexport const a =\n  1;\n');

    // When its gates are checked
    const { status, output } = run(root, 'gates', '8');

    // Then every gate still stands
    expect(output).toContain('5 gates, every one on this code');
    expect(status).toBe(0);
  });

  it('keeps every gate when an array is wrapped over lines, as Prettier wraps one', () => {
    // Given an array on one line and five gates recorded over it, then the array wrapped one item a line
    const { root } = gated("export const a = ['one', 'two', 'three'];\n");
    const wrapped = "export const a = [\n  'one',\n  'two',\n  'three',\n];\n";
    writeFileSync(path.join(root, 'a.ts'), wrapped);

    // When its gates are checked
    const { status, output } = run(root, 'gates', '8');

    // Then every gate still stands: layout changes nothing the code does (the user's word, 27 November 2026)
    expect(output).toContain('5 gates, every one on this code');
    expect(status).toBe(0);
  });

  it('drops every gate when a space inside a line of JSX text is taken out, which the screen shows', () => {
    // Given a figure and its unit a space apart in JSX text, five gates recorded over it, then the space
    // taken out
    const { root, snapshot } = repo();
    writeFileSync(path.join(root, 'b.tsx'), 'export const B = () => <Text>{grams} g</Text>;\n');
    writeFileSync(snapshot, `${EVIDENCE}${REVIEWERS}`);
    for (const gate of ALL) run(root, 'gate', '8', gate, '--evidence', snapshot);
    writeFileSync(path.join(root, 'b.tsx'), 'export const B = () => <Text>{grams}g</Text>;\n');

    // When its gates are checked
    const { status, output } = run(root, 'gates', '8');

    // Then the screen says "100g" where it said "100 g", so every gate is to run again
    expect(output).toContain('simplify stale');
    expect(status).toBe(1);
  });

  it('drops every gate when a loop’s condition moves into its step, which the semicolons alone say', () => {
    // Given a loop with a condition and no step, five gates recorded over it, then the condition moved
    // into the step, so the loop never ends
    const { root } = gated('for (let i = 0; i < 3; ) i++;\n');
    writeFileSync(path.join(root, 'a.ts'), 'for (let i = 0; ; i < 3) i++;\n');

    // When its gates are checked
    const { status, output } = run(root, 'gates', '8');

    // Then every gate is to run again
    expect(output).toContain('simplify stale');
    expect(status).toBe(1);
  });

  it('drops every gate when parentheses that end an optional chain are taken out', () => {
    // Given a chain whose parentheses make `.c` throw on a null `a`, five gates recorded over it, then
    // the parentheses taken out, so it gives undefined instead
    const { root } = gated('export const d = (a?.b).c;\n');
    writeFileSync(path.join(root, 'a.ts'), 'export const d = a?.b.c;\n');

    // When its gates are checked
    const { status, output } = run(root, 'gates', '8');

    // Then every gate is to run again
    expect(output).toContain('simplify stale');
    expect(status).toBe(1);
  });

  it('keeps every gate on a change to a flow’s comments alone, and drops them on a change to a step', () => {
    // Given a flow, five gates recorded over it, then its comment reworded and its layout changed
    const { root, snapshot } = repo();
    mkdirSync(path.join(root, 'e2e'));
    const flow = path.join(root, 'e2e/new-recipe.yaml');
    writeFileSync(flow, 'appId: x\n---\n# Opens it.\n- launchApp\n');
    // The evidence is written after the flow: older than the last edit, every gate is refused.
    writeFileSync(snapshot, `${EVIDENCE}${REVIEWERS}`);
    const junit = passingJunit(flow);
    run(root, 'flows', '8', '--junit', junit);
    for (const gate of ALL) run(root, 'gate', '8', gate, '--evidence', snapshot);
    writeFileSync(flow, 'appId: x\n---\n# Opens the app first (#393).\n-   launchApp   # cold\n');
    const reworded = run(root, 'gates', '8');

    // When a step is then added
    writeFileSync(flow, 'appId: x\n---\n- launchApp\n- assertVisible: Foods\n');
    const stepped = run(root, 'gates', '8');

    // Then the reworded comment keeps every gate (the user's word, 9 December 2026), and a step does not
    expect(reworded.output).toContain('5 gates, every one on this code');
    expect(stepped.status).toBe(1);
  });

  it('keeps mutation-test on a fix to the prose alone, which Stryker does not read', () => {
    // Given five gates recorded, then a skill and a document edited after them
    const { root } = gated();
    mkdirSync(path.join(root, '.claude/skills/x'), { recursive: true });
    writeFileSync(path.join(root, '.claude/skills/x/SKILL.md'), '# x\n');
    writeFileSync(path.join(root, 'DESIGN.md'), '# Trim\n');

    // When its gates are checked
    const { status, output } = run(root, 'gates', '8');

    // Then mutation-test still stands, and the gates that read prose are to run again
    expect(status).toBe(1);
    expect(output).toContain('mutation-test ok');
    expect(output).toContain('code-review stale');
  });

  /** Gates recorded under an older list of what Stryker reads: mutation-test's hash, and the one each gate saw, are of that list. */
  const underAnOlderList = (root: string) => {
    const file = path.join(root, '.git/break-it/8/gates.json');
    const gates = JSON.parse(readFileSync(file, 'utf8'));
    gates['mutation-test'] = 'older';
    gates.mutable = Object.fromEntries(ALL.map((gate) => [gate, 'older']));
    writeFileSync(file, JSON.stringify(gates));
  };

  it('carries gates recorded under an older list of what Stryker reads onto the commit they were recorded on', () => {
    // Given five gates recorded on the commit under an older list, then a tooling test edited after them
    const { root } = gated();
    underAnOlderList(root);
    mkdirSync(path.join(root, 'tests'), { recursive: true });
    writeFileSync(path.join(root, 'tests/ratchet.test.ts'), 'const KNOWN_GAPS = [];\n');

    // When they are carried onto that commit
    run(root, 'restamp', '8', '--on', 'HEAD');

    // Then mutation-test stands, as it would have had the list been today's (the user's word, 12 December 2026)
    const { output } = run(root, 'gates', '8');
    expect(output).toContain('mutation-test ok');
    expect(output).toContain('code-review stale');
  });

  it('refuses to carry gates recorded on other code than the commit named', () => {
    // Given five gates recorded under an older list on code that was never committed
    const { root } = gated('export const a = 2;\n');
    underAnOlderList(root);

    // When they are carried onto the commit before it
    const { status } = run(root, 'restamp', '8', '--on', 'HEAD');

    // Then they are not, as nothing shows the gates ran on it, and mutation-test is still owed
    expect(status).toBe(1);
    expect(run(root, 'gates', '8').output).toContain('mutation-test stale');
  });

  it('refuses to carry a mutation-test recorded on other code than the gates after it', () => {
    // Given five gates recorded under an older list, mutation-test on code the four others did not see
    const { root } = gated();
    underAnOlderList(root);
    const file = path.join(root, '.git/break-it/8/gates.json');
    const gates = JSON.parse(readFileSync(file, 'utf8'));
    writeFileSync(file, JSON.stringify({ ...gates, 'mutation-test': 'older still' }));

    // When they are carried onto the commit
    const { status } = run(root, 'restamp', '8', '--on', 'HEAD');

    // Then they are not, as Stryker did not run on the code the gates after it were recorded on
    expect(status).toBe(1);
    expect(run(root, 'gates', '8').output).toContain('mutation-test stale');
  });

  it('records a gate re-read by hand over a tooling test, once carried onto its commit', () => {
    // Given five gates recorded on the commit under an older list and carried onto it, then a tooling test edited
    const { root, snapshot } = gated();
    underAnOlderList(root);
    run(root, 'restamp', '8', '--on', 'HEAD');
    mkdirSync(path.join(root, 'tests'), { recursive: true });
    writeFileSync(path.join(root, 'tests/ratchet.test.ts'), 'const KNOWN_GAPS = [];\n');
    aged(path.join(root, 'tests/ratchet.test.ts'));
    writeFileSync(snapshot, `${EVIDENCE}\n## Re-read by hand\nNothing new.\n`);

    // When check-adrs is recorded on the re-read
    const { status } = run(root, 'gate', '8', 'check-adrs', '--evidence', snapshot);

    // Then it is recorded, as a re-read over a tooling test is today
    expect(status).toBe(0);
  });

  /**
   * origin/main with `b.ts` added on it, and that file in the working copy as main has it: the gates'
   * code with a merge of main alone since.
   */
  const mainMerged = (root: string) => {
    const git = (...args: string[]) => spawnSync('git', args, { cwd: root, env: ISOLATED });
    writeFileSync(path.join(root, 'b.ts'), 'export const b = 2;\n');
    git('add', 'b.ts');
    git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'main');
    git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    git('reset', '-q', '--soft', 'HEAD~1');
    aged(path.join(root, 'b.ts'));
  };

  it('records a gate re-read by hand over a merge of origin/main alone', () => {
    // Given five gates recorded, then a file merged in from origin/main as main has it
    const { root, snapshot } = gated();
    mainMerged(root);
    writeFileSync(
      snapshot,
      `${EVIDENCE}\n## Re-read by hand\nMain merged in, nothing of this change's.\n`,
    );

    // When mutation-test is recorded on the re-read
    const { status } = run(root, 'gate', '8', 'mutation-test', '--evidence', snapshot);

    // Then it is recorded (the user's word, 12 December 2026: re-read over a main merge)
    expect(status).toBe(0);
  });

  it('refuses a re-read over a merge of origin/main that the change then edited', () => {
    // Given five gates recorded, then a file merged in from origin/main and edited after
    const { root, snapshot } = gated();
    mainMerged(root);
    writeFileSync(path.join(root, 'b.ts'), 'export const b = 3;\n');
    aged(path.join(root, 'b.ts'));
    writeFileSync(snapshot, `${EVIDENCE}\n## Re-read by hand\nMain merged in.\n`);

    // When mutation-test is recorded on the re-read
    const { status } = run(root, 'gate', '8', 'mutation-test', '--evidence', snapshot);

    // Then it is refused, as the change's own code moved under the gate
    expect(status).toBe(1);
  });

  it('records a re-read over a main merge on gates carried onto the commit they were recorded on', () => {
    // Given five gates recorded before trees were kept, carried onto their commit, then main merged in
    const { root, snapshot } = gated();
    const file = path.join(root, '.git/break-it/8/gates.json');
    const gates = JSON.parse(readFileSync(file, 'utf8'));
    delete gates.tree;
    writeFileSync(file, JSON.stringify(gates));
    run(root, 'restamp', '8', '--on', 'HEAD');
    mainMerged(root);
    writeFileSync(snapshot, `${EVIDENCE}\n## Re-read by hand\nMain merged in.\n`);

    // When mutation-test is recorded on the re-read
    const { status } = run(root, 'gate', '8', 'mutation-test', '--evidence', snapshot);

    // Then it is recorded, as on gates recorded today
    expect(status).toBe(0);
  });

  it('records a re-read over a main merge that git combined into a file the change also edits', () => {
    // Given a.ts's foot edited and committed, five gates recorded on it, then origin/main's edit of its head merged in by git
    const { root, snapshot } = repo();
    const git = (...args: string[]) => spawnSync('git', args, { cwd: root, env: ISOLATED });
    const author = ['-c', 'user.name=t', '-c', 'user.email=t@t'];
    // a.ts's head and foot, two lines apart, so git merges an edit of each without a conflict
    const write = (head: number, foot: number) =>
      writeFileSync(
        path.join(root, 'a.ts'),
        `export const a = ${head};\nexport const b = 1;\nexport const c = 1;\nexport const d = ${foot};\n`,
      );
    write(1, 1);
    git(...author, 'commit', '-qam', 'base');
    git('branch', 'main-side');
    write(1, 2);
    git(...author, 'commit', '-qam', 'change');
    writeFileSync(snapshot, `${EVIDENCE}${REVIEWERS}`);
    for (const gate of ALL) run(root, 'gate', '8', gate, '--evidence', snapshot);
    git('checkout', '-q', 'main-side');
    write(2, 1);
    git(...author, 'commit', '-qam', 'main');
    git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    git('checkout', '-q', '-');
    git(...author, 'merge', '-q', '--no-edit', 'origin/main');
    aged(path.join(root, 'a.ts'));
    writeFileSync(snapshot, `${EVIDENCE}\n## Re-read by hand\nMain merged in.\n`);

    // When mutation-test is recorded on the re-read
    const { status } = run(root, 'gate', '8', 'mutation-test', '--evidence', snapshot);

    // Then it is recorded: the change's own lines are as the gates saw them (the user's word, 12 December 2026, epic #11's question 22)
    expect(status).toBe(0);
  });

  it('refuses a re-read over a main merge that changed the change’s own lines in a file both edit', () => {
    // Given a.ts's foot edited and committed, five gates recorded on it, then origin/main's edit of its head merged in, and the foot edited again
    const { root, snapshot } = repo();
    const git = (...args: string[]) => spawnSync('git', args, { cwd: root, env: ISOLATED });
    const author = ['-c', 'user.name=t', '-c', 'user.email=t@t'];
    const write = (head: number, foot: number) =>
      writeFileSync(
        path.join(root, 'a.ts'),
        `export const a = ${head};\nexport const b = 1;\nexport const c = 1;\nexport const d = ${foot};\n`,
      );
    write(1, 1);
    git(...author, 'commit', '-qam', 'base');
    git('branch', 'main-side');
    write(1, 2);
    git(...author, 'commit', '-qam', 'change');
    writeFileSync(snapshot, `${EVIDENCE}${REVIEWERS}`);
    for (const gate of ALL) run(root, 'gate', '8', gate, '--evidence', snapshot);
    git('checkout', '-q', 'main-side');
    write(2, 1);
    git(...author, 'commit', '-qam', 'main');
    git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    git('checkout', '-q', '-');
    git(...author, 'merge', '-q', '--no-edit', 'origin/main');
    write(2, 3);
    aged(path.join(root, 'a.ts'));
    writeFileSync(snapshot, `${EVIDENCE}\n## Re-read by hand\nMain merged in.\n`);

    // When mutation-test is recorded on the re-read
    const { status } = run(root, 'gate', '8', 'mutation-test', '--evidence', snapshot);

    // Then it is refused: the change's own line is 3 where the gates saw 2
    expect(status).toBe(1);
  });

  it('keeps mutation-test on a change to a tooling test alone, which touches no app code', () => {
    // Given five gates recorded, then a tooling test under tests/ edited after them
    const { root } = gated();
    mkdirSync(path.join(root, 'tests'), { recursive: true });
    writeFileSync(path.join(root, 'tests/ratchet.test.ts'), 'const KNOWN_GAPS = [];\n');

    // When its gates are checked
    const { status, output } = run(root, 'gates', '8');

    // Then mutation-test still stands (the user's word, 11 December 2026), and the others are owed again
    expect(status).toBe(1);
    expect(output).toContain('mutation-test ok');
    expect(output).toContain('code-review stale');
  });

  it('runs mutation-test again over a helper under tests/, which screen tests import', () => {
    // Given five gates recorded, then a helper under tests/ edited after them
    const { root } = gated();
    mkdirSync(path.join(root, 'tests'), { recursive: true });
    writeFileSync(path.join(root, 'tests/swipe.ts'), 'export const swipe = 1;\n');

    // When its gates are checked
    const { output } = run(root, 'gates', '8');

    // Then mutation-test is owed again, as for any code the app's tests run
    expect(output).toContain('mutation-test stale');
  });

  it('refuses a gate it does not know', () => {
    // Given a repo
    const { root } = repo();

    // When a gate of another name is recorded
    const { status, output } = run(root, 'gate', '8', 'review');

    // Then it is refused, with the names it takes
    expect(status).toBe(1);
    expect(output).toContain('check-adrs');
  });

  it('refuses simplify without criteria.md beside its report, and with a line in it backed by nothing', () => {
    // Given simplify's report in a gates folder, first with no criteria.md, then with one whose line names no test
    const { root } = repo();
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const report = path.join(gates, 'simplify.md');
    writeFileSync(report, `# /simplify\nNothing to clean.\n${REVIEWERS}`);

    // When simplify is recorded on it, each time
    const without = run(root, 'gate', '8', 'simplify', '--evidence', report);
    writeFileSync(
      path.join(gates, 'criteria.md'),
      '- The torch is filled in accent when on: looked at\n',
    );
    const unbacked = run(root, 'gate', '8', 'simplify', '--evidence', report);

    // Then both are refused, naming criteria.md and the line backed by nothing
    expect([without.status, unbacked.status]).toEqual([1, 1]);
    expect(without.output).toContain('criteria.md');
    expect(unbacked.output).toContain('The torch is filled in accent when on');
  });

  it('checks criteria.md on its own, before simplify has a report, as simplify’s stamp would', () => {
    // Given a gates folder holding criteria.md alone, first with a line backed by nothing, then mapped
    const { root } = repo();
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const criteria = path.join(gates, 'criteria.md');
    writeFileSync(criteria, '- The torch is filled in accent when on: looked at\n');

    // When it is checked, each time
    const unbacked = run(root, 'criteria', '8', '--evidence', criteria);
    writeFileSync(criteria, '- New recipe opens (happy path): e2e/new-recipe.yaml\n');
    const mapped = run(root, 'criteria', '8', '--evidence', criteria);

    // Then the first is refused, naming its line, and the second passes
    expect([unbacked.status, mapped.status]).toEqual([1, 0]);
    expect(unbacked.output).toContain('The torch is filled in accent when on');
  });

  it('refuses criteria.md citing a photo nobody in the session opened, naming it', () => {
    // Given a checkout with no session, and criteria.md backing a line by a photo
    const { root } = repo();
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const criteria = path.join(gates, 'criteria.md');
    writeFileSync(criteria, '- The button sits under the field: shots/add-food-default-2.png\n');

    // When it is checked
    const { status, output } = run(root, 'criteria', '8', '--evidence', criteria);

    // Then it is refused, naming the photo
    expect(status).toBe(1);
    expect(output).toContain('shots/add-food-default-2.png');
  });

  it('refuses criteria.md on a change to CONTEXT.md with no decision check beside it, naming the file it wants', () => {
    // Given a change that writes a CONTEXT.md sentence, as #544 and #545 did, and no decision check
    const { root } = repo();
    writeFileSync(
      path.join(root, 'CONTEXT.md'),
      '**Weigh-in**: today’s first runs today’s review again.\n',
    );
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const criteria = path.join(gates, 'criteria.md');
    writeFileSync(criteria, '- New recipe opens (happy path): e2e/new-recipe.yaml\n');

    // When it is checked
    const { status, output } = run(root, 'criteria', '8', '--evidence', criteria);

    // Then it is refused, naming the decision check it wants beside criteria.md
    expect(status).toBe(1);
    expect(output).toContain('decision-check.md');
  });

  it('refuses a decision check that names no adr-checker, and records one that does', () => {
    // Given a change to CONTEXT.md, and a decision check naming a simplify-reviewer, then an adr-checker
    const { root } = repo();
    writeFileSync(
      path.join(root, 'CONTEXT.md'),
      '**Weigh-in**: today’s first runs today’s review again.\n',
    );
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const criteria = path.join(gates, 'criteria.md');
    writeFileSync(criteria, '- New recipe opens (happy path): e2e/new-recipe.yaml\n');
    const subagents = path.join(TRANSCRIPTS, 'project', 'session', 'subagents');
    const reviewer = REVIEWERS.replace('Reviewers:', '').trim().split(' ')[0];
    writeFileSync(path.join(gates, 'decision-check.md'), `Checker: ${reviewer}\n0 FAIL\n`);

    // When it is checked, then again naming an adr-checker's run
    const unchecked = run(root, 'criteria', '8', '--evidence', criteria);
    writeFileSync(
      path.join(subagents, 'agent-adrchecker0000000001.meta.json'),
      JSON.stringify({ agentType: 'adr-checker' }),
    );
    writeFileSync(path.join(gates, 'decision-check.md'), 'Checker: adrchecker0000000001\n0 FAIL\n');
    const checked = run(root, 'criteria', '8', '--evidence', criteria);

    // Then the first is refused, naming the agent it wants, and the second passes
    expect(unchecked.status).toBe(1);
    expect(unchecked.output).toContain('adr-checker');
    expect(checked.status).toBe(0);
  });

  it('refuses criteria.md on a feature that also changes the sign-off tooling, naming the tool', () => {
    // Given a change to a screen and to a hook, as on #561, where a charters.mjs fix rode the feature
    const { root } = repo();
    mkdirSync(path.join(root, 'app'));
    writeFileSync(path.join(root, 'app', 'about.tsx'), 'export default 1;\n');
    mkdirSync(path.join(root, '.claude', 'hooks'), { recursive: true });
    writeFileSync(path.join(root, '.claude', 'hooks', 'guard.sh'), 'exit 0\n');
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const criteria = path.join(gates, 'criteria.md');
    writeFileSync(criteria, '');

    // When it is checked
    const { status, output } = run(root, 'criteria', '8', '--evidence', criteria);

    // Then it is refused, naming the hook and its own branch
    expect(status).toBe(1);
    expect(output).toContain('.claude/hooks/guard.sh');
    expect(output).toContain('branch of its own');
  });

  it('refuses a gate’s stamp on a feature that also changes the sign-off tooling, naming the tool', () => {
    // Given a change to a screen and to charters.mjs itself
    const { root } = repo();
    mkdirSync(path.join(root, 'app'));
    writeFileSync(path.join(root, 'app', 'about.tsx'), 'export default 1;\n');
    const scripts = path.join(root, '.claude', 'skills', 'break-it', 'scripts');
    mkdirSync(scripts, { recursive: true });
    writeFileSync(path.join(scripts, 'charters.mjs'), '// a fix\n');
    const report = path.join(mkdtempSync(path.join(tmpdir(), 'gates-')), 'check-adrs.md');
    writeFileSync(report, '# check-adrs\n');

    // When a gate is stamped
    const { status, output } = run(root, 'gate', '8', 'check-adrs', '--evidence', report);

    // Then it is refused, naming the script and its own branch
    expect(status).toBe(1);
    expect(output).toContain('.claude/skills/break-it/scripts/charters.mjs');
    expect(output).toContain('branch of its own');
  });

  it('checks criteria.md on a branch that changes the sign-off tooling alone', () => {
    // Given a change to a hook and to nothing under app/ or src/, as a tooling fix's own branch is
    const { root } = repo();
    mkdirSync(path.join(root, '.claude', 'hooks'), { recursive: true });
    writeFileSync(path.join(root, '.claude', 'hooks', 'guard.sh'), 'exit 0\n');
    const criteria = path.join(mkdtempSync(path.join(tmpdir(), 'gates-')), 'criteria.md');
    writeFileSync(criteria, '');

    // When it is checked
    const { status, output } = run(root, 'criteria', '8', '--evidence', criteria);

    // Then it passes
    expect(status).toBe(0);
    expect(output).toContain('every line backed');
  });

  it('refuses criteria.md while a test’s name or Given still holds a phrase it retires, and passes once none does', () => {
    // Given criteria.md retiring a phrase, and a test whose name and Given still hold it
    const { root } = repo();
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const criteria = path.join(gates, 'criteria.md');
    writeFileSync(criteria, '- Retires: for a user who counts calories\n');
    const test = path.join(root, 'a.test.ts');
    const call = 'it';
    writeFileSync(
      test,
      `${call}('shows the card, for a user who counts calories', () => {\n  // Given Setup, for a user who counts calories\n});\n`,
    );

    // When it is checked, then checked again with the phrase gone
    const held = run(root, 'criteria', '8', '--evidence', criteria);
    writeFileSync(test, `${call}('shows the card', () => {\n  // Given Setup\n});\n`);
    const gone = run(root, 'criteria', '8', '--evidence', criteria);

    // Then the first is refused, naming the test file, and the second passes
    expect([held.status, gone.status]).toEqual([1, 0]);
    expect(held.output).toContain('a.test.ts');
  });

  it('refuses simplify whose reviewers started before criteria.md was checked on its own', () => {
    // Given a backed criteria.md never checked by `criteria`, and four reviewers whose transcripts
    // carry the time each started, as Claude Code writes them
    const { root } = repo();
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const report = path.join(gates, 'simplify.md');
    writeFileSync(path.join(gates, 'criteria.md'), '- a stays 1: a.test.ts\n');
    const started = new Date().toISOString();
    writeFileSync(
      report,
      `# /simplify\nNothing to clean.\n${reviewersStartedAt(['reuse', 'simplification', 'efficiency', 'altitude'], started)}`,
    );

    // When simplify is recorded on it
    const { status, output } = run(root, 'gate', '8', 'simplify', '--evidence', report);

    // Then it is refused, naming the check that comes before the reviewers
    expect(status).toBe(1);
    expect(output).toContain('charters.mjs criteria');
  });

  it('records simplify whose reviewers started after criteria.md passed on its own', () => {
    // Given criteria.md checked by `criteria` and passing, then four reviewers started a minute later
    const { root } = repo();
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const report = path.join(gates, 'simplify.md');
    const criteria = path.join(gates, 'criteria.md');
    writeFileSync(criteria, '- a stays 1: a.test.ts\n');
    run(root, 'criteria', '8', '--evidence', criteria);
    const started = new Date(Date.now() + 60_000).toISOString();
    writeFileSync(
      report,
      `# /simplify\nNothing to clean.\n${reviewersStartedAt(['reuse', 'simplification', 'efficiency', 'altitude'], started)}`,
    );

    // When simplify is recorded on it
    const { status, output } = run(root, 'gate', '8', 'simplify', '--evidence', report);

    // Then it is recorded
    expect(output).not.toContain('charters.mjs criteria');
    expect(status).toBe(0);
  });

  it('refuses a criteria.md line backed by nothing though it is not bulleted (#389)', () => {
    // Given criteria.md whose unbacked line is written as plain text, under a heading
    const { root } = repo();
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const report = path.join(gates, 'simplify.md');
    writeFileSync(report, `# /simplify\nNothing to clean.\n${REVIEWERS}`);
    writeFileSync(
      path.join(gates, 'criteria.md'),
      '# #8 criteria\n\nThe torch is filled in accent when on: looked at\n',
    );

    // When simplify is recorded on it
    const { status, output } = run(root, 'gate', '8', 'simplify', '--evidence', report);

    // Then it is refused, naming the line, and not the heading
    expect(status).toBe(1);
    expect(output).toContain('The torch is filled in accent when on');
    expect(output).not.toContain('# #8 criteria');
  });

  it('takes a criteria.md line that says it is not built and names its filed issue as backed (the user, 8 December 2026)', () => {
    // Given criteria.md whose one line is a criterion left to a filed issue
    const { root } = repo();
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const report = path.join(gates, 'simplify.md');
    writeFileSync(report, `# /simplify\nNothing to clean.\n${REVIEWERS}`);
    writeFileSync(
      path.join(gates, 'criteria.md'),
      '- Weigh it opens step 2: not built, filed #392\n',
    );

    // When simplify is recorded on it
    const { status } = run(root, 'gate', '8', 'simplify', '--evidence', report);

    // Then it is recorded
    expect(status).toBe(0);
  });

  it('refuses simplify whose round had one reviewer for all four angles, not four, one an angle', () => {
    // Given simplify's report naming one reviewer sent every angle (the user's word, 10 December 2026)
    const { root } = repo();
    const report = simplifyReport();
    writeFileSync(
      report,
      `# /simplify\nNothing to clean.\n${reviewersFor(['reuse, simplification, efficiency and altitude'])}`,
    );

    // When simplify is recorded on it
    const { status, output } = run(root, 'gate', '8', 'simplify', '--evidence', report);

    // Then it is refused, naming the angles no reviewer of their own took
    expect(output).toContain('altitude');
    expect(status).toBe(1);
  });

  it('refuses simplify while a file the change touched is not as Prettier writes it', () => {
    // Given a checkout that keeps a Prettier config, a change whose one file Prettier would rewrite, and
    // simplify's report with its criteria mapped
    const { root } = repo();
    writeFileSync(path.join(root, '.prettierrc'), '{}\n');
    writeFileSync(path.join(root, 'a.ts'), 'export const a  =  2\n');
    const report = simplifyReport();

    // When simplify is recorded on it
    const { status, output } = run(root, 'gate', '8', 'simplify', '--evidence', report);

    // Then it is refused, naming the file: formatted after the gates, it would void every stamp
    expect(output).toContain('a.ts');
    expect(status).toBe(1);
  });

  it('refuses simplify while a flow the change adds has no passing run over its content (#390)', () => {
    // Given a change that adds a flow, never run, and simplify's report with its criteria mapped
    const { root } = repo();
    mkdirSync(path.join(root, 'e2e'));
    writeFileSync(path.join(root, 'e2e/new-recipe.yaml'), '- launchApp\n');
    const report = simplifyReport();

    // When simplify is recorded on it
    const { status, output } = run(root, 'gate', '8', 'simplify', '--evidence', report);

    // Then it is refused, naming the flow to run
    expect(status).toBe(1);
    expect(output).toContain('e2e/new-recipe.yaml');
  });

  it('records simplify once a passing run of the added flow is recorded, and refuses it again once the flow is edited', () => {
    // Given a change that adds a flow, a JUnit report of its passing run, and simplify's report
    const { root } = repo();
    mkdirSync(path.join(root, 'e2e'));
    const flow = path.join(root, 'e2e/new-recipe.yaml');
    writeFileSync(flow, '- launchApp\n');
    const junit = passingJunit(flow);
    const report = simplifyReport();

    // When the run is recorded and simplify stamped, then the flow is edited and simplify stamped again
    run(root, 'flows', '8', '--junit', junit);
    const ran = run(root, 'gate', '8', 'simplify', '--evidence', report);
    writeFileSync(flow, '- launchApp\n- assertVisible: Foods\n');
    writeFileSync(report, `# /simplify\nNothing to clean.\n${REVIEWERS}`);
    const edited = run(root, 'gate', '8', 'simplify', '--evidence', report);

    // Then the first is recorded, and the edited flow is owed a run again
    expect(ran.status).toBe(0);
    expect(edited.status).toBe(1);
    expect(edited.output).toContain('e2e/new-recipe.yaml');
  });

  it('records simplify once a passing flow runs an added step, which has no run of its own', () => {
    // Given a change that adds a flow and the two steps it runs, by a bare name and by file with env,
    // a JUnit report of the flow's passing run, and simplify's report
    const { root } = repo();
    mkdirSync(path.join(root, 'e2e/steps'), { recursive: true });
    const flow = path.join(root, 'e2e/new-recipe.yaml');
    writeFileSync(
      flow,
      "appId: x\n---\n- runFlow: steps/start.yaml\n- runFlow:\n    file: steps/new-tag.yaml\n    env:\n      TAG: 'Lunch'\n",
    );
    writeFileSync(path.join(root, 'e2e/steps/start.yaml'), '- launchApp\n');
    writeFileSync(path.join(root, 'e2e/steps/new-tag.yaml'), '- tapOn: Add\n');
    const junit = passingJunit(flow);
    const report = simplifyReport();

    // When the run is recorded and simplify stamped
    run(root, 'flows', '8', '--junit', junit);
    const { status, output } = run(root, 'gate', '8', 'simplify', '--evidence', report);

    // Then simplify is recorded: each step ran, as it stands, inside the flow that passed
    expect(output).not.toContain('e2e/steps/');
    expect(status).toBe(0);
  });

  it('records simplify after a step’s comment alone is reworded since its run', () => {
    // Given a flow and the step it runs, a passing run of the flow recorded, then the step's comment
    // reworded and its layout changed
    const { root } = repo();
    mkdirSync(path.join(root, 'e2e/steps'), { recursive: true });
    const flow = path.join(root, 'e2e/new-recipe.yaml');
    writeFileSync(flow, '- runFlow: steps/start.yaml\n');
    const step = path.join(root, 'e2e/steps/start.yaml');
    writeFileSync(step, '# Opens it.\n- launchApp\n');
    run(root, 'flows', '8', '--junit', passingJunit(flow));
    writeFileSync(step, '# Opens the app first.\n-   launchApp   # cold\n');
    const report = simplifyReport();

    // When simplify is stamped
    const { status, output } = run(root, 'gate', '8', 'simplify', '--evidence', report);

    // Then it is recorded: a comment changes nothing the step does, as with a flow (the user's word,
    // 9 December 2026)
    expect(output).not.toContain('e2e/steps/');
    expect(status).toBe(0);
  });

  it('records simplify once a passing flow runs a step named after its env, or in a flow-style map', () => {
    // Given a flow running one step by a map whose `env:` comes before `file:`, and one by a
    // flow-style map, and a JUnit report of the flow's passing run
    const { root } = repo();
    mkdirSync(path.join(root, 'e2e/steps'), { recursive: true });
    const flow = path.join(root, 'e2e/new-recipe.yaml');
    writeFileSync(
      flow,
      '- runFlow:\n    env:\n      TAG: Lunch\n    file: steps/start.yaml\n- runFlow: { file: steps/new-tag.yaml }\n',
    );
    writeFileSync(path.join(root, 'e2e/steps/start.yaml'), '- launchApp\n');
    writeFileSync(path.join(root, 'e2e/steps/new-tag.yaml'), '- tapOn: Add\n');
    run(root, 'flows', '8', '--junit', passingJunit(flow));
    const report = simplifyReport();

    // When simplify is stamped
    const { status, output } = run(root, 'gate', '8', 'simplify', '--evidence', report);

    // Then it is recorded: both steps ran inside the flow that passed
    expect(output).not.toContain('e2e/steps/');
    expect(status).toBe(0);
  });

  it('keeps a step behind a when owed a run, since the flow may have passed without it', () => {
    // Given a flow running a step only on iOS, and a JUnit report of the flow's passing run on Android
    const { root } = repo();
    mkdirSync(path.join(root, 'e2e/steps'), { recursive: true });
    const flow = path.join(root, 'e2e/new-recipe.yaml');
    writeFileSync(
      flow,
      '- launchApp\n- runFlow:\n    when:\n      platform: iOS\n    file: steps/ios-only.yaml\n',
    );
    writeFileSync(path.join(root, 'e2e/steps/ios-only.yaml'), '- tapOn: Allow\n');
    run(root, 'flows', '8', '--junit', passingJunit(flow));
    const report = simplifyReport();

    // When simplify is stamped
    const { status, output } = run(root, 'gate', '8', 'simplify', '--evidence', report);

    // Then it is refused, naming the step: nothing shows it ran
    expect(status).toBe(1);
    expect(output).toContain('e2e/steps/ios-only.yaml');
  });

  it('records no flow a JUnit report says failed', () => {
    // Given a change that adds a flow, and a JUnit report of its failing run
    const { root } = repo();
    mkdirSync(path.join(root, 'e2e'));
    const flow = path.join(root, 'e2e/new-recipe.yaml');
    writeFileSync(flow, '- launchApp\n');
    const junit = path.join(mkdtempSync(path.join(tmpdir(), 'junit-')), 'flows.xml');
    writeFileSync(
      junit,
      `<testsuites><testsuite><testcase name="new-recipe.yaml" file="${flow}"><failure message="step 2"/></testcase></testsuite></testsuites>\n`,
    );
    const report = simplifyReport();

    // When the run is recorded and simplify stamped
    run(root, 'flows', '8', '--junit', junit);
    const { status } = run(root, 'gate', '8', 'simplify', '--evidence', report);

    // Then simplify is refused: a failing run is no run
    expect(status).toBe(1);
  });

  it('refuses simplify while a committed flow that taps the tab of a screen the change edits has no passing run, and records it once one has', () => {
    // Given a committed Progress screen and two committed flows, one tapping Progress's tab and one
    // opening Foods by its link (on #492 your-weight.yaml asserted the readout the change extended, was
    // first run in verify's suite, and failed), then the screen edited
    const { root } = repo();
    const git = (...args: string[]) => spawnSync('git', args, { cwd: root, env: ISOLATED });
    mkdirSync(path.join(root, 'app/(tabs)/(progress)'), { recursive: true });
    mkdirSync(path.join(root, 'e2e'));
    const screen = path.join(root, 'app/(tabs)/(progress)/progress.tsx');
    writeFileSync(screen, 'export const shown = 1;\n');
    const weight = path.join(root, 'e2e/your-weight.yaml');
    writeFileSync(
      weight,
      "appId: x\n---\n- tapOn:\n    text: 'Progress'\n    rightOf: 'Today'\n- assertVisible: 'Days shown'\n",
    );
    writeFileSync(
      path.join(root, 'e2e/edit-food.yaml'),
      "appId: x\n---\n- openLink: 'macropilot://foods'\n",
    );
    git('add', '-A');
    git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'flows');
    writeFileSync(screen, 'export const shown = 2;\n');
    const report = simplifyReport();

    // When simplify is stamped, then again once the tab's flow has a passing run recorded
    const unrun = run(root, 'gate', '8', 'simplify', '--evidence', report);
    run(root, 'flows', '8', '--junit', passingJunit(weight));
    const ran = run(root, 'gate', '8', 'simplify', '--evidence', report);

    // Then the first is refused, naming the flow that taps Progress and not the one that opens Foods,
    // and the second is recorded
    expect(unrun.status).toBe(1);
    expect(unrun.output).toContain('e2e/your-weight.yaml');
    expect(unrun.output).not.toContain('e2e/edit-food.yaml');
    expect(ran.status).toBe(0);
  });

  it('refuses simplify while a committed flow that opens, by its link, a screen importing an edited component through another has no passing run', () => {
    // Given a committed Progress screen importing a card by its @/ path, the card importing the chart
    // by a relative one, and a committed flow opening Progress by its link, then the chart edited
    const { root } = repo();
    const git = (...args: string[]) => spawnSync('git', args, { cwd: root, env: ISOLATED });
    mkdirSync(path.join(root, 'app/(tabs)/(progress)'), { recursive: true });
    mkdirSync(path.join(root, 'src/components'), { recursive: true });
    mkdirSync(path.join(root, 'e2e'));
    writeFileSync(
      path.join(root, 'app/(tabs)/(progress)/progress.tsx'),
      "import { Card } from '@/components/TimelineCard';\nexport const shown = Card;\n",
    );
    writeFileSync(
      path.join(root, 'src/components/TimelineCard.tsx'),
      "import { Chart } from './WeightTimeline';\nexport const Card = Chart;\n",
    );
    const chart = path.join(root, 'src/components/WeightTimeline.tsx');
    writeFileSync(chart, 'export const Chart = 1;\n');
    writeFileSync(
      path.join(root, 'e2e/goal-progress.yaml'),
      "appId: x\n---\n- openLink: 'macropilot://progress'\n",
    );
    git('add', '-A');
    git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'screens');
    writeFileSync(chart, 'export const Chart = 2;\n');
    const report = simplifyReport();

    // When simplify is stamped
    const { status, output } = run(root, 'gate', '8', 'simplify', '--evidence', report);

    // Then it is refused, naming the flow that opens Progress
    expect(status).toBe(1);
    expect(output).toContain('e2e/goal-progress.yaml');
  });

  it('records simplify when every line of criteria.md names its test or measurement', () => {
    // Given simplify's report, and criteria.md mapping each line to a test or an evidence file
    const { root } = repo();
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const report = path.join(gates, 'simplify.md');
    writeFileSync(report, `# /simplify\nNothing to clean.\n${REVIEWERS}`);
    writeFileSync(
      path.join(gates, 'criteria.md'),
      '- The torch is filled in accent when on: look323/torch-on.png\n- A scan alone asks nothing on leaving: app/add-food.test.tsx\n',
    );

    // When simplify is recorded on it
    const { status } = run(root, 'gate', '8', 'simplify', '--evidence', report);

    // Then it is recorded
    expect(status).toBe(0);
  });

  it('refuses a criteria.md line backed by a flow alone, unless it says it is a happy path or Jest cannot drive it', () => {
    // Given criteria.md with a line backed by a flow alone, then the same line saying why a flow
    const { root } = repo();
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const report = path.join(gates, 'simplify.md');
    const criteria = path.join(gates, 'criteria.md');
    const stamp = (line: string) => {
      writeFileSync(report, `# /simplify\nNothing to clean.\n${REVIEWERS}`);
      writeFileSync(criteria, `${line}\n`);
      return run(root, 'gate', '8', 'simplify', '--evidence', report);
    };

    // When simplify is recorded on each
    const alone = stamp('- Saved, it asks nothing on leaving: e2e/discard.yaml');
    const happy = stamp('- New recipe opens (happy path): e2e/discard.yaml');
    const swipe = stamp('- A swipe deletes it (Jest cannot drive a gesture): e2e/discard.yaml');
    const both = stamp('- Saved, it asks nothing: app/a.test.tsx, e2e/discard.yaml');

    // Then the flow alone is refused (#392), and a line that says why, or names a Jest test too, is not
    expect(alone.status).toBe(1);
    expect(alone.output).toContain('a flow alone');
    expect(happy.status).toBe(0);
    expect(swipe.status).toBe(0);
    expect(both.status).toBe(0);
  });

  it('refuses a criteria.md line that cites a CONTEXT.md sentence without a test under src/domain, and records one that names it', () => {
    // Given criteria.md citing a CONTEXT.md rule, first backed by a screen test only, then by a domain test
    const { root } = repo();
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const report = path.join(gates, 'simplify.md');
    writeFileSync(report, `# /simplify\nNothing to clean.\n${REVIEWERS}`);
    writeFileSync(
      path.join(gates, 'criteria.md'),
      '- CONTEXT.md (Lookup): an outage on the barcode filled from keeps the fill: app/add-food.test.tsx\n',
    );

    // When simplify is recorded on it, then again after the line names a domain test
    const screenOnly = run(root, 'gate', '8', 'simplify', '--evidence', report);
    writeFileSync(
      path.join(gates, 'criteria.md'),
      '- CONTEXT.md (Lookup): an outage on the barcode filled from keeps the fill: src/domain/openFoodFacts.test.ts, app/add-food.test.tsx\n',
    );
    const withDomain = run(root, 'gate', '8', 'simplify', '--evidence', report);

    // Then the first is refused naming the line (a rule that decides which value stands owns its test in the domain), and the second is recorded
    expect(screenOnly.status).toBe(1);
    expect(screenOnly.output).toContain('CONTEXT.md (Lookup)');
    expect(withDomain.status).toBe(0);
  });

  it.each([
    [
      'aborts a call, with no Pending: line',
      'export const look = () => new AbortController();\n',
      '- A lookup is let go on leaving: app/add.test.tsx\n',
      1,
    ],
    [
      'awaits a port, with a Pending: line that says none is owed',
      'export const save = async (store) => { await store.add(1); };\n',
      '- A save keeps the food: app/add.test.tsx\n- Pending: none owed, the page closes before it lands: app/add.test.tsx\n',
      0,
    ],
  ])('judges simplify on a change that %s', (_, source, criteria, status) => {
    // Given a change to app/ that aborts or awaits a port's call, and criteria.md as given
    const { root } = repo();
    mkdirSync(path.join(root, 'app'), { recursive: true });
    writeFileSync(path.join(root, 'app/add.tsx'), source);
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const report = path.join(gates, 'simplify.md');
    writeFileSync(report, `# /simplify\nNothing to clean.\n${REVIEWERS}`);
    writeFileSync(path.join(gates, 'criteria.md'), criteria);

    // When simplify is recorded on it
    const recorded = run(root, 'gate', '8', 'simplify', '--evidence', report);

    // Then an abort with no Pending: line is refused, and a Pending: line that says why none is owed is recorded
    expect(recorded.status).toBe(status);
  });

  it('refuses simplify on a change that adds a column with no Migration: line naming its three tests, and records one that has it', () => {
    // Given a change to src/storage/ that adds a column (ADR 0008's amendment; on #392 its three tests were written only after check-adrs found them missing), and criteria.md without a Migration: line
    const { root } = repo();
    mkdirSync(path.join(root, 'src/storage'), { recursive: true });
    writeFileSync(
      path.join(root, 'src/storage/schema.ts'),
      "export const step = 'ALTER TABLE recipes ADD COLUMN cooked_grams REAL';\n",
    );
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const report = path.join(gates, 'simplify.md');
    writeFileSync(report, `# /simplify\nNothing to clean.\n${REVIEWERS}`);
    writeFileSync(
      path.join(gates, 'criteria.md'),
      '- A Recipe is weighed: src/storage/store.test.ts\n',
    );

    // When simplify is recorded on it, then again after a Migration: line names the three
    const without = run(root, 'gate', '8', 'simplify', '--evidence', report);
    writeFileSync(
      path.join(gates, 'criteria.md'),
      '- A Recipe is weighed: src/storage/store.test.ts\n- Migration: made before, kept; two calls at once; fails part way, left as it was: src/storage/store.test.ts\n',
    );
    const withMigration = run(root, 'gate', '8', 'simplify', '--evidence', report);

    // Then the first is refused, naming Migration:, and the second is recorded
    expect(without.status).toBe(1);
    expect(without.output).toContain('Migration:');
    expect(withMigration.status).toBe(0);
  });

  it('refuses simplify on a change that adds a discard question with no Discard: line naming a screen test, and records one that has it', () => {
    // Given a change to app/ that asks before a form is left (DESIGN.md: its tests hold both ends from each way in; on #393 Edit ingredient asked Discard this ingredient? and code review found it), and criteria.md without a Discard: line
    const { root } = repo();
    mkdirSync(path.join(root, 'app'), { recursive: true });
    writeFileSync(path.join(root, 'app/edit.tsx'), "useFormDiscard(form, 'Discard changes?');\n");
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const report = path.join(gates, 'simplify.md');
    writeFileSync(report, `# /simplify\nNothing to clean.\n${REVIEWERS}`);
    writeFileSync(path.join(gates, 'criteria.md'), '- It saves: app/edit.test.tsx\n');

    // When simplify is recorded on it, then again after a Discard: line names the screen test
    const without = run(root, 'gate', '8', 'simplify', '--evidence', report);
    writeFileSync(
      path.join(gates, 'criteria.md'),
      '- It saves: app/edit.test.tsx\n- Discard: asks Discard changes? from a row press, Discard this ingredient? from Add ingredient: app/edit.test.tsx\n',
    );
    const withDiscard = run(root, 'gate', '8', 'simplify', '--evidence', report);

    // Then the first is refused, naming Discard:, and the second is recorded
    expect(without.status).toBe(1);
    expect(without.output).toContain('Discard:');
    expect(withDiscard.status).toBe(0);
  });

  it('refuses simplify on a change that awaits a port with no Pending: line naming a screen test, and records one that has it', () => {
    // Given a change to app/ that awaits a port's call (#323, #325, #327: what shows while it is pending was missed), and criteria.md without a Pending: line
    const { root } = repo();
    mkdirSync(path.join(root, 'app'), { recursive: true });
    writeFileSync(
      path.join(root, 'app/add.tsx'),
      'export const scan = async (scanner) => { const read = await scanner.scan(); return read; };\n',
    );
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const report = path.join(gates, 'simplify.md');
    writeFileSync(report, `# /simplify\nNothing to clean.\n${REVIEWERS}`);
    writeFileSync(
      path.join(gates, 'criteria.md'),
      '- A scan fills the barcode: app/add.test.tsx\n',
    );

    // When simplify is recorded on it, then again after a Pending: line names the held fake's test
    const without = run(root, 'gate', '8', 'simplify', '--evidence', report);
    writeFileSync(
      path.join(gates, 'criteria.md'),
      '- A scan fills the barcode: app/add.test.tsx\n- Pending: Save while the scan is held does nothing: app/add.test.tsx\n',
    );
    const withPending = run(root, 'gate', '8', 'simplify', '--evidence', report);

    // Then the first is refused, naming Pending:, and the second is recorded
    expect(without.status).toBe(1);
    expect(without.output).toContain('Pending:');
    expect(withPending.status).toBe(0);
  });

  it('refuses simplify on a change that formats a figure on a screen with no Rounding: line naming its half and float-noise test, and records one that has it', () => {
    // Given a change to app/ that formats a figure with figures.ts (on #489 History's totals rounded 163.6 g to 164 g beside Protein short, and a floor of 124.00000000000001 read 125 g), and criteria.md without a Rounding: line
    const { root } = repo();
    mkdirSync(path.join(root, 'app'), { recursive: true });
    writeFileSync(
      path.join(root, 'app/history.tsx'),
      'export const totals = (protein) => `${grams(protein)} protein`;\n',
    );
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const report = path.join(gates, 'simplify.md');
    const stamp = (criteria: string) => {
      writeFileSync(report, `# /simplify\nNothing to clean.\n${REVIEWERS}`);
      writeFileSync(
        path.join(gates, 'criteria.md'),
        `- It totals: app/history.test.tsx\n${criteria}`,
      );
      return run(root, 'gate', '8', 'simplify', '--evidence', report);
    };

    // When simplify is recorded with no Rounding: line, one that skips the float noise, one that names the half and the noise, and one that says none is owed
    const without = stamp('');
    const halfAlone = stamp(
      '- Rounding: 163.5 g at the half, read from Today’s ring: app/history.test.tsx\n',
    );
    const both = stamp(
      '- Rounding: 163.5 g at the half and 124.00000000000001 g of float noise, read from Today’s ring: app/history.test.tsx\n',
    );
    const noneOwed = stamp('- Rounding: none owed, the figure is a count of days\n');

    // Then the first two are refused, naming Rounding:, and the last two are recorded
    expect(without.status).toBe(1);
    expect(without.output).toContain('Rounding:');
    expect(halfAlone.status).toBe(1);
    expect(both.status).toBe(0);
    expect(noneOwed.status).toBe(0);
  });

  it('refuses simplify on a change that reads Entries on a screen until a Figures: line names the test of each kind of figure', () => {
    // Given a change to app/ that reads a window's Entries for a figure (on #492 a day's Calories against
    // its budget, written fresh beside History's, dropped about for a day of estimates alone; check-adrs
    // found it at gate 4), and criteria.md without a Figures: line
    const { root } = repo();
    mkdirSync(path.join(root, 'app'), { recursive: true });
    writeFileSync(
      path.join(root, 'app/progress.tsx'),
      'export const useIntake = (from) => useCaloriesFrom(from).entries;\n',
    );
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const report = path.join(gates, 'simplify.md');
    const stamp = (criteria: string) => {
      writeFileSync(report, `# /simplify\nNothing to clean.\n${REVIEWERS}`);
      writeFileSync(
        path.join(gates, 'criteria.md'),
        `- It reads: app/progress.test.tsx\n${criteria}`,
      );
      return run(root, 'gate', '8', 'simplify', '--evidence', report);
    };

    // When simplify is recorded with no Figures: line, one that leaves out the estimate's about, one that
    // says none is owed, and one that names a test of the weighed, the about, the unknown and the zero
    const without = stamp('');
    const noAbout = stamp(
      '- Figures: weighed solid, unknown as not logged, zero as 0 kcal: app/progress.test.tsx\n',
    );
    const noneOwed = stamp('- Figures: none owed, the figure is a count of days\n');
    const every = stamp(
      '- Figures: weighed solid, estimates alone about, unknown as not logged, zero as 0 kcal: app/progress.test.tsx\n',
    );

    // Then the first three are refused, naming Figures:, and the last is recorded
    expect(without.status).toBe(1);
    expect(without.output).toContain('Figures:');
    expect(noAbout.status).toBe(1);
    expect(noneOwed.status).toBe(1);
    expect(every.status).toBe(0);
  });

  it('takes Figures: none owed for calories set on a screen from no Entry', () => {
    // Given a change to src/components/ that sets a Food's calories per 100 g with kcal(), reading no
    // Entry, and criteria.md whose Rounding: line says none is owed
    const { root } = repo();
    mkdirSync(path.join(root, 'src/components'), { recursive: true });
    writeFileSync(
      path.join(root, 'src/components/foodWords.ts'),
      'export const per100 = (food) => kcal(food.kcalPer100g);\n',
    );
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const report = path.join(gates, 'simplify.md');
    const stamp = (criteria: string) => {
      writeFileSync(report, `# /simplify\nNothing to clean.\n${REVIEWERS}`);
      writeFileSync(
        path.join(gates, 'criteria.md'),
        `- It reads: src/components/foodWords.test.ts\n- Rounding: none owed, beside no judgement\n${criteria}`,
      );
      return run(root, 'gate', '8', 'simplify', '--evidence', report);
    };

    // When simplify is recorded with no Figures: line, and with one that says none is owed and why
    const without = stamp('');
    const noneOwed = stamp('- Figures: none owed, a Food’s figure, not a total of Entries\n');

    // Then the first is refused, naming Figures:, and the second is recorded
    expect(without.status).toBe(1);
    expect(without.output).toContain('Figures:');
    expect(noneOwed.status).toBe(0);
  });

  it('refuses simplify on a change that adds a method to a port with no Fake: line naming the fake’s test, and records one that has it', () => {
    // Given a change that adds a method to a port under src/storage/ (on #488 the fake's removeWeighIn took the signature but removed the last weigh-in the real store refuses, found by check-adrs), and criteria.md without a Fake: line
    const { root } = repo();
    mkdirSync(path.join(root, 'src/storage'), { recursive: true });
    writeFileSync(
      path.join(root, 'src/storage/ReviewingStore.ts'),
      'export interface ReviewingStore {\n  removeWeighIn(day: string, today: string): Promise<void>;\n}\n',
    );
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const report = path.join(gates, 'simplify.md');
    const stamp = (criteria: string) => {
      writeFileSync(report, `# /simplify\nNothing to clean.\n${REVIEWERS}`);
      writeFileSync(
        path.join(gates, 'criteria.md'),
        `- A weigh-in is removed: src/storage/store.test.ts\n${criteria}`,
      );
      return run(root, 'gate', '8', 'simplify', '--evidence', report);
    };

    // When simplify is recorded with no Fake: line, one naming the fake's test, and one that says none is owed
    const without = stamp('');
    const withFake = stamp(
      '- Fake: InMemoryReviewingStore.removeWeighIn refuses the last weigh-in, as the SQL store does: src/storage/InMemoryReviewingStore.test.ts\n',
    );
    const noneOwed = stamp('- Fake: none owed, the method only renames a parameter\n');

    // Then the first is refused, naming Fake:, and the other two are recorded
    expect(without.status).toBe(1);
    expect(without.output).toContain('Fake:');
    expect(withFake.status).toBe(0);
    expect(noneOwed.status).toBe(0);
  });

  it('refuses simplify on a change to a screen already there with no Design: line, and records one naming the DESIGN.md lines read', () => {
    // Given a screen at the branch point that the change alters (on #559 Add ingredient came to offer Common foods while DESIGN.md still said it offered none; check-adrs and a second code review found two stale sentences), and criteria.md without a Design: line
    const { root } = repo();
    mkdirSync(path.join(root, 'app'), { recursive: true });
    writeFileSync(path.join(root, 'app/add-ingredient.tsx'), 'export const offered = [];\n');
    writeFileSync(path.join(root, 'DESIGN.md'), '*Add ingredient* offers no catalog.\n');
    const commit = (...args: string[]) => spawnSync('git', args, { cwd: root, env: ISOLATED });
    commit('add', '-A');
    commit('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'screen');
    writeFileSync(
      path.join(root, 'app/add-ingredient.tsx'),
      'export const offered = ["common"];\n',
    );
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const report = path.join(gates, 'simplify.md');
    const stamp = (criteria: string) => {
      writeFileSync(report, `# /simplify\nNothing to clean.\n${REVIEWERS}`);
      writeFileSync(
        path.join(gates, 'criteria.md'),
        `- Common foods offered: app/add-recipe.test.tsx\n${criteria}`,
      );
      return run(root, 'gate', '8', 'simplify', '--evidence', report);
    };

    // When simplify is recorded with no Design: line, one naming the DESIGN.md lines read, and one that says none is owed
    const without = stamp('');
    const withLines = stamp('- Design: DESIGN.md:117 changed in abf0522; DESIGN.md:139 agrees\n');
    const noneOwed = stamp('- Design: none owed, DESIGN.md never names the screen\n');

    // Then the first is refused, naming Design:, and the other two are recorded
    expect(without.status).toBe(1);
    expect(without.output).toContain('Design:');
    expect(withLines.status).toBe(0);
    expect(noneOwed.status).toBe(0);
  });

  it('refuses simplify on a change that adds a condition over a read with no States: line, and records one naming a test the change adds for each state', () => {
    // Given a change to app/ that adds a condition over a read (on #558 the filter drawn on an empty catalog was backed for unreadable Foods by tests left unchanged, with nothing typed), a test it adds, and criteria.md without a States: line
    const { root } = repo();
    mkdirSync(path.join(root, 'app'), { recursive: true });
    writeFileSync(
      path.join(root, 'app/log.tsx'),
      'export const filterShown = (foods) => Array.isArray(foods);\n',
    );
    writeFileSync(path.join(root, 'app/log.test.tsx'), 'export const added = true;\n');
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const report = path.join(gates, 'simplify.md');
    const stamp = (criteria: string) => {
      writeFileSync(report, `# /simplify\nNothing to clean.\n${REVIEWERS}`);
      writeFileSync(
        path.join(gates, 'criteria.md'),
        `- The filter shows: app/log.test.tsx\n${criteria}`,
      );
      return run(root, 'gate', '8', 'simplify', '--evidence', report);
    };

    // When simplify is recorded with no States: line, then with one naming the added test for each state
    const without = stamp('');
    const withStates = stamp(
      '- States: not read, unreadable, empty and some, each with a query held: app/log.test.tsx\n',
    );

    // Then the first is refused, naming States:, and the second is recorded
    expect(without.status).toBe(1);
    expect(without.output).toContain('States:');
    expect(withStates.status).toBe(0);
  });

  it('records a States: line naming a test the change adds under an Expo Router group', () => {
    // Given a change to a screen in a route group that adds a condition over a read (on #561 Profile's About row, in app/(tabs)/(profile)/, was refused as naming /profile.test.tsx), and a test it adds beside it
    const { root } = repo();
    mkdirSync(path.join(root, 'app/(tabs)/(profile)'), { recursive: true });
    writeFileSync(
      path.join(root, 'app/(tabs)/(profile)/profile.tsx'),
      "export const rowShown = (found) => found === 'unread';\n",
    );
    writeFileSync(
      path.join(root, 'app/(tabs)/(profile)/profile.test.tsx'),
      'export const added = true;\n',
    );
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const report = path.join(gates, 'simplify.md');
    writeFileSync(report, `# /simplify\nNothing to clean.\n${REVIEWERS}`);
    writeFileSync(
      path.join(gates, 'criteria.md'),
      '- The row shows: app/(tabs)/(profile)/profile.test.tsx\n- States: not read, unreadable, empty and some: app/(tabs)/(profile)/profile.test.tsx\n',
    );

    // When simplify is recorded
    const result = run(root, 'gate', '8', 'simplify', '--evidence', report);

    // Then it is recorded, the test's path read whole
    expect(result.output).not.toContain('left unchanged');
    expect(result.status).toBe(0);
  });

  it('refuses simplify on a change that adds a condition over a read whose States: line names a test the change left unchanged', () => {
    // Given a committed screen test, and a change to app/ that adds a condition over a read and leaves that test as it was
    const { root } = repo();
    const git = (...args: string[]) => spawnSync('git', args, { cwd: root, env: ISOLATED });
    mkdirSync(path.join(root, 'app'), { recursive: true });
    writeFileSync(path.join(root, 'app/log.test.tsx'), 'export const kept = true;\n');
    git('add', '-A');
    git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'log test');
    git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    writeFileSync(
      path.join(root, 'app/log.tsx'),
      "export const failed = (foods) => foods.state === 'unreadable';\n",
    );
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const report = path.join(gates, 'simplify.md');
    writeFileSync(report, `# /simplify\nNothing to clean.\n${REVIEWERS}`);
    writeFileSync(
      path.join(gates, 'criteria.md'),
      '- Foods not read show Retry: app/log.test.tsx\n- States: not read, unreadable, empty and some: app/log.test.tsx\n',
    );

    // When simplify is recorded on it
    const recorded = run(root, 'gate', '8', 'simplify', '--evidence', report);

    // Then it is refused, naming the unchanged test
    expect(recorded.status).toBe(1);
    expect(recorded.output).toContain('app/log.test.tsx');
  });

  it('refuses simplify on a change that adds a condition over a read whose States: line leaves out a state', () => {
    // Given a change to app/ that adds a condition over a read, a test it adds, and a States: line naming every state but not read (on #558 Foods not read drew the Common foods card, found by simplify)
    const { root } = repo();
    mkdirSync(path.join(root, 'app'), { recursive: true });
    writeFileSync(
      path.join(root, 'app/log.tsx'),
      'export const filterShown = (foods) => Array.isArray(foods);\n',
    );
    writeFileSync(path.join(root, 'app/log.test.tsx'), 'export const added = true;\n');
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const report = path.join(gates, 'simplify.md');
    writeFileSync(report, `# /simplify\nNothing to clean.\n${REVIEWERS}`);
    writeFileSync(
      path.join(gates, 'criteria.md'),
      '- The filter shows: app/log.test.tsx\n- States: unreadable, empty and some: app/log.test.tsx\n',
    );

    // When simplify is recorded on it
    const recorded = run(root, 'gate', '8', 'simplify', '--evidence', report);

    // Then it is refused, naming the state left out
    expect(recorded.status).toBe(1);
    expect(recorded.output).toContain('not read');
  });

  it('refuses simplify on a change that adds a condition over a read whose States: line names no test', () => {
    // Given a change to app/ that adds a condition over a read, and a States: line backed by a photo alone
    const { root } = repo();
    mkdirSync(path.join(root, 'app'), { recursive: true });
    writeFileSync(
      path.join(root, 'app/log.tsx'),
      'export const filterShown = (foods) => Array.isArray(foods);\n',
    );
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const report = path.join(gates, 'simplify.md');
    writeFileSync(report, `# /simplify\nNothing to clean.\n${REVIEWERS}`);
    writeFileSync(
      path.join(gates, 'criteria.md'),
      '- States: not read, unreadable, empty and some, photographed: shots/log.png\n',
    );

    // When simplify is recorded on it
    const recorded = run(root, 'gate', '8', 'simplify', '--evidence', report);

    // Then it is refused, naming States:
    expect(recorded.status).toBe(1);
    expect(recorded.output).toContain('States:');
  });

  it('refuses simplify on a change that draws on a screen with no Reference: line naming the file and commit, or not a port', () => {
    // Given a committed screen the change draws a new line of text on (on #487 a ported screen's first tests were written before the reference's show conditions and words were read)
    const { root } = repo();
    const git = (...args: string[]) => spawnSync('git', args, { cwd: root, env: ISOLATED });
    mkdirSync(path.join(root, 'app'), { recursive: true });
    const screen = path.join(root, 'app/progress.tsx');
    writeFileSync(screen, 'export default function Progress() {\n  return null;\n}\n');
    git('add', '-A');
    git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'progress');
    git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    writeFileSync(
      screen,
      'export default function Progress() {\n  return <Text>Intake</Text>;\n}\n',
    );
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const report = path.join(gates, 'simplify.md');
    const stamp = (criteria: string) => {
      writeFileSync(report, `# /simplify\nNothing to clean.\n${REVIEWERS}`);
      writeFileSync(
        path.join(gates, 'criteria.md'),
        `- It shows Intake: app/progress.test.tsx\n${criteria}`,
      );
      return run(root, 'gate', '8', 'simplify', '--evidence', report);
    };

    // When simplify is recorded with no Reference: line, one naming a file alone, one naming its commit too, and one saying it is not a port
    const without = stamp('');
    const fileAlone = stamp('- Reference: src/views/progress.vue\n');
    const withCommit = stamp('- Reference: src/views/progress.vue at 1a2b3c4\n');
    const notAPort = stamp('- Reference: not a port, a screen of its own\n');

    // Then the first two are refused, naming Reference:, and the last two are recorded
    expect(without.status).toBe(1);
    expect(without.output).toContain('Reference:');
    expect(fileAlone.status).toBe(1);
    expect(withCommit.status).toBe(0);
    expect(notAPort.status).toBe(0);
  });

  it('refuses simplify on a change that adds a screen with no Flow: line naming a flow it adds, and records one with its run flow or none owed', () => {
    // Given a change that adds a screen (on #487 its happy path's flow was written at verify, and simplify rounds 8 to 10 reviewed that YAML alone)
    const { root } = repo();
    mkdirSync(path.join(root, 'app'), { recursive: true });
    writeFileSync(
      path.join(root, 'app/history.tsx'),
      'export default function History() {\n  return <Text>History</Text>;\n}\n',
    );
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const report = path.join(gates, 'simplify.md');
    const stamp = (criteria: string) => {
      writeFileSync(report, `# /simplify\nNothing to clean.\n${REVIEWERS}`);
      writeFileSync(
        path.join(gates, 'criteria.md'),
        `- It shows History: app/history.test.tsx\n- Reference: not a port\n${criteria}`,
      );
      return run(root, 'gate', '8', 'simplify', '--evidence', report);
    };

    // When simplify is recorded with no Flow: line, one naming a flow the change does not add, one saying none is owed, and one naming the flow it adds once its run is recorded
    const without = stamp('');
    const elsewhere = stamp('- Flow: e2e/first-food.yaml\n');
    const noneOwed = stamp('- Flow: none owed, Today’s flow already opens it\n');
    mkdirSync(path.join(root, 'e2e'));
    const flow = path.join(root, 'e2e/history.yaml');
    writeFileSync(flow, '- launchApp\n');
    run(root, 'flows', '8', '--junit', passingJunit(flow));
    const withFlow = stamp('- Flow: e2e/history.yaml\n');

    // Then the first two are refused, naming Flow:, and the last two are recorded
    expect(without.status).toBe(1);
    expect(without.output).toContain('Flow:');
    expect(elsewhere.status).toBe(1);
    expect(noneOwed.status).toBe(0);
    expect(withFlow.status).toBe(0);
  });

  it.each([
    ['refuses', 'code', 'a.ts', 'export const a = 2;\n', 1],
    ['records', 'prose', 'NOTES.md', '# notes\n', 0],
  ])(
    '%s a gate re-read by hand over a delta of %s since its last run',
    (_, __, file, content, status) => {
      // Given simplify recorded once, then a delta, then a report that says it was re-read by hand (#363: a re-read over a code delta)
      const { root } = repo();
      const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
      const report = path.join(gates, 'simplify.md');
      writeFileSync(path.join(gates, 'criteria.md'), '- a stays 1: a.test.ts\n');
      writeFileSync(report, `# /simplify\nNothing to clean.\n${REVIEWERS}`);
      run(root, 'gate', '8', 'simplify', '--evidence', report);
      writeFileSync(path.join(root, file), content);
      utimesSync(
        path.join(root, file),
        new Date(Date.now() - 60_000),
        new Date(Date.now() - 60_000),
      );
      writeFileSync(
        report,
        `# /simplify\nNothing to clean.\n${REVIEWERS}\n## Re-read by hand\nNothing new.\n`,
      );

      // When simplify is recorded on the re-read
      const recorded = run(root, 'gate', '8', 'simplify', '--evidence', report);

      // Then a re-read over code is refused, as feature-sign-off allows it over prose alone, and one over prose is recorded
      expect(recorded.status).toBe(status);
    },
  );

  it('records a gate run in full over a code delta after an earlier re-read in its report', () => {
    // Given simplify recorded, then a re-read section, then a code delta, then a full round after the re-read
    const { root } = repo();
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const report = path.join(gates, 'simplify.md');
    writeFileSync(path.join(gates, 'criteria.md'), '- a stays 1: a.test.ts\n');
    writeFileSync(report, `# /simplify\nNothing to clean.\n${REVIEWERS}`);
    run(root, 'gate', '8', 'simplify', '--evidence', report);
    writeFileSync(path.join(root, 'a.ts'), 'export const a = 2;\n');
    utimesSync(
      path.join(root, 'a.ts'),
      new Date(Date.now() - 60_000),
      new Date(Date.now() - 60_000),
    );
    writeFileSync(
      report,
      `# /simplify\nNothing to clean.\n${REVIEWERS}\n## Re-read by hand\nNothing new.\n\n## Round 2\nNothing to clean.\n${REVIEWERS}`,
    );

    // When simplify is recorded on the full round
    const { status } = run(root, 'gate', '8', 'simplify', '--evidence', report);

    // Then it is recorded: the re-read is history, and the round that stands is the last
    expect(status).toBe(0);
  });

  it('records a gate re-read by hand over a delta of a tooling test alone', () => {
    // Given simplify recorded once, then a tooling test under tests/ edited, then a report that says it was re-read by hand
    const { root } = repo();
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const report = path.join(gates, 'simplify.md');
    writeFileSync(path.join(gates, 'criteria.md'), '- a stays 1: a.test.ts\n');
    writeFileSync(report, `# /simplify\nNothing to clean.\n${REVIEWERS}`);
    run(root, 'gate', '8', 'simplify', '--evidence', report);
    mkdirSync(path.join(root, 'tests'), { recursive: true });
    const tooling = path.join(root, 'tests/ratchet.test.ts');
    writeFileSync(tooling, 'const KNOWN_GAPS = [];\n');
    utimesSync(tooling, new Date(Date.now() - 60_000), new Date(Date.now() - 60_000));
    writeFileSync(
      report,
      `# /simplify\nNothing to clean.\n${REVIEWERS}\n## Re-read by hand\nNothing new.\n`,
    );

    // When simplify is recorded on the re-read
    const { status } = run(root, 'gate', '8', 'simplify', '--evidence', report);

    // Then it is recorded, as a re-read over prose is (the user's word, 11 December 2026)
    expect(status).toBe(0);
  });

  it('refuses a stamp on a report whose section an earlier stamp read has since been rewritten', () => {
    // Given simplify recorded on round 1, then a code delta, then round 1's heading renamed and round 2 added
    // (#486, #487, #490: headings renamed to get a stamp, the sixth check met by wording)
    const { root } = repo();
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const report = path.join(gates, 'simplify.md');
    writeFileSync(path.join(gates, 'criteria.md'), '- a stays 1: a.test.ts\n');
    writeFileSync(report, `# /simplify\n\n## Round 1\nOne finding, fixed.\n${REVIEWERS}`);
    run(root, 'gate', '8', 'simplify', '--evidence', report);
    writeFileSync(path.join(root, 'a.ts'), 'export const a = 2;\n');
    utimesSync(
      path.join(root, 'a.ts'),
      new Date(Date.now() - 60_000),
      new Date(Date.now() - 60_000),
    );
    writeFileSync(
      report,
      `# /simplify\n\n## Round one\nOne finding, fixed.\n${REVIEWERS}\n## Round 2\nNothing to clean.\n${REVIEWERS}`,
    );

    // When simplify is recorded on round 2
    const { status, output } = run(root, 'gate', '8', 'simplify', '--evidence', report);

    // Then it is refused, naming the rewritten section
    expect(status).toBe(1);
    expect(output).toContain('## Round 1');
  });

  it('records a first stamp whose report has a re-read section, as there is no earlier run to compare', () => {
    // Given simplify never recorded, and a report with a re-read section
    const { root } = repo();
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const report = path.join(gates, 'simplify.md');
    writeFileSync(path.join(gates, 'criteria.md'), '- a stays 1: a.test.ts\n');
    writeFileSync(
      report,
      `# /simplify\nNothing to clean.\n${REVIEWERS}\n## Re-read by hand\nNothing new.\n`,
    );

    // When simplify is recorded
    const { status } = run(root, 'gate', '8', 'simplify', '--evidence', report);

    // Then it is recorded
    expect(status).toBe(0);
  });

  it('records a criteria.md line that mentions CONTEXT.md without citing a term of it', () => {
    // Given criteria.md with a line saying CONTEXT.md names no rule (#380's first draft, refused and reworded to dodge the pattern)
    const { root } = repo();
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const report = path.join(gates, 'simplify.md');
    writeFileSync(report, `# /simplify\nNothing to clean.\n${REVIEWERS}`);
    writeFileSync(
      path.join(gates, 'criteria.md'),
      '- A figure is rounded in figures.ts alone; CONTEXT.md names no rule for it: eslint-rules/figures.test.ts\n',
    );

    // When simplify is recorded on it
    const { status } = run(root, 'gate', '8', 'simplify', '--evidence', report);

    // Then it is recorded: only a cited term, *CONTEXT.md (Lookup)*, is a domain rule that owes a src/domain test
    expect(status).toBe(0);
  });

  it('refuses a criteria.md line that cites an ADR without a test path, and records one that names the test or lint rule that holds it', () => {
    // Given criteria.md citing ADR 0002 backed by the ADR and a note alone, then by the lint test
    const { root } = repo();
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const report = path.join(gates, 'simplify.md');
    writeFileSync(report, `# /simplify\nNothing to clean.\n${REVIEWERS}`);
    writeFileSync(
      path.join(gates, 'criteria.md'),
      '- The domain imports none of src/device (ADR 0002): docs/adr/0002-x.md, look375/design-notes.txt\n',
    );

    // When simplify is recorded on it, then again after the line names the lint rule's test
    const unheld = run(root, 'gate', '8', 'simplify', '--evidence', report);
    writeFileSync(
      path.join(gates, 'criteria.md'),
      '- The domain imports none of src/device (ADR 0002): eslint-rules/domain.test.ts\n',
    );
    const held = run(root, 'gate', '8', 'simplify', '--evidence', report);

    // Then the first is refused naming the line (an invariant nothing checks), and the second is recorded
    expect(unheld.status).toBe(1);
    expect(unheld.output).toContain('The domain imports none of src/device');
    expect(held.status).toBe(0);
  });

  it('refuses a criteria.md line whose evidence is still to come, as one that says it is taken at verify', () => {
    // Given criteria.md with a line that names a photograph and says it is taken at verify (#327)
    const { root } = repo();
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const report = path.join(gates, 'simplify.md');
    writeFileSync(report, `# /simplify\nNothing to clean.\n${REVIEWERS}`);
    writeFileSync(
      path.join(gates, 'criteria.md'),
      '- Both notes wrap at double text: look327/double-notknown.png (at verify)\n',
    );

    // When simplify is recorded on it
    const { status, output } = run(root, 'gate', '8', 'simplify', '--evidence', report);

    // Then it is refused, naming the line: a measurement not yet taken backs nothing
    expect(status).toBe(1);
    expect(output).toContain('Both notes wrap at double text');
  });

  it('refuses a criteria.md line whose evidence is still to come, as one that says it is measured in verify', () => {
    // Given criteria.md with a line that names a photograph and says it is measured in verify (#556)
    const { root } = repo();
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const report = path.join(gates, 'simplify.md');
    writeFileSync(report, `# /simplify\nNothing to clean.\n${REVIEWERS}`);
    writeFileSync(
      path.join(gates, 'criteria.md'),
      '- The card fits at double text: log-common-2x.png, measured on the emulator in verify\n',
    );

    // When simplify is recorded on it
    const { status, output } = run(root, 'gate', '8', 'simplify', '--evidence', report);

    // Then it is refused, naming the line: a measurement not yet taken backs nothing
    expect(status).toBe(1);
    expect(output).toContain('The card fits at double text');
  });

  it('refuses an acceptance line with no screen test that does not say Jest cannot, and records one that names its screen test', () => {
    // Given criteria.md whose AC line names a store test alone and leaves the screen to the walk (#544)
    const { root } = repo();
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const report = path.join(gates, 'simplify.md');
    writeFileSync(report, `# /simplify\nNothing to clean.\n${REVIEWERS}`);
    writeFileSync(
      path.join(gates, 'criteria.md'),
      "- #544 AC (log 75 from Today, 157 g): src/storage/SqliteReviewingStore.test.ts; the 157 g on Today is verify's walk\n",
    );

    // When simplify is recorded on it, then again after the line names its screen test
    const unheld = run(root, 'gate', '8', 'simplify', '--evidence', report);
    writeFileSync(
      path.join(gates, 'criteria.md'),
      '- #544 AC (log 75 from Today, 157 g): src/storage/SqliteReviewingStore.test.ts and app/history.test.tsx\n',
    );
    const held = run(root, 'gate', '8', 'simplify', '--evidence', report);

    // Then the first is refused naming the line (Jest can stage the screen), and the second is recorded
    expect(unheld.status).toBe(1);
    expect(unheld.output).toContain('log 75 from Today');
    expect(held.status).toBe(0);
  });

  it('records an acceptance line with no screen test that says what Jest cannot drive', () => {
    // Given criteria.md whose AC line names a store test and says Jest cannot draw the system's dialog
    const { root } = repo();
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const report = path.join(gates, 'simplify.md');
    writeFileSync(report, `# /simplify\nNothing to clean.\n${REVIEWERS}`);
    writeFileSync(
      path.join(gates, 'criteria.md'),
      "- #488 AC (Delete asks first): src/storage/SqliteReviewingStore.test.ts; Jest cannot draw the system's dialog, e2e/delete-weigh-in.yaml\n",
    );

    // When simplify is recorded on it
    const { status } = run(root, 'gate', '8', 'simplify', '--evidence', report);

    // Then it is recorded: code review's Flow-only answer judges the claim
    expect(status).toBe(0);
  });

  it('refuses a code review that answers a finding not reproducible without naming what tried', () => {
    // Given a code-review report whose finding is answered on reasoning alone
    const { root } = repo();
    const report = path.join(mkdtempSync(path.join(tmpdir(), 'report-')), 'code-review.md');
    writeFileSync(
      report,
      '2. Two presses before a render. **Not reproducible**: React flushes them.\n',
    );

    // When code-review is recorded on it
    const { status, output } = run(root, 'gate', '8', 'code-review', '--evidence', report);

    // Then it is refused, naming the finding and what would stand behind it
    expect(status).toBe(1);
    expect(output).toContain('Two presses before a render');
    expect(output).toContain('a test, an evidence file or a charter');
  });

  it('records a code review whose not-reproducible answer names the test that tried', () => {
    // Given a code-review report whose answer names the test that staged it
    const { root } = repo();
    const report = path.join(mkdtempSync(path.join(tmpdir(), 'report-')), 'code-review.md');
    writeFileSync(
      report,
      '2. Two presses before a render. **Not reproducible**: staged in app/add-food.test.tsx, passes.\n',
    );

    // When code-review is recorded on it
    const { status } = run(root, 'gate', '8', 'code-review', '--evidence', report);

    // Then it is recorded
    expect(status).toBe(0);
  });

  it('refuses a code review that leaves a flow-owned criteria line unanswered, and records one that answers it', () => {
    // Given criteria.md with a line a flow alone backs as Jest cannot, beside a code-review report
    const { root } = repo();
    const gates = mkdtempSync(path.join(tmpdir(), 'gates-'));
    const report = path.join(gates, 'code-review.md');
    writeFileSync(
      path.join(gates, 'criteria.md'),
      '- Cancelled, it stays (Jest cannot make the swipe): e2e/x.yaml\n',
    );
    const stamp = (body: string) => {
      writeFileSync(report, body);
      return run(root, 'gate', '8', 'code-review', '--evidence', report);
    };

    // When code-review is recorded without an answer to it, then with one
    const silent = stamp('No findings.\n');
    const answered = stamp(
      'No findings.\n- Flow-only: Cancelled, it stays: Jest drives the cancel (app/a.test.tsx)\n',
    );

    // Then the silent report is refused, naming the line, and the answered one is recorded
    expect(silent.status).toBe(1);
    expect(silent.output).toContain('Cancelled, it stays');
    expect(answered.status).toBe(0);
  });

  it('refuses verify on photographs older than the code they are of', () => {
    // Given a photograph taken, then the code changed
    const { root, shot } = repo();
    const old = new Date(Date.now() - 60_000);
    utimesSync(shot, old, old);
    writeFileSync(path.join(root, 'a.ts'), 'export const a = 2;\n');

    // When verify is recorded on that photograph's folder
    const { status, output } = run(root, 'gate', '8', 'verify', '--photos', path.dirname(shot));

    // Then it is refused, naming the photograph
    expect(status).toBe(1);
    expect(output).toContain('shot.png');
  });

  it('takes verify on photographs newer than the code', () => {
    // Given the code changed, then a photograph taken
    const { root, shot } = repo();
    const old = new Date(Date.now() - 60_000);
    writeFileSync(path.join(root, 'a.ts'), 'export const a = 2;\n');
    utimesSync(path.join(root, 'a.ts'), old, old);
    writeFileSync(shot, 'png');

    // When verify is recorded on its folder
    const { status } = run(root, 'gate', '8', 'verify', '--photos', path.dirname(shot));

    // Then it is taken
    expect(status).toBe(0);
  });

  it('refuses a gate recorded with nothing its run left', () => {
    // Given a repo
    const { root } = repo();

    // When code-review is recorded with no evidence
    const { status, output } = run(root, 'gate', '8', 'code-review');

    // Then it is refused, and nothing is recorded
    expect(status).toBe(1);
    expect(output).toContain('--evidence');
    expect(run(root, 'gates', '8').output).toContain('code-review missing');
  });

  it('refuses a gate stamped again on a report older than the last edit', () => {
    // Given simplify's report, then the code changed
    const { root, snapshot } = repo();
    aged(snapshot);
    writeFileSync(path.join(root, 'a.ts'), 'export const a = 2;\n');

    // When simplify is recorded on that report
    const { status, output } = run(root, 'gate', '8', 'simplify', '--evidence', snapshot);

    // Then it is refused, naming the report, so the gate runs again
    expect(status).toBe(1);
    expect(output).toContain('snapshot.txt');
  });

  it('refuses a gate on an empty report', () => {
    // Given a report with nothing in it
    const { root, empty } = repo();

    // When check-adrs is recorded on it
    const { status, output } = run(root, 'gate', '8', 'check-adrs', '--evidence', empty);

    // Then it is refused
    expect(status).toBe(1);
    expect(output).toContain('empty');
  });
});
