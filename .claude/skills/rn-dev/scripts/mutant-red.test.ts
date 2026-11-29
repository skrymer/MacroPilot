import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const SCRIPT = path.join(__dirname, 'mutant-red.sh');

/** A checkout holding `src/a.ts` and its test, as the script finds them from the repo's root. */
const checkout = () => {
  const root = mkdtempSync(path.join(tmpdir(), 'mutant-red-'));
  mkdirSync(path.join(root, 'src'));
  mkdirSync(path.join(root, 'tests'));
  writeFileSync(path.join(root, 'src/a.ts'), "export const side = (s: string) => s === 'left';\n");
  writeFileSync(path.join(root, 'src/a.test.ts'), "it('x', () => {});\n");
  return root;
};

const run = (root: string, ...args: string[]) =>
  spawnSync('bash', [SCRIPT, ...args], { cwd: root, encoding: 'utf8' });

describe('mutant-red.sh', () => {
  it('refuses a mutant whose text is not in the source exactly once, and leaves no copy', () => {
    // Given a source without the text to replace
    const root = checkout();

    // When the script is asked to replace it
    const { status, stderr } = run(root, 'src/a.ts', "=== 'right'", 'true', 'src/a.test.ts', 'x');

    // Then it refuses, saying how often the text was found, and nothing is left behind
    expect(status).toBe(1);
    expect(stderr).toContain('found 0 times');
    expect(readdirSync(path.join(root, 'tests'))).toEqual([]);
    expect(existsSync(path.join(root, 'src/zzmutant.test.ts'))).toBe(false);
  });
});
