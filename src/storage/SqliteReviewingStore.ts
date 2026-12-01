import { ADAPTIVE_WINDOW_DAYS } from '@/domain/adaptive';
import { daysBefore } from '@/domain/day';
import { reachedOn, type Goal } from '@/domain/goal';
import type { Profile } from '@/domain/profile';
import { reviewDue } from '@/domain/review';
import type { WeighIn } from '@/domain/weighIn';

import type { ReviewingStore } from './ReviewingStore';
import { listCaloriesFrom } from './SqliteEntryStore';
import { endGoal, markReached, readGoal, writeGoal } from './SqliteGoalStore';
import { readProfile, writeProfile } from './SqliteProfileStore';
import { listReviews, writeReview } from './SqliteReviewStore';
import { listWeighIns, writeWeighIn } from './SqliteWeighInStore';
import { withSchema } from './schema';
import type { SqlDatabase, SqlStatements } from './SqlDatabase';

/** Runs, inside `tx`, the review due on `today` from what is kept there, and keeps it. */
async function runReview(
  tx: SqlStatements,
  today: string,
  why: {
    replacedToday?: boolean;
    goalSet?: boolean;
    goalEnded?: boolean;
    byHand?: boolean;
    catchUp?: boolean;
  },
): Promise<void> {
  const due = reviewDue({
    profile: await readProfile(tx),
    weighIns: await listWeighIns(tx),
    reviews: await listReviews(tx),
    today,
    goal: await readGoal(tx),
    entries: await listCaloriesFrom(tx, daysBefore(today, ADAPTIVE_WINDOW_DAYS)),
    ...why,
  });
  if (due) await writeReview(tx, due);
}

export class SqliteReviewingStore implements ReviewingStore {
  constructor(private readonly db: SqlDatabase) {}

  async saveGoal(goal: Goal): Promise<void> {
    const db = await withSchema(this.db);
    await db.withTransactionAsync(async (tx) => {
      await writeGoal(tx, goal);
      await runReview(tx, goal.setOn, { goalSet: true });
    });
  }

  async saveWeighIn(weighIn: WeighIn): Promise<void> {
    const db = await withSchema(this.db);
    await db.withTransactionAsync(async (tx) => {
      const replacedToday = (await listWeighIns(tx)).some(({ day }) => day === weighIn.day);
      await writeWeighIn(tx, weighIn);
      // A weigh-in is the one moment the trend moves, so the one a Goal can be Reached at.
      const goal = await readGoal(tx);
      const reached = goal && reachedOn(goal, await listWeighIns(tx), weighIn.day);
      if (goal && reached !== goal.reachedOn && reached) await markReached(tx, reached);
      await runReview(tx, weighIn.day, { replacedToday });
    });
  }

  async saveProfile(profile: Profile, today: string): Promise<void> {
    const db = await withSchema(this.db);
    await db.withTransactionAsync(async (tx) => {
      await writeProfile(tx, profile);
      await runReview(tx, today, {});
    });
  }

  async switchToMaintenance(today: string): Promise<void> {
    const db = await withSchema(this.db);
    await db.withTransactionAsync(async (tx) => {
      await endGoal(tx);
      await runReview(tx, today, { goalEnded: true });
    });
  }

  async runReviewByHand(today: string): Promise<void> {
    const db = await withSchema(this.db);
    await db.withTransactionAsync((tx) => runReview(tx, today, { byHand: true }));
  }

  async catchUp(today: string): Promise<void> {
    const db = await withSchema(this.db);
    await db.withTransactionAsync((tx) => runReview(tx, today, { catchUp: true }));
  }
}
