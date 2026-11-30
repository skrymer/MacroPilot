import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const SCRIPT = path.join(__dirname, 'reference-guards.sh');

/** A Kotlin file shaped like the reference's Maintenance.kt: a guard, and a predicate the result passes through. */
const MAINTENANCE = `package domain

class Maintenance(val kcal: Double) {
    init {
        require(kcal > 0) { "maintenance must be positive" }
    }

    companion object {
        fun learn(intake: Intake, basalMetabolicRateKcal: Double): Maintenance? {
            require(intake.loggedDays > 0)
            val kcal = intake.kcal / intake.loggedDays
            return if (isMeasurable(kcal, basalMetabolicRateKcal)) Maintenance(kcal) else null
        }

        private fun isMeasurable(kcal: Double, basalMetabolicRateKcal: Double): Boolean = kcal >= basalMetabolicRateKcal && kcal > 0

        private fun round(kcal: Double): Double = kcal
    }
}
`;

/** The reference's source as show.sh prints it, stood in for by `cat` over a folder of fixtures. */
const reference = (files: Record<string, string>) => {
  const root = mkdtempSync(path.join(tmpdir(), 'reference-guards-'));
  for (const [name, text] of Object.entries(files)) writeFileSync(path.join(root, name), text);
  return (...paths: string[]) =>
    spawnSync('bash', [SCRIPT, ...paths], {
      cwd: root,
      env: { ...process.env, REF_SHOW: 'cat' },
      encoding: 'utf8',
    });
};

describe('reference-guards.sh', () => {
  it('prints every guard and predicate a result passes through, each with its file and line', () => {
    // Given the reference's Maintenance.kt
    const run = reference({ 'Maintenance.kt': MAINTENANCE });

    // When its guards are asked for
    const { status, stdout } = run('Maintenance.kt');

    // Then the constructor guard, the requires and the predicate are printed, and nothing else
    expect(status).toBe(0);
    expect(stdout.trimEnd().split('\n')).toEqual([
      'Maintenance.kt:4: init {',
      'Maintenance.kt:5: require(kcal > 0) { "maintenance must be positive" }',
      'Maintenance.kt:10: require(intake.loggedDays > 0)',
      'Maintenance.kt:15: private fun isMeasurable(kcal: Double, basalMetabolicRateKcal: Double): Boolean = kcal >= basalMetabolicRateKcal && kcal > 0',
    ]);
  });

  it('reads every file it is given, and a check() too', () => {
    // Given two files, one with a check
    const run = reference({
      'A.kt': 'fun a() {\n    check(ready)\n}\n',
      'B.kt': 'fun b() = 1\n',
    });

    // When both are asked for
    const { stdout } = run('A.kt', 'B.kt');

    // Then the check is printed under its file
    expect(stdout.trimEnd()).toBe('A.kt:2: check(ready)');
  });

  it('fails when a file cannot be read', () => {
    // Given no such file in the reference
    const run = reference({});

    // When it is asked for
    const { status } = run('Missing.kt');

    // Then the script fails rather than print nothing
    expect(status).not.toBe(0);
  });
});
