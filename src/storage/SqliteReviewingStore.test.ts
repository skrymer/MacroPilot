import { BetterSqliteDatabase } from './BetterSqliteDatabase';
import { SqliteGoalStore } from './SqliteGoalStore';
import { SqliteProfileStore } from './SqliteProfileStore';
import { SqliteReviewingStore } from './SqliteReviewingStore';
import { SqliteReviewStore } from './SqliteReviewStore';
import { SqliteWeighInStore } from './SqliteWeighInStore';

const PROFILE = { sex: 'male', born: '1996-11-28', heightCm: 181, countsCalories: true } as const;
const GOAL = { setOn: '2026-11-28', startKg: 82, targetKg: 75, rateKgPerWeek: 0.5 };

/** A phone whose Setup is complete: a profile, a weigh-in of 82 kg, and the review it made. */
const setUp = async () => {
  const db = new BetterSqliteDatabase();
  await new SqliteProfileStore(db).save(PROFILE);
  await new SqliteWeighInStore(db).save({ day: '2026-11-28', kg: 82 });
  await new SqliteReviewStore(db).save({
    day: '2026-11-28',
    trendKg: 82,
    maintenanceKcal: 2528.5,
    budgetKcal: 2528.5,
    proteinFloorG: 164,
  });
  return db;
};

describe('SqliteReviewingStore', () => {
  it('keeps a Goal and runs today’s review with it, the budget its deficit under maintenance', async () => {
    // Given Setup complete, with today's review at a maintenance of 2528.5 kcal
    const db = await setUp();

    // When a Goal of 0.5 kg a week is set
    await new SqliteReviewingStore(db).saveGoal(GOAL);

    // Then the Goal is kept, and today's review, re-seeded from the Profile at 2528.75 kcal (ADR
    // 0012), takes its 550 kcal
    expect(await new SqliteGoalStore(db).read()).toEqual(GOAL);
    expect((await new SqliteReviewStore(db).list()).map(({ budgetKcal }) => budgetKcal)).toEqual([
      2528.75 - 550,
    ]);
  });

  it('keeps neither when the review cannot be written, rejecting with its fault', async () => {
    // Given Setup complete, and a reviews table that refuses a new row
    const db = await setUp();
    const before = await new SqliteReviewStore(db).list();
    await db.execAsync(
      "CREATE TRIGGER refuse BEFORE INSERT ON reviews BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    );

    // When a Goal is set
    const saving = new SqliteReviewingStore(db).saveGoal(GOAL);

    // Then it fails with that fault, and neither the Goal nor a new review is kept
    await expect(saving).rejects.toThrow('refused');
    expect(await new SqliteGoalStore(db).read()).toBeUndefined();
    expect(await new SqliteReviewStore(db).list()).toEqual(before);
  });

  it('sets a Goal after one that failed, and overlapping ones both run, the later standing', async () => {
    // Given a Goal that failed on a refused review, and the refusal since dropped
    const db = await setUp();
    const store = new SqliteReviewingStore(db);
    await db.execAsync(
      "CREATE TRIGGER refuse BEFORE INSERT ON reviews BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    );
    await store.saveGoal(GOAL).catch(() => {});
    await db.execAsync('DROP TRIGGER refuse');

    // When two Goals are set at once, 0.5 then 0.25 kg a week
    await Promise.all([store.saveGoal(GOAL), store.saveGoal({ ...GOAL, rateKgPerWeek: 0.25 })]);

    // Then the later is kept, and today's review takes its 275 kcal
    expect((await new SqliteGoalStore(db).read())?.rateKgPerWeek).toBe(0.25);
    expect((await new SqliteReviewStore(db).list()).map(({ budgetKcal }) => budgetKcal)).toEqual([
      2528.75 - 275,
    ]);
  });

  it('keeps a weigh-in replacing today’s, and runs today’s review again from it', async () => {
    // Given Setup complete, weighed at 82 kg today
    const db = await setUp();

    // When today's weigh-in is saved again at 90 kg
    await new SqliteReviewingStore(db).saveWeighIn({ day: '2026-11-28', kg: 90 });

    // Then it is kept, and today's review is re-seeded at 90 kg: 2640.75 kcal
    expect(await new SqliteWeighInStore(db).list()).toEqual([{ day: '2026-11-28', kg: 90 }]);
    expect((await new SqliteReviewStore(db).list()).map(({ budgetKcal }) => budgetKcal)).toEqual([
      2640.75,
    ]);
  });

  it('keeps neither weigh-in nor review when the review cannot be written', async () => {
    // Given Setup complete at 82 kg, and a reviews table that refuses a new row
    const db = await setUp();
    const before = await new SqliteReviewStore(db).list();
    await db.execAsync(
      "CREATE TRIGGER refuse BEFORE INSERT ON reviews BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    );

    // When today's weigh-in is saved again at 90 kg
    const saving = new SqliteReviewingStore(db).saveWeighIn({ day: '2026-11-28', kg: 90 });

    // Then it fails with that fault, and 82 kg and its review stand
    await expect(saving).rejects.toThrow('refused');
    expect(await new SqliteWeighInStore(db).list()).toEqual([{ day: '2026-11-28', kg: 82 }]);
    expect(await new SqliteReviewStore(db).list()).toEqual(before);
  });

  it('keeps details that complete Setup, and runs the first review with them', async () => {
    // Given a weigh-in of 82 kg, and no details yet
    const db = new BetterSqliteDatabase();
    await new SqliteWeighInStore(db).save({ day: '2026-11-28', kg: 82 });

    // When the details are saved on 28 November 2026
    await new SqliteReviewingStore(db).saveProfile(PROFILE, '2026-11-28');

    // Then they are kept, and the first review is set from them: 2528.75 kcal
    expect(await new SqliteProfileStore(db).read()).toEqual(PROFILE);
    expect((await new SqliteReviewStore(db).list()).map(({ budgetKcal }) => budgetKcal)).toEqual([
      2528.75,
    ]);
  });

  it('keeps neither details nor review when the review cannot be written', async () => {
    // Given a weigh-in, no details, and a reviews table that refuses a new row
    const db = new BetterSqliteDatabase();
    await new SqliteWeighInStore(db).save({ day: '2026-11-28', kg: 82 });
    await db.execAsync(
      "CREATE TRIGGER refuse BEFORE INSERT ON reviews BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    );

    // When the details are saved
    const saving = new SqliteReviewingStore(db).saveProfile(PROFILE, '2026-11-28');

    // Then it fails with that fault, and no details and no review are kept
    await expect(saving).rejects.toThrow('refused');
    expect(await new SqliteProfileStore(db).read()).toBeUndefined();
    expect(await new SqliteReviewStore(db).list()).toEqual([]);
  });
});
