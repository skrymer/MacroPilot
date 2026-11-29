import type { Goal } from '@/domain/goal';

import type { GoalStore } from './GoalStore';
import { withSchema } from './schema';
import type { SqlDatabase, SqlStatements } from './SqlDatabase';

type Row = { set_on: string; start_kg: number; target_kg: number; rate_kg_a_week: number };

/** The one Goal, or undefined before one is set. */
export async function readGoal(db: SqlStatements): Promise<Goal | undefined> {
  const [row] = await db.getAllAsync<Row>('SELECT * FROM goal WHERE id = 1', []);
  if (row === undefined) return undefined;
  return {
    setOn: row.set_on,
    startKg: row.start_kg,
    targetKg: row.target_kg,
    rateKgPerWeek: row.rate_kg_a_week,
  };
}

/** Keeps `goal` in place of the one before. */
export async function writeGoal(
  db: SqlStatements,
  { setOn, startKg, targetKg, rateKgPerWeek }: Goal,
): Promise<void> {
  await db.runAsync(
    'INSERT OR REPLACE INTO goal (id, set_on, start_kg, target_kg, rate_kg_a_week) VALUES (1, ?, ?, ?, ?)',
    [setOn, startKg, targetKg, rateKgPerWeek],
  );
}

export class SqliteGoalStore implements GoalStore {
  constructor(private readonly db: SqlDatabase) {}

  async read(): Promise<Goal | undefined> {
    return readGoal(await withSchema(this.db));
  }

  async save(goal: Goal): Promise<void> {
    await writeGoal(await withSchema(this.db), goal);
  }
}
