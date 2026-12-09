import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const SCRIPT = path.join(__dirname, 'duplication-gate.mjs');

/** The environment without git's own variables, so the throwaway repo is the one acted on. */
const ISOLATED = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')),
);

/** A clone jscpd reports, between `first` and `second`, each `file:start-end`. */
type Clone = { first: string; second: string; fragment?: string };

/**
 * A repo whose origin/main holds src/a.ts, with `added` written after it on the branch, and a stand-in
 * jscpd that reports `clones` into the folder it is given.
 */
const branch = (added: Record<string, string>, clones: Clone[]) => {
  const root = mkdtempSync(path.join(tmpdir(), 'dup-'));
  const git = (...args: string[]) => spawnSync('git', args, { cwd: root, env: ISOLATED });
  mkdirSync(path.join(root, 'src'));
  writeFileSync(path.join(root, 'src/a.ts'), 'export const a = 1;\n'.repeat(12));
  git('init', '-q');
  git('add', '-A');
  git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'base');
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  for (const [file, text] of Object.entries(added)) writeFileSync(path.join(root, file), text);
  const at = (place: string) => {
    const [name, lines] = place.split(':');
    const [start, end] = lines!.split('-').map(Number);
    return { name, start, end };
  };
  const report = JSON.stringify({
    duplicates: clones.map(({ first, second, fragment = 'const x = 1;' }) => ({
      firstFile: at(first),
      secondFile: at(second),
      fragment,
    })),
  });
  const jscpd = path.join(root, 'jscpd');
  writeFileSync(
    jscpd,
    `#!/usr/bin/env bash\nwhile [ $# -gt 0 ]; do [ "$1" = --output ] && out="$2"; shift; done\nmkdir -p "$out"\ncat >"$out/jscpd-report.json" <<'EOF'\n${report}\nEOF\n`,
  );
  chmodSync(jscpd, 0o755);
  return { root, jscpd };
};

/** Runs the gate on a Write of `file` holding `content`, from `root`, with `jscpd` as its jscpd. */
const gate = (root: string, jscpd: string, file: string, content: string) =>
  spawnSync('node', [SCRIPT], {
    cwd: root,
    env: { ...ISOLATED, JSCPD: jscpd },
    input: JSON.stringify({
      tool_name: 'Write',
      tool_input: { file_path: path.join(root, file), content },
    }),
    encoding: 'utf8',
  });

const NEW_TEST = `it('adds', () => {\n  // Given\n  // When\n  // Then\n});\n`;

