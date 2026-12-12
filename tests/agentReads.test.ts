import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

/** The agent definitions; AGENTS_DIR points elsewhere to show this test's red on an older copy. */
const AGENTS = process.env.AGENTS_DIR ?? path.join(__dirname, '..', '.claude', 'agents');

describe('agent definitions', () => {
  it('tell every agent with Bash to read files with Read, never cat, which the guard refuses', () => {
    // Given each agent definition whose tools include Bash
    const withBash = readdirSync(AGENTS)
      .filter((file) => file.endsWith('.md'))
      .filter((file) => /^tools:.*\bBash\b/m.test(readFileSync(path.join(AGENTS, file), 'utf8')));

    // When their bodies are read
    const silent = withBash.filter(
      (file) => !readFileSync(path.join(AGENTS, file), 'utf8').includes('never `cat`'),
    );

    // Then each says so (on #491 the break-it tester lost a turn to the refusal, as check-adrs' agent had on #489 and #492)
    expect(withBash.length).toBeGreaterThan(0);
    expect(silent).toEqual([]);
  });
});
