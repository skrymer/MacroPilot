import { spawnSync } from 'node:child_process';
import path from 'node:path';

const SCRIPT = path.join(__dirname, 'undefined-names.mjs');
const ROOT = path.join(__dirname, '../..');

/** Runs the check on a tool call, as probity.sh hands it one, from this checkout. */
const check = (tool: string, input: Record<string, unknown>) =>
  spawnSync('node', [SCRIPT], {
    cwd: ROOT,
    input: JSON.stringify({ tool_name: tool, tool_input: input }),
    encoding: 'utf8',
  });

describe('undefined-names.mjs', () => {
  it('refuses a write whose component is used before it is imported, as on #285 and #286', () => {
    // Given a new screen drawing TagChips, with no import of it
    const content = `export default function X() {\n  return <TagChips tags={[]} />;\n}\n`;

    // When it is checked before it is written
    const { status, stderr } = check('Write', { file_path: path.join(ROOT, 'app/x.tsx'), content });

    // Then it is refused, naming TagChips and saying to send the import first
    expect(status).toBe(2);
    expect(stderr).toContain('TagChips');
    expect(stderr).toContain('import');
  });

  it.each([
    [
      'a component it imports',
      'app/x.tsx',
      `import { Text } from '@/components/Text';\n\nexport default function X() {\n  return <Text>x</Text>;\n}\n`,
    ],
    ['a test, written before its module', 'app/x.test.tsx', `import X from './x';\n\nX;\n`],
  ])('lets through %s', (_, file, content) => {
    // Given a write that uses only what it imports, or a test
    const input = { file_path: path.join(ROOT, file), content };

    // When it is checked
    const { status } = check('Write', input);

    // Then it goes through to probity
    expect(status).toBe(0);
  });
});
