import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const SCRIPT = path.join(__dirname, 'preflight.sh');

/** A checkout to run from, a PATH whose `ps` prints `processes`, and a meminfo of `availableKb`. */
const stage = (processes: (checkout: string) => string, availableKb = 20_000_000) => {
  const root = mkdtempSync(path.join(tmpdir(), 'preflight-'));
  const checkout = path.join(root, 'checkout');
  const bin = path.join(root, 'bin');
  mkdirSync(checkout);
  mkdirSync(bin);
  writeFileSync(
    path.join(bin, 'ps'),
    `#!/usr/bin/env bash\ncat <<'EOF'\n${processes(checkout)}\nEOF\n`,
  );
  chmodSync(path.join(bin, 'ps'), 0o755);
  const meminfo = path.join(root, 'meminfo');
  writeFileSync(meminfo, `MemAvailable: ${availableKb} kB\n`);
  const { status, stdout, stderr } = spawnSync(SCRIPT, [], {
    cwd: checkout,
    env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, MEMINFO: meminfo },
    encoding: 'utf8',
  });
  return { status, output: stdout + stderr };
};

describe('preflight.sh', () => {
  it('refuses a mutation run while this checkout’s Metro is up, naming it', () => {
    // Given this checkout's Metro running, started hours ago
    const processes = (checkout: string) =>
      `  PID ARGS\n 3303893 node ${checkout}/node_modules/.bin/expo start --dev-client --lan --port 8081`;

    // When a mutation run is about to start
    const { status, output } = stage(processes);

    // Then it is refused, and the Metro named by its pid
    expect(status).toBe(1);
    expect(output).toContain('3303893');
  });

  it('lets a run go while only another checkout’s Metro is up, with memory to spare', () => {
    // Given another checkout's Metro, not this one's, and 20 GiB free
    const processes = () =>
      '  PID ARGS\n 4100 node /elsewhere/node_modules/.bin/expo start --dev-client --port 8082';

    // When a mutation run is about to start
    const { status } = stage(processes);

    // Then it goes ahead
    expect(status).toBe(0);
  });

  it('refuses a run with less than 6 GiB to spare, two workers’ worth and room', () => {
    // Given no Metro, and 5 GiB free
    const processes = () => '  PID ARGS';

    // When a mutation run is about to start
    const { status, output } = stage(processes, 5_242_880);

    // Then it is refused, for memory
    expect(status).toBe(1);
    expect(output).toContain('memory');
  });
});
