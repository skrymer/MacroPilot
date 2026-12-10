import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const SCRIPT = path.join(__dirname, 'testing-skill.mjs');
const ROOT = path.join(__dirname, '../..');

/** A transcript of the given entries, one JSON object a line, as Claude Code writes it. */
const transcript = (entries: object[]) => {
  const file = path.join(mkdtempSync(path.join(tmpdir(), 'transcript-')), 'session.jsonl');
  writeFileSync(file, entries.map((entry) => JSON.stringify(entry)).join('\n') + '\n');
  return file;
};

/** An assistant entry that loads the skill named. */
const loads = (skill: string) => ({
  type: 'assistant',
  message: { content: [{ type: 'tool_use', name: 'Skill', input: { skill } }] },
});

/** Runs the check on an Edit of `file`, as probity.sh hands it one, from this checkout. */
const check = (file: string, entries: object[]) =>
  spawnSync('node', [SCRIPT], {
    cwd: ROOT,
    input: JSON.stringify({
      tool_name: 'Edit',
      transcript_path: transcript(entries),
      tool_input: { file_path: path.join(ROOT, file), old_string: 'a', new_string: 'b' },
    }),
    encoding: 'utf8',
  });

describe('testing-skill.mjs', () => {
  it('refuses a screen test while component-testing-best-practices was not loaded this session', () => {
    // Given a session that loaded another skill only
    const entries = [loads('rn-dev')];

    // When a screen test is about to be edited
    const { status, stderr } = check('app/(tabs)/(progress)/progress.test.tsx', entries);

    // Then it is refused, and told which skill to load
    expect(status).toBe(2);
    expect(stderr).toContain('component-testing-best-practices');
  });

  it.each([
    ['by its own name', 'component-testing-best-practices'],
    ['by its scoped name', 'projectSettings:component-testing-best-practices'],
  ])('lets a screen test through once the skill was loaded %s', (_, skill) => {
    // Given a session that loaded the skill
    const entries = [loads(skill)];

    // When a screen test is about to be edited
    const { status } = check('app/frequent.test.tsx', entries);

    // Then it goes through to probity
    expect(status).toBe(0);
  });

  it('refuses a component test when the skill was loaded only before the conversation was compacted', () => {
    // Given a session that loaded the skill, then was compacted, which leaves only a summary of it
    const entries = [
      loads('component-testing-best-practices'),
      { type: 'system', subtype: 'compact_boundary' },
      { type: 'user', isCompactSummary: true, message: { content: 'Summary' } },
    ];

    // When a component test is about to be edited
    const { status } = check('src/components/GoalCard.test.tsx', entries);

    // Then it is refused, until the skill is loaded again
    expect(status).toBe(2);
  });

  it.each([
    ['a domain test, which renders nothing', 'src/domain/timeline.test.ts'],
    ['a screen', 'app/frequent.tsx'],
    ['a tooling test', 'tests/rootWiring.test.ts'],
  ])('lets %s through with the skill unloaded', (_, file) => {
    // Given a session that never loaded the skill

    // When the file is about to be edited
    const { status } = check(file, []);

    // Then it goes through: only a screen or component test asks for the skill
    expect(status).toBe(0);
  });

  it('stands aside when the call names no transcript', () => {
    // Given a tool call with no transcript, as a hook run by hand hands one

    // When a screen test is about to be edited
    const { status } = spawnSync('node', [SCRIPT], {
      cwd: ROOT,
      input: JSON.stringify({
        tool_name: 'Edit',
        tool_input: { file_path: path.join(ROOT, 'app/frequent.test.tsx') },
      }),
      encoding: 'utf8',
    });

    // Then it goes through to probity, which judges it as before
    expect(status).toBe(0);
  });

  it('lets a screen test through once the user typed the skill as a command', () => {
    // Given a session where the user ran /component-testing-best-practices
    const entries = [
      {
        type: 'user',
        message: {
          content:
            '<command-name>/component-testing-best-practices</command-name>\n<command-args></command-args>',
        },
      },
    ];

    // When a screen test is about to be edited
    const { status } = check('app/frequent.test.tsx', entries);

    // Then it goes through to probity
    expect(status).toBe(0);
  });
});
