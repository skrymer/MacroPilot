import type { Goal } from '@/domain/goal';

import type { GoalStore } from './GoalStore';
import { withSchema } from './schema';
import type { SqlDatabase, SqlStatements } from './SqlDatabase';

type Row = {
  set_on: string;
  start_kg: number;
  target_kg: number;
  rate_kg_a_week: number;
  reached_on: string | null;
};

const goalOf = (row: Row): Goal => ({
  setOn: row.set_on,
  startKg: row.start_kg,
  targetKg: row.target_kg,
  rateKgPerWeek: row.rate_kg_a_week,
  ...(row.reached_on !== null && { reachedOn: row.reached_on }),
});

/** The running Goal, or undefined before one is set. */
export async function readGoal(db: SqlStatements): Promise<Goal | undefined> {
  const [row] = await db.getAllAsync<Row>('SELECT * FROM goals WHERE running = 1', []);
  return row === undefined ? undefined : goalOf(row);
}

/** Keeps `goal` as the running one, ending the one before, which is kept. */
export async function writeGoal(
  db: SqlStatements,
  { setOn, startKg, targetKg, rateKgPerWeek }: Goal,
): Promise<void> {
  await db.runAsync('UPDATE goals SET running = 0 WHERE running = 1', []);
  await db.runAsync(
    'INSERT INTO goals (set_on, start_kg, target_kg, rate_kg_a_week, running) VALUES (?, ?, ?, ?, 1)',
    [setOn, startKg, targetKg, rateKgPerWeek],
  );
}

/** Ends the running Goal, if any, which is kept past. */
export async function endGoal(db: SqlStatements): Promise<void> {
  await db.runAsync('UPDATE goals SET running = 0 WHERE running = 1', []);
}

/** Marks the running Goal reached on `day`, as `2026-12-12`. */
export async function markReached(db: SqlStatements, day: string): Promise<void> {
  await db.runAsync('UPDATE goals SET reached_on = ? WHERE running = 1', [day]);
}

/** The Goals a later one ended, newest first. */
export async function listPastGoals(db: SqlStatements): Promise<Goal[]> {
  const rows = await db.getAllAsync<Row>(
    'SELECT * FROM goals WHERE running = 0 ORDER BY id DESC',
    [],
  );
  return rows.map(goalOf);
}

export class SqliteGoalStore implements GoalStore {
  constructor(private readonly db: SqlDatabase) {}

  async read(): Promise<Goal | undefined> {
    return readGoal(await withSchema(this.db));
  }

  async listPast(): Promise<Goal[]> {
    return listPastGoals(await withSchema(this.db));
  }
}
