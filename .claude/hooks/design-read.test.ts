import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const SCRIPT = path.join(__dirname, 'design-read.mjs');
const ROOT = path.join(__dirname, '../..');

/** A transcript of the given entries, one JSON object a line, as Claude Code writes it. */
const transcript = (entries: object[]) => {
  const file = path.join(mkdtempSync(path.join(tmpdir(), 'transcript-')), 'session.jsonl');
  writeFileSync(file, entries.map((entry) => JSON.stringify(entry)).join('\n') + '\n');
  return file;
};

/** An assistant entry that reads `file`, with `input` beside its path. */
const read = (file: string, input: Record<string, unknown> = {}) => ({
  type: 'assistant',
  message: {
    content: [{ type: 'tool_use', name: 'Read', input: { file_path: file, ...input } }],
  },
});

/** Runs the check on a Write, as probity.sh hands it one, from this checkout. */
const check = (file: string, entries: object[]) =>
  spawnSync('node', [SCRIPT], {
    cwd: ROOT,
    input: JSON.stringify({
      tool_name: 'Write',
      transcript_path: transcript(entries),
      tool_input: { file_path: path.join(ROOT, file), content: 'export default function X() {}\n' },
    }),
    encoding: 'utf8',
  });

describe('design-read.mjs', () => {
  it('refuses a new screen under app/ while DESIGN.md was not read whole this session (#389)', () => {
    // Given a session that read DESIGN.md only in part
    const entries = [read(path.join(ROOT, 'DESIGN.md'), { offset: 100, limit: 20 })];

    // When a new screen is about to be written
    const { status, stderr } = check('app/new-screen.tsx', entries);

    // Then it is refused, and told to read DESIGN.md whole
    expect(status).toBe(2);
    expect(stderr).toContain('DESIGN.md');
  });

  it('takes a Read of DESIGN.md given a limit alone as reading part of it', () => {
    // Given a session that read DESIGN.md from its top, but only its first lines
    const entries = [read(path.join(ROOT, 'DESIGN.md'), { limit: 40 })];

    // When a new screen is about to be written
    const { status } = check('app/new-screen.tsx', entries);

    // Then it is refused
    expect(status).toBe(2);
  });

  it('refuses a new screen when DESIGN.md was read whole only before the conversation was compacted', () => {
    // Given a session that read DESIGN.md whole, then was compacted, which leaves only a summary of it
    const entries = [
      read(path.join(ROOT, 'DESIGN.md')),
      { type: 'system', subtype: 'compact_boundary' },
      { type: 'user', isCompactSummary: true, message: { content: 'Summary' } },
    ];

    // When a new screen is about to be written
    const { status } = check('app/new-screen.tsx', entries);

    // Then it is refused, until it is read again
    expect(status).toBe(2);
  });

  it.each([
    ['a test', 'app/new-screen.test.tsx'],
    ['a prototype, which is judged by eye and thrown away', 'app/prototype/new-screen.tsx'],
    ['a screen that is there already', 'app/design.tsx'],
  ])('lets %s through with DESIGN.md unread', (_, file) => {
    // Given a session that never read DESIGN.md

    // When the file is about to be written
    const { status } = check(file, []);

    // Then it goes through to probity: only a new screen asks for the read
    expect(status).toBe(0);
  });

  it('stands aside, rather than refusing every screen, when the call names no transcript', () => {
    // Given a tool call with no transcript, as a hook run by hand hands one

    // When a new screen is about to be written
    const { status } = spawnSync('node', [SCRIPT], {
      cwd: ROOT,
      input: JSON.stringify({
        tool_name: 'Write',
        tool_input: { file_path: path.join(ROOT, 'app/new-screen.tsx'), content: 'x\n' },
      }),
      encoding: 'utf8',
    });

    // Then it goes through to probity, which judges it as before
    expect(status).toBe(0);
  });

  it('lets a new screen through once DESIGN.md was read whole', () => {
    // Given a session that read DESIGN.md whole
    const entries = [read(path.join(ROOT, 'DESIGN.md'))];

    // When a new screen is about to be written
    const { status } = check('app/new-screen.tsx', entries);

    // Then it goes through to probity
    expect(status).toBe(0);
  });
});
