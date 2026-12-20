import { estimatedEntry } from '@/domain/entry';

import { BetterSqliteDatabase } from './BetterSqliteDatabase';
import { SqliteEntryStore } from './SqliteEntryStore';
import { listPastGoals, markReached, SqliteGoalStore, writeGoal } from './SqliteGoalStore';
import { SqliteProfileStore, writeProfile } from './SqliteProfileStore';
import { SqliteReviewingStore } from './SqliteReviewingStore';
import { SqliteReviewStore, writeReview } from './SqliteReviewStore';
import { SqliteWeighInStore, writeWeighIn } from './SqliteWeighInStore';
import { withSchema } from './schema';

const PROFILE = { sex: 'male', born: '1996-11-28', heightCm: 181 } as const;
const GOAL = { setOn: '2026-11-28', startKg: 82, targetKg: 75, rateKgPerWeek: 0.5 };

/** A phone whose Setup is complete: a profile, a weigh-in of 82 kg, and the review it made. */
const setUp = async () => {
  const db = await withSchema(new BetterSqliteDatabase());
  await writeProfile(db, PROFILE);
  await writeWeighIn(db, { day: '2026-11-28', kg: 82 });
  await writeReview(db, {
    day: '2026-11-28',
    basis: 'seed',
    trendKg: 82,
    maintenanceKcal: 2528.5,
    budgetKcal: 2528.5,
    proteinFloorG: 164,
  });
  return db;
};

