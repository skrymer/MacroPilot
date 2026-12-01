import { BetterSqliteDatabase } from './BetterSqliteDatabase';
import { listPastGoals, markReached, SqliteGoalStore, writeGoal } from './SqliteGoalStore';
import { withSchema } from './schema';

const GOAL = { setOn: '2026-11-28', startKg: 82.35, targetKg: 75.5, rateKgPerWeek: 0.55 };

describe('SqliteGoalStore', () => {
  it('gives back a Goal as it was set, unrounded, to a store opened again', async () => {
    // Given a Goal set, and a store opened again on the same database
    const db = await withSchema(new BetterSqliteDatabase());
    await writeGoal(db, GOAL);
    const reopened = new SqliteGoalStore(db);

    // When the Goal is read
    const read = await reopened.read();

    // Then it is the one set
    expect(read).toEqual(GOAL);
  });

  it('keeps only the last Goal set, never two', async () => {
    // Given a Goal set, and then another
    const db = await withSchema(new BetterSqliteDatabase());
    await writeGoal(db, GOAL);
    await writeGoal(db, { setOn: '2026-11-29', startKg: 81, targetKg: 72, rateKgPerWeek: 1 });

    // When the Goal is read
    const read = await new SqliteGoalStore(db).read();

    // Then it is the second
    expect(read).toEqual({ setOn: '2026-11-29', startKg: 81, targetKg: 72, rateKgPerWeek: 1 });
  });

  it('gives back the day a Goal was reached, once it is marked', async () => {
    // Given a Goal set, and marked reached on 12 December
    const db = await withSchema(new BetterSqliteDatabase());
    await writeGoal(db, GOAL);
    await markReached(db, '2026-12-12');

    // When the Goal is read
    const read = await new SqliteGoalStore(db).read();

    // Then it carries the day
    expect(read).toEqual({ ...GOAL, reachedOn: '2026-12-12' });
  });

  it('keeps the Goals a new one ended, newest first, its reached day with it', async () => {
    // Given a Goal reached on 12 December, then another set, then a third
    const db = await withSchema(new BetterSqliteDatabase());
    await writeGoal(db, GOAL);
    await markReached(db, '2026-12-12');
    const second = { setOn: '2026-12-13', startKg: 75.4, targetKg: 72, rateKgPerWeek: 0.5 };
    await writeGoal(db, second);
    await writeGoal(db, { setOn: '2026-12-20', startKg: 74, targetKg: 70, rateKgPerWeek: 0.25 });

    // When the past Goals are read
    const past = await listPastGoals(db);

    // Then the two ended, the second first, the first with its reached day
    expect(past).toEqual([second, { ...GOAL, reachedOn: '2026-12-12' }]);
  });

  it('gives the past Goals to a store opened again', async () => {
    // Given a Goal set, then another
    const db = await withSchema(new BetterSqliteDatabase());
    await writeGoal(db, GOAL);
    await writeGoal(db, { setOn: '2026-12-13', startKg: 75.4, targetKg: 72, rateKgPerWeek: 0.5 });

    // When the past Goals are read through a store opened again
    const past = await new SqliteGoalStore(db).listPast();

    // Then the first
    expect(past).toEqual([GOAL]);
  });

  it('has none before one is set', async () => {
    // Given a database no Goal was set in
    const store = new SqliteGoalStore(new BetterSqliteDatabase());

    // When the Goal is read
    const read = await store.read();

    // Then there is none
    expect(read).toBeUndefined();
  });
});