describe('duplication-gate.mjs', () => {
  it('refuses a new test while the branch adds source that copies other source, naming the pair', () => {
    // Given a branch that added src/b.ts, twelve of its lines a copy of src/a.ts
    const { root, jscpd } = branch({ 'src/b.ts': 'export const a = 1;\n'.repeat(12) }, [
      { first: 'src/b.ts:1-12', second: 'src/a.ts:1-12' },
    ]);

    // When a new test is about to be written
    const { status, stderr } = gate(root, jscpd, 'src/b.test.ts', NEW_TEST);

    // Then it is refused, naming the pair, file and lines
    expect(status).toBe(2);
    expect(stderr).toContain('src/b.ts:1-12');
    expect(stderr).toContain('src/a.ts:1-12');
  });

  it('lets through a new test when the only copy lies in source origin/main already had', () => {
    // Given a copy within src/a.ts, which the branch never touched
    const { root, jscpd } = branch({}, [{ first: 'src/a.ts:1-6', second: 'src/a.ts:7-12' }]);

    // When a new test is about to be written
    const { status } = gate(root, jscpd, 'src/a.test.ts', NEW_TEST);

    // Then it goes through: the gate holds the branch to its own copies
    expect(status).toBe(0);
  });

  it('refuses a new test over a copy the branch committed, not only one it left untracked', () => {
    // Given a branch that committed src/b.ts, a copy of src/a.ts
    const { root, jscpd } = branch({ 'src/b.ts': 'export const a = 1;\n'.repeat(12) }, [
      { first: 'src/b.ts:1-12', second: 'src/a.ts:1-12' },
    ]);
    const git = (...args: string[]) => spawnSync('git', args, { cwd: root, env: ISOLATED });
    git('add', 'src/b.ts');
    git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'b');

    // When a new test is about to be written
    const { status } = gate(root, jscpd, 'src/b.test.ts', NEW_TEST);

    // Then it is refused
    expect(status).toBe(2);
  });

  it('refuses a copy jscpd names by absolute path, as it does when asked for --absolute', () => {
    // Given a branch with a copy, which jscpd reports by each file's absolute path
    const { root, jscpd } = branch({ 'src/b.ts': 'export const a = 1;\n'.repeat(12) }, []);
    const named = (file: string) => ({ name: path.join(root, file), start: 1, end: 12 });
    writeFileSync(
      jscpd,
      `#!/usr/bin/env bash\nwhile [ $# -gt 0 ]; do [ "$1" = --output ] && out="$2"; shift; done\nmkdir -p "$out"\necho '${JSON.stringify({ duplicates: [{ firstFile: named('src/b.ts'), secondFile: named('src/a.ts'), fragment: 'const x = 1;' }] })}' >"$out/jscpd-report.json"\n`,
    );

    // When a new test is about to be written
    const { status, stderr } = gate(root, jscpd, 'src/b.test.ts', NEW_TEST);

    // Then it is refused, the pair named from the checkout's top
    expect(status).toBe(2);
    expect(stderr).toContain('src/b.ts:1-12');
  });

  it('passes over an untracked link to a folder, as a worktree’s node_modules is', () => {
    // Given a branch with a copy, and an untracked link to a folder at its top
    const { root, jscpd } = branch({ 'src/b.ts': 'export const a = 1;\n'.repeat(12) }, [
      { first: 'src/b.ts:1-12', second: 'src/a.ts:1-12' },
    ]);
    symlinkSync(tmpdir(), path.join(root, 'node_modules'));

    // When a new test is about to be written
    const { status } = gate(root, jscpd, 'src/b.test.ts', NEW_TEST);

    // Then the copy is still found, and refused, rather than the gate failing on the link
    expect(status).toBe(2);
  });

  it('lets through a copy made only of imports, comments and directives', () => {
    // Given a branch whose only copy is a block of imports and a comment, as two screens share
    const imports = [
      `'use client';`,
      `import { View } from 'react-native';`,
      `// The page's root.`,
      `import { Button } from '@/components/Button';`,
    ].join('\n');
    const { root, jscpd } = branch({ 'src/b.ts': `${imports}\n` }, [
      { first: 'src/b.ts:1-4', second: 'src/a.ts:1-4', fragment: imports },
    ]);

    // When a new test is about to be written
    const { status } = gate(root, jscpd, 'src/b.test.ts', NEW_TEST);

    // Then it goes through: such a copy has nothing to fold
    expect(status).toBe(0);
  });

  it('lets through a copy of imports and one line of code, and refuses one with two', () => {
    // Given two branches whose copy is a block of imports and then one, or two, lines of code
    const imports = [
      `import { View } from 'react-native';`,
      `import { Button } from '@/components/Button';`,
    ].join('\n');
    const copyOf = (code: string) => {
      const fragment = `${imports}\n${code}`;
      return branch({ 'src/b.ts': `${fragment}\n` }, [
        { first: 'src/b.ts:1-4', second: 'src/a.ts:1-4', fragment },
      ]);
    };
    const one = copyOf(`export default function Page() {`);
    const two = copyOf(`export default function Page() {\n  const [name, setName] = useState('');`);

    // When a new test is about to be written on each
    const passed = gate(one.root, one.jscpd, 'src/b.test.ts', NEW_TEST);
    const refused = gate(two.root, two.jscpd, 'src/b.test.ts', NEW_TEST);

    // Then the import block's one trailing line goes through (#394, #395), and two lines are a copy
    expect(passed.status).toBe(0);
    expect(refused.status).toBe(2);
  });

  it('stands aside, saying so, when jscpd cannot run', () => {
    // Given a branch with a copy, and a jscpd that fails (not in npx's cache, say)
    const { root } = branch({ 'src/b.ts': 'export const a = 1;\n'.repeat(12) }, []);

    // When a new test is about to be written
    const { status, stderr } = gate(root, 'false', 'src/b.test.ts', NEW_TEST);

    // Then it goes through, and says the gate was skipped
    expect(status).toBe(0);
    expect(stderr).toContain('duplication-gate skipped');
  });

  it('lets through a write to a test that adds no test, copy or not', () => {
    // Given the same copy, and a test file already holding one test
    const { root, jscpd } = branch(
      { 'src/b.ts': 'export const a = 1;\n'.repeat(12), 'src/b.test.ts': NEW_TEST },
      [{ first: 'src/b.ts:1-12', second: 'src/a.ts:1-12' }],
    );

    // When the test file is written again with its one test reworded
    const { status } = gate(root, jscpd, 'src/b.test.ts', NEW_TEST.replace('adds', 'sums'));

    // Then it goes through: only a new test waits for the copy to go
    expect(status).toBe(0);
  });
});