/** Setup complete at 82 kg on the 28th, a typo of 72 kg on the 29th, and the 29th's review on 81 kg. */
const withATypoReviewedToday = async () => {
  const db = await setUp();
  await writeWeighIn(db, { day: '2026-11-29', kg: 72 });
  await writeReview(db, {
    day: '2026-11-29',
    basis: 'seed',
    trendKg: 81,
    maintenanceKcal: 2510,
    budgetKcal: 2510,
    proteinFloorG: 162,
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
    await new SqliteReviewingStore(db).saveWeighIn({ day: '2026-11-28', kg: 90 }, '2026-11-28');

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
    const saving = new SqliteReviewingStore(db).saveWeighIn(
      { day: '2026-11-28', kg: 90 },
      '2026-11-28',
    );

    // Then it fails with that fault, and 82 kg and its review stand
    await expect(saving).rejects.toThrow('refused');
    expect(await new SqliteWeighInStore(db).list()).toEqual([{ day: '2026-11-28', kg: 82 }]);
    expect(await new SqliteReviewStore(db).list()).toEqual(before);
  });

  it('keeps details that complete Setup, and runs the first review with them', async () => {
    // Given a weigh-in of 82 kg, and no details yet
    const db = await withSchema(new BetterSqliteDatabase());
    await writeWeighIn(db, { day: '2026-11-28', kg: 82 });

    // When the details are saved on 28 November 2026
    await new SqliteReviewingStore(db).saveProfile(PROFILE, '2026-11-28');

    // Then they are kept, and the first review is set from them: 2528.75 kcal
    expect(await new SqliteProfileStore(db).read()).toEqual(PROFILE);
    expect((await new SqliteReviewStore(db).list()).map(({ budgetKcal }) => budgetKcal)).toEqual([
      2528.75,
    ]);
  });

  it('keeps changed details and runs no review, a change of details being none (ADR 0012)', async () => {
    // Given Setup complete, with today's review
    const db = await setUp();
    const before = await new SqliteReviewStore(db).list();

    // When the details are changed to 150 cm
    await new SqliteReviewingStore(db).saveProfile({ ...PROFILE, heightCm: 150 }, '2026-11-28');

    // Then they are kept, and the review stands as it was
    expect((await new SqliteProfileStore(db).read())?.heightCm).toBe(150);
    expect(await new SqliteReviewStore(db).list()).toEqual(before);
  });

  it('keeps a weigh-in on a new day and runs no review, only today’s replaced running one', async () => {
    // Given Setup complete on the 28th, with that day's review
    const db = await setUp();
    const before = await new SqliteReviewStore(db).list();

    // When a weigh-in of 90 kg is saved for the 29th
    await new SqliteReviewingStore(db).saveWeighIn({ day: '2026-11-29', kg: 90 }, '2026-11-29');

    // Then it is kept, and the review stands as it was
    expect((await new SqliteWeighInStore(db).list()).map(({ day }) => day)).toEqual([
      '2026-11-28',
      '2026-11-29',
    ]);
    expect(await new SqliteReviewStore(db).list()).toEqual(before);
  });

  it('runs today’s review on a first weigh-in when the review standing was held for no weigh-in', async () => {
    // Given Setup complete on the 28th, and a review on 5 December held for no weigh-in
    const db = await setUp();
    await writeReview(db, {
      day: '2026-12-05',
      basis: 'held',
      heldReason: 'no weigh-in',
      trendKg: 82,
      maintenanceKcal: 2528.5,
      budgetKcal: 2528.5,
      proteinFloorG: 164,
    });

    // When the first weigh-in of 6 December is saved, at 80 kg
    await new SqliteReviewingStore(db).saveWeighIn({ day: '2026-12-06', kg: 80 }, '2026-12-06');

    // Then a review dated that day is run, from a trend moved toward 80 kg
    const latest = (await new SqliteReviewStore(db).list()).at(-1);
    expect(latest?.day).toBe('2026-12-06');
    expect(latest?.trendKg).toBeLessThan(82);
  });

  it('runs today’s review again when today’s weigh-in is replaced, an earlier day weighed too', async () => {
    // Given Setup complete on the 28th, and a weigh-in on the 27th as well
    const db = await setUp();
    await writeWeighIn(db, { day: '2026-11-27', kg: 82 });

    // When today's weigh-in is saved again at 90 kg
    await new SqliteReviewingStore(db).saveWeighIn({ day: '2026-11-28', kg: 90 }, '2026-11-28');

    // Then today's review is run again, from a trend moved toward 90 kg
    const [today] = await new SqliteReviewStore(db).list();
    expect(today?.trendKg).toBeGreaterThan(82);
  });

  it('runs today’s review again on a new weigh-in for today where a review is dated today', async () => {
    // Given Setup complete at 82 kg on the 28th with that day's review, and the 28th's weigh-in since
    // deleted beside 80 kg on the 27th
    const db = await setUp();
    await writeWeighIn(db, { day: '2026-11-27', kg: 80 });
    const store = new SqliteReviewingStore(db);
    await store.removeWeighIn('2026-11-28', '2026-11-28');

    // When, on the 28th, 75 kg is saved for the 28th
    await store.saveWeighIn({ day: '2026-11-28', kg: 75 }, '2026-11-28');

    // Then the 28th's review stands on the trend with it: 80 moved a tenth of the way to 75, 79.5 kg
    const reviews = await new SqliteReviewStore(db).list();
    expect(reviews.find((review) => review.day === '2026-11-28')?.trendKg).toBeCloseTo(79.5, 9);
  });

  it('keeps neither details nor review when the review cannot be written', async () => {
    // Given a weigh-in, no details, and a reviews table that refuses a new row
    const db = await withSchema(new BetterSqliteDatabase());
    await writeWeighIn(db, { day: '2026-11-28', kg: 82 });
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

  it('runs a review by hand dated today, after the one standing', async () => {
    // Given Setup complete on the 28th, with that day's review
    const db = await setUp();

    // When a review is run by hand on 5 December
    await new SqliteReviewingStore(db).runReviewByHand('2026-12-05');

    // Then both reviews are kept, the new one dated that day
    expect((await new SqliteReviewStore(db).list()).map(({ day }) => day)).toEqual([
      '2026-11-28',
      '2026-12-05',
    ]);
  });

  it('catches up with a review dated today once the latest is a week old', async () => {
    // Given Setup complete on the 28th, with that day's review
    const db = await setUp();

    // When the app is used on 5 December
    await new SqliteReviewingStore(db).catchUp('2026-12-05');

    // Then a review dated that day is kept after the 28th's
    expect((await new SqliteReviewStore(db).list()).map(({ day }) => day)).toEqual([
      '2026-11-28',
      '2026-12-05',
    ]);
  });

  it('runs a review by hand that learns from the window’s entries', async () => {
    // Given the 28th's review and weigh-in, 81 kg on 12 December, and 2000 kcal on ten days between
    const db = await setUp();
    await writeWeighIn(db, { day: '2026-12-12', kg: 81 });
    const entries = new SqliteEntryStore(db);
    for (const day of ['11-28', '11-29', '11-30', '12-01', '12-02', '12-03', '12-04', '12-05']) {
      await entries.add(estimatedEntry({ label: 'Lunch', calories: 2000 }, `2026-${day}`));
    }
    for (const day of ['12-06', '12-07']) {
      await entries.add(estimatedEntry({ label: 'Lunch', calories: 2000 }, `2026-${day}`));
    }

    // When a review is run by hand on 12 December
    await new SqliteReviewingStore(db).runReviewByHand('2026-12-12');

    // Then its maintenance is learnt from them
    const reviews = await new SqliteReviewStore(db).list();
    expect(reviews.find(({ day }) => day === '2026-12-12')?.basis).toBe('adaptive');
  });

  it('removes no review dated after the day a review is run for', async () => {
    // Given the 28th's review, a weigh-in on the 21st, and the clock set back to the 25th
    const db = await setUp();
    await writeWeighIn(db, { day: '2026-11-21', kg: 83 });

    // When a review is run by hand on the 25th
    await new SqliteReviewingStore(db).runReviewByHand('2026-11-25');

    // Then the 25th's is kept beside the 28th's, which stands
    expect((await new SqliteReviewStore(db).list()).map(({ day }) => day)).toEqual([
      '2026-11-25',
      '2026-11-28',
    ]);
  });

  it('keeps no review run by hand when its first statement fails, rejecting with its fault', async () => {
    // Given the 28th's review, and reviews that refuse a new row
    const db = await setUp();
    const before = await new SqliteReviewStore(db).list();
    await db.execAsync(
      "CREATE TRIGGER refuse BEFORE INSERT ON reviews BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    );

    // When a review is run by hand on 5 December
    const running = new SqliteReviewingStore(db).runReviewByHand('2026-12-05');

    // Then it fails with that fault, and the reviews are as they were
    await expect(running).rejects.toThrow('refused');
    expect(await new SqliteReviewStore(db).list()).toEqual(before);
  });

  it('runs reviews by hand after one that failed, and overlapping ones both run', async () => {
    // Given a review by hand that failed on a refused row, and the refusal since dropped
    const db = await setUp();
    const store = new SqliteReviewingStore(db);
    await db.execAsync(
      "CREATE TRIGGER refuse BEFORE INSERT ON reviews BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    );
    await store.runReviewByHand('2026-12-05').catch(() => {});
    await db.execAsync('DROP TRIGGER refuse');

    // When reviews are run by hand on 5 and 12 December at once
    await Promise.all([store.runReviewByHand('2026-12-05'), store.runReviewByHand('2026-12-12')]);

    // Then both are kept after the 28th's
    expect((await new SqliteReviewStore(db).list()).map(({ day }) => day)).toEqual([
      '2026-11-28',
      '2026-12-05',
      '2026-12-12',
    ]);
  });

  it('ends the Goal on a switch to maintenance, kept past, and runs today’s review at maintenance', async () => {
    // Given Setup complete, and a Goal set today taking 550 kcal off the budget
    const db = await setUp();
    const store = new SqliteReviewingStore(db);
    await store.saveGoal(GOAL);

    // When the user switches to maintenance today
    await store.switchToMaintenance('2026-11-28');

    // Then no Goal runs, the one there was is past, and today's budget is maintenance again
    expect(await new SqliteGoalStore(db).read()).toBeUndefined();
    expect(await listPastGoals(db)).toEqual([GOAL]);
    expect((await new SqliteReviewStore(db).list()).map(({ budgetKcal }) => budgetKcal)).toEqual([
      2528.75,
    ]);
  });

  it('keeps the Goal running and the review as it was when the switch’s review cannot be written', async () => {
    // Given a Goal set today, and a reviews table that refuses a new row from now on
    const db = await setUp();
    const store = new SqliteReviewingStore(db);
    await store.saveGoal(GOAL);
    const before = await new SqliteReviewStore(db).list();
    await db.execAsync(
      "CREATE TRIGGER refuse BEFORE INSERT ON reviews BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    );

    // When the user switches to maintenance
    const switching = store.switchToMaintenance('2026-11-28');

    // Then it fails with that fault, the Goal still runs, none is past, and the review stands
    await expect(switching).rejects.toThrow('refused');
    expect(await new SqliteGoalStore(db).read()).toEqual(GOAL);
    expect(await listPastGoals(db)).toEqual([]);
    expect(await new SqliteReviewStore(db).list()).toEqual(before);
  });

  it('switches after a switch that failed, and overlapping switches end the one Goal once', async () => {
    // Given a Goal set today, a switch that failed on a refused review, and the refusal since dropped
    const db = await setUp();
    const store = new SqliteReviewingStore(db);
    await store.saveGoal(GOAL);
    await db.execAsync(
      "CREATE TRIGGER refuse BEFORE INSERT ON reviews BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    );
    await store.switchToMaintenance('2026-11-28').catch(() => {});
    await db.execAsync('DROP TRIGGER refuse');

    // When two switches are pressed at once
    await Promise.all([
      store.switchToMaintenance('2026-11-28'),
      store.switchToMaintenance('2026-11-28'),
    ]);

    // Then the Goal is past once, and today's budget is maintenance
    expect(await listPastGoals(db)).toEqual([GOAL]);
    expect((await new SqliteReviewStore(db).list()).map(({ budgetKcal }) => budgetKcal)).toEqual([
      2528.75,
    ]);
  });

  it('keeps the Goal and the review as they were when ending the Goal fails, with its fault', async () => {
    // Given a Goal set today, and a goals table that refuses a change from now on
    const db = await setUp();
    const store = new SqliteReviewingStore(db);
    await store.saveGoal(GOAL);
    const before = await new SqliteReviewStore(db).list();
    await db.execAsync(
      "CREATE TRIGGER refuse BEFORE UPDATE ON goals BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    );

    // When the user switches to maintenance
    const switching = store.switchToMaintenance('2026-11-28');

    // Then it fails with that fault, the Goal still runs, and no review was run again
    await expect(switching).rejects.toThrow('refused');
    expect(await new SqliteGoalStore(db).read()).toEqual(GOAL);
    expect(await new SqliteReviewStore(db).list()).toEqual(before);
  });

  it('keeps no weigh-in and runs no review when the weigh-in cannot be written, rejecting with its fault', async () => {
    // Given Setup complete at 82 kg on the 28th, and a weigh-ins table that refuses a row
    const db = await setUp();
    const before = await new SqliteReviewStore(db).list();
    await db.execAsync(
      "CREATE TRIGGER refuse BEFORE INSERT ON weigh_ins BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    );

    // When 81 kg is saved for the 27th, on the 28th
    const saving = new SqliteReviewingStore(db).saveWeighIn(
      { day: '2026-11-27', kg: 81 },
      '2026-11-28',
    );

    // Then it fails with that fault, and 82 kg and its review stand
    await expect(saving).rejects.toThrow('refused');
    expect(await new SqliteWeighInStore(db).list()).toEqual([{ day: '2026-11-28', kg: 82 }]);
    expect(await new SqliteReviewStore(db).list()).toEqual(before);
  });

  it('keeps no weigh-in and runs no review when the Goal cannot be marked reached, rejecting with its fault', async () => {
    // Given Setup complete at 82 kg, a Goal for 81.95 kg, and a goals table that refuses a change
    const db = await setUp();
    await writeGoal(db, { ...GOAL, targetKg: 81.95 });
    const before = await new SqliteReviewStore(db).list();
    await db.execAsync(
      "CREATE TRIGGER refuse BEFORE UPDATE ON goals BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    );

    // When 81 kg is saved for the 29th, a trend of 81.9 kg that reaches it
    const saving = new SqliteReviewingStore(db).saveWeighIn(
      { day: '2026-11-29', kg: 81 },
      '2026-11-29',
    );

    // Then it fails with that fault, the Goal is not reached, and 82 kg and its review stand
    await expect(saving).rejects.toThrow('refused');
    expect((await new SqliteGoalStore(db).read())?.reachedOn).toBeUndefined();
    expect(await new SqliteWeighInStore(db).list()).toEqual([{ day: '2026-11-28', kg: 82 }]);
    expect(await new SqliteReviewStore(db).list()).toEqual(before);
  });

  it('marks no Goal reached and keeps no weigh-in when the reaching save’s review cannot be written', async () => {
    // Given Setup complete at 82 kg, a Goal for 81.95 kg, and a reviews table that refuses a new row
    const db = await setUp();
    await writeGoal(db, { ...GOAL, targetKg: 81.95 });
    const weighIns = await new SqliteWeighInStore(db).list();
    await db.execAsync(
      "CREATE TRIGGER refuse BEFORE INSERT ON reviews BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    );

    // When today's 82 kg is replaced with 81 kg, which would reach it and runs today's review again
    const saving = new SqliteReviewingStore(db).saveWeighIn(
      { day: '2026-11-28', kg: 81 },
      '2026-11-28',
    );

    // Then it fails with that fault, the Goal is not reached, and the weigh-ins are as they were
    await expect(saving).rejects.toThrow('refused');
    expect((await new SqliteGoalStore(db).read())?.reachedOn).toBeUndefined();
    expect(await new SqliteWeighInStore(db).list()).toEqual(weighIns);
  });

  it('clears a Goal reached today once today’s weigh-in is fixed back above its target', async () => {
    // Given Setup complete at 82 kg, and a Goal for 81.95 kg reached today by 71 kg, a typo for 82
    const db = await setUp();
    await writeGoal(db, { ...GOAL, targetKg: 81.95 });
    const store = new SqliteReviewingStore(db);
    await store.saveWeighIn({ day: '2026-11-28', kg: 71 }, '2026-11-28');

    // When today's weigh-in is fixed to 82 kg
    await store.saveWeighIn({ day: '2026-11-28', kg: 82 }, '2026-11-28');

    // Then the Goal is no longer reached
    expect((await new SqliteGoalStore(db).read())?.reachedOn).toBeUndefined();
  });

  it('marks the running Goal reached on the day a weigh-in brings the trend to its target', async () => {
    // Given Setup complete at 82 kg, and a Goal for 81.95 kg
    const db = await setUp();
    await writeGoal(db, { ...GOAL, targetKg: 81.95 });

    // When 81 kg is saved for the 29th: a trend of 81.9 kg
    await new SqliteReviewingStore(db).saveWeighIn({ day: '2026-11-29', kg: 81 }, '2026-11-29');

    // Then the Goal is reached on the 29th
    expect((await new SqliteGoalStore(db).read())?.reachedOn).toBe('2026-11-29');
  });

  it('runs no review dated before today when a past day’s weigh-in is corrected', async () => {
    // Given Setup complete on the 28th with that day's review, and 82 kg on the 29th
    const db = await setUp();
    await writeWeighIn(db, { day: '2026-11-29', kg: 82 });
    const before = await new SqliteReviewStore(db).list();

    // When, on 1 December, the 29th is corrected to 90 kg
    await new SqliteReviewingStore(db).saveWeighIn({ day: '2026-11-29', kg: 90 }, '2026-12-01');

    // Then it is kept, and the reviews stand as they were: none dated the 29th
    expect(await new SqliteWeighInStore(db).list()).toContainEqual({ day: '2026-11-29', kg: 90 });
    expect(await new SqliteReviewStore(db).list()).toEqual(before);
  });

  it('marks the Goal reached today, not on the weigh-in’s day, when a past weigh-in reaches it', async () => {
    // Given Setup complete at 82 kg on the 28th, and a Goal for 81.95 kg
    const db = await setUp();
    await writeGoal(db, { ...GOAL, targetKg: 81.95 });

    // When, on 1 December, 81 kg is added for the 29th: a trend of 81.9 kg today
    await new SqliteReviewingStore(db).saveWeighIn({ day: '2026-11-29', kg: 81 }, '2026-12-01');

    // Then the Goal is reached on 1 December
    expect((await new SqliteGoalStore(db).read())?.reachedOn).toBe('2026-12-01');
  });

  it('runs today’s review on a past weigh-in when the review standing was held for no weigh-in', async () => {
    // Given Setup complete on the 28th, and a review on 5 December held for no weigh-in
    const db = await setUp();
    await writeReview(db, {
      day: '2026-12-05',
      basis: 'held',
      heldReason: 'no weigh-in',
      trendKg: 82,
      maintenanceKcal: 2528.5,
      budgetKcal: 2528.5,
      proteinFloorG: 164,
    });

    // When, on 6 December, a weigh-in of 80 kg is added for 4 December
    await new SqliteReviewingStore(db).saveWeighIn({ day: '2026-12-04', kg: 80 }, '2026-12-06');

    // Then a review dated 6 December is run, from a trend moved toward 80 kg, and none for the 4th
    const days = (await new SqliteReviewStore(db).list()).map(({ day }) => day);
    expect(days).toEqual(['2026-11-28', '2026-12-05', '2026-12-06']);
    expect((await new SqliteReviewStore(db).list()).at(-1)?.trendKg).toBeLessThan(82);
  });

  it('catches up with a review dated today on a past weigh-in once the latest is a week old', async () => {
    // Given Setup complete on 28 November, with that day's review
    const db = await setUp();

    // When, on 6 December, eight days on, a weigh-in of 80 kg is added for 1 December
    await new SqliteReviewingStore(db).saveWeighIn({ day: '2026-12-01', kg: 80 }, '2026-12-06');

    // Then a review dated 6 December is run, and none for the 1st
    const days = (await new SqliteReviewStore(db).list()).map(({ day }) => day);
    expect(days).toEqual(['2026-11-28', '2026-12-06']);
  });

  it('clears a Goal reached today once a past day’s weigh-in is fixed back above its target', async () => {
    // Given Setup complete at 82 kg on the 28th, a Goal for 81.95 kg, and on 1 December 71 kg added
    // for the 29th, a typo for 82, which reached it that day
    const db = await setUp();
    await writeGoal(db, { ...GOAL, targetKg: 81.95 });
    const store = new SqliteReviewingStore(db);
    await store.saveWeighIn({ day: '2026-11-29', kg: 71 }, '2026-12-01');

    // When, still on 1 December, the 29th is fixed to 82 kg: a trend of 82 kg
    await store.saveWeighIn({ day: '2026-11-29', kg: 82 }, '2026-12-01');

    // Then the Goal is no longer reached
    expect((await new SqliteGoalStore(db).read())?.reachedOn).toBeUndefined();
  });

  it('keeps a Goal reached before today reached when a past weigh-in puts the trend back above', async () => {
    // Given Setup complete at 82 kg on the 28th, and a Goal for 81.95 kg reached on the 30th
    const db = await setUp();
    await writeGoal(db, { ...GOAL, targetKg: 81.95 });
    await markReached(db, '2026-11-30');

    // When, on 1 December, 90 kg is added for the 29th: a trend of 82.8 kg
    await new SqliteReviewingStore(db).saveWeighIn({ day: '2026-11-29', kg: 90 }, '2026-12-01');

    // Then the Goal is still reached on the 30th
    expect((await new SqliteGoalStore(db).read())?.reachedOn).toBe('2026-11-30');
  });

  it('keeps no past weigh-in when today’s catch-up review cannot be written, rejecting with its fault', async () => {
    // Given Setup complete on 28 November, and a reviews table that refuses a new row
    const db = await setUp();
    const weighIns = await new SqliteWeighInStore(db).list();
    await db.execAsync(
      "CREATE TRIGGER refuse BEFORE INSERT ON reviews BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    );

    // When, on 6 December, a weigh-in is added for 1 December, which catches up today's review
    const saving = new SqliteReviewingStore(db).saveWeighIn(
      { day: '2026-12-01', kg: 80 },
      '2026-12-06',
    );

    // Then it fails with that fault, and the weigh-ins are as they were
    await expect(saving).rejects.toThrow('refused');
    expect(await new SqliteWeighInStore(db).list()).toEqual(weighIns);
  });

  it('removes a past day’s weigh-in, keeping the others', async () => {
    // Given Setup complete at 82 kg on the 28th, and 80 kg on the 29th
    const db = await setUp();
    await writeWeighIn(db, { day: '2026-11-29', kg: 80 });

    // When, on 1 December, the 29th's is removed
    await new SqliteReviewingStore(db).removeWeighIn('2026-11-29', '2026-12-01');

    // Then only the 28th's is left
    expect(await new SqliteWeighInStore(db).list()).toEqual([{ day: '2026-11-28', kg: 82 }]);
  });

  it('refuses to remove the last weigh-in, which is kept', async () => {
    // Given Setup complete with its one weigh-in, 82 kg on the 28th
    const db = await setUp();

    // When, on 1 December, it is removed
    const removing = new SqliteReviewingStore(db).removeWeighIn('2026-11-28', '2026-12-01');

    // Then it is refused, and kept: Setup once complete stays complete (CONTEXT.md, *Weigh-in*)
    await expect(removing).rejects.toThrow('The last weigh-in is corrected, never removed');
    expect(await new SqliteWeighInStore(db).list()).toEqual([{ day: '2026-11-28', kg: 82 }]);
  });

  it('clears a Goal reached today once the weigh-in that reached it is removed', async () => {
    // Given Setup complete at 82 kg on the 28th, a Goal for 81.95 kg, and on 1 December 71 kg added
    // for the 29th, which reached it that day
    const db = await setUp();
    await writeGoal(db, { ...GOAL, targetKg: 81.95 });
    const store = new SqliteReviewingStore(db);
    await store.saveWeighIn({ day: '2026-11-29', kg: 71 }, '2026-12-01');

    // When, still on 1 December, the 29th's is removed: a trend of 82 kg again
    await store.removeWeighIn('2026-11-29', '2026-12-01');

    // Then the Goal is no longer reached
    expect((await new SqliteGoalStore(db).read())?.reachedOn).toBeUndefined();
  });

  it('keeps a Goal reached before today reached when a removed weigh-in puts the trend back above', async () => {
    // Given Setup complete at 82 kg on the 28th, 71 kg on the 29th, and a Goal for 81.95 kg reached
    // on the 30th
    const db = await setUp();
    await writeWeighIn(db, { day: '2026-11-29', kg: 71 });
    await writeGoal(db, { ...GOAL, targetKg: 81.95 });
    await markReached(db, '2026-11-30');

    // When, on 1 December, the 29th's is removed: a trend of 82 kg, above the target
    await new SqliteReviewingStore(db).removeWeighIn('2026-11-29', '2026-12-01');

    // Then the Goal is still reached on the 30th
    expect((await new SqliteGoalStore(db).read())?.reachedOn).toBe('2026-11-30');
  });

  it('runs a review dated today on the trend left, keeping those held before, when a weigh-in is removed on a later day', async () => {
    // Given Setup complete at 82 kg on the 28th, with its review, and 80 kg on the 29th
    const db = await setUp();
    await writeWeighIn(db, { day: '2026-11-29', kg: 80 });
    const reviews = await new SqliteReviewStore(db).list();

    // When, on 1 December, the 29th's is removed
    await new SqliteReviewingStore(db).removeWeighIn('2026-11-29', '2026-12-01');

    // Then the 28th's review stands as it was, and 1 December's is held on the trend left, 82 kg:
    // none dated before today, none rewritten (CONTEXT.md, *Weigh-in*)
    const after = await new SqliteReviewStore(db).list();
    expect(after.filter((review) => review.day !== '2026-12-01')).toEqual(reviews);
    expect(after.find((review) => review.day === '2026-12-01')?.trendKg).toBe(82);
  });

  it('runs today’s review again from the trend left when a weigh-in is removed on its day', async () => {
    // Given Setup complete at 82 kg on the 28th, a typo of 72 kg on the 29th, and the 29th's review
    // held on their trend of 81 kg
    const db = await withATypoReviewedToday();

    // When, on the 29th, the typo is removed
    await new SqliteReviewingStore(db).removeWeighIn('2026-11-29', '2026-11-29');

    // Then the 29th's review stands on the trend without it, 82 kg
    const reviews = await new SqliteReviewStore(db).list();
    expect(reviews.find((review) => review.day === '2026-11-29')?.trendKg).toBe(82);
  });

  it('keeps the weigh-ins when the removal’s review cannot be written, rejecting with its fault', async () => {
    // Given Setup complete at 82 kg on the 28th, 72 kg on the 29th, the 29th's review held on their
    // trend of 81 kg, and a reviews table that refuses a new row
    const db = await withATypoReviewedToday();
    const weighIns = await new SqliteWeighInStore(db).list();
    await db.execAsync(
      "CREATE TRIGGER refuse BEFORE INSERT ON reviews BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    );

    // When, on the 29th, the 72 kg is removed
    const removing = new SqliteReviewingStore(db).removeWeighIn('2026-11-29', '2026-11-29');

    // Then it fails with that fault, and the weigh-ins are as they were
    await expect(removing).rejects.toThrow('refused');
    expect(await new SqliteWeighInStore(db).list()).toEqual(weighIns);
  });

  it('keeps the weigh-in when Reached cannot be cleared, rejecting with its fault', async () => {
    // Given a Goal for 81.95 kg reached on 1 December by 71 kg for the 29th, and a goals table that
    // refuses a change
    const db = await setUp();
    await writeGoal(db, { ...GOAL, targetKg: 81.95 });
    const store = new SqliteReviewingStore(db);
    await store.saveWeighIn({ day: '2026-11-29', kg: 71 }, '2026-12-01');
    const weighIns = await new SqliteWeighInStore(db).list();
    await db.execAsync(
      "CREATE TRIGGER refuse BEFORE UPDATE ON goals BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    );

    // When, on 1 December, the 29th's is removed, which would clear Reached
    const removing = store.removeWeighIn('2026-11-29', '2026-12-01');

    // Then it fails with that fault, and the weigh-ins are as they were
    await expect(removing).rejects.toThrow('refused');
    expect(await new SqliteWeighInStore(db).list()).toEqual(weighIns);
  });

  it('keeps the weigh-ins when one cannot be removed, rejecting with its fault', async () => {
    // Given Setup complete at 82 kg on the 28th, 80 kg on the 29th, and a weigh-ins table that
    // refuses a removal
    const db = await setUp();
    await writeWeighIn(db, { day: '2026-11-29', kg: 80 });
    const weighIns = await new SqliteWeighInStore(db).list();
    await db.execAsync(
      "CREATE TRIGGER refuse BEFORE DELETE ON weigh_ins BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    );

    // When, on 1 December, the 29th's is removed
    const removing = new SqliteReviewingStore(db).removeWeighIn('2026-11-29', '2026-12-01');

    // Then it fails with that fault, and the weigh-ins are as they were
    await expect(removing).rejects.toThrow('refused');
    expect(await new SqliteWeighInStore(db).list()).toEqual(weighIns);
  });

  it('removes a weigh-in after a removal that failed', async () => {
    // Given 80 kg on the 29th beside Setup's, a removal of it refused, and the refusal since dropped
    const db = await setUp();
    await writeWeighIn(db, { day: '2026-11-29', kg: 80 });
    const store = new SqliteReviewingStore(db);
    await db.execAsync(
      "CREATE TRIGGER refuse BEFORE DELETE ON weigh_ins BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    );
    await store.removeWeighIn('2026-11-29', '2026-12-01').catch(() => {});
    await db.execAsync('DROP TRIGGER refuse');

    // When it is removed again
    await store.removeWeighIn('2026-11-29', '2026-12-01');

    // Then only Setup's is left
    expect(await new SqliteWeighInStore(db).list()).toEqual([{ day: '2026-11-28', kg: 82 }]);
  });
});
