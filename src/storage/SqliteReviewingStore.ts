import { ADAPTIVE_WINDOW_DAYS } from '@/domain/adaptive';
import { daysBefore } from '@/domain/day';
import { reachedChange, type Goal } from '@/domain/goal';
import type { Profile } from '@/domain/profile';
import { reviewDue } from '@/domain/review';
import { isRemovable, type WeighIn, weighingIn } from '@/domain/weighIn';

import type { ReviewingStore } from './ReviewingStore';
import { listCaloriesFrom } from './SqliteEntryStore';
import { endGoal, markReached, readGoal, writeGoal } from './SqliteGoalStore';
import { readProfile, writeProfile } from './SqliteProfileStore';
import { listReviews, writeReview } from './SqliteReviewStore';
import { deleteWeighIn, listWeighIns, writeWeighIn } from './SqliteWeighInStore';
import { withSchema } from './schema';
import type { SqlDatabase, SqlStatements } from './SqlDatabase';

/** Runs, inside `tx`, the review due on `today` from what is kept there, and keeps it. */
async function runReview(
  tx: SqlStatements,
  today: string,
  why: Pick<
    Parameters<typeof reviewDue>[0],
    'weighedIn' | 'goalSet' | 'goalEnded' | 'byHand' | 'catchUp'
  >,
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

  async saveWeighIn(weighIn: WeighIn, today: string): Promise<void> {
    const db = await withSchema(this.db);
    await db.withTransactionAsync(async (tx) => {
      const weighedIn = weighingIn(await listWeighIns(tx), weighIn.day, today);
      await writeWeighIn(tx, weighIn);
      // A weigh-in is the one moment the trend moves, so the one a Goal can be Reached at.
      const change = reachedChange(await readGoal(tx), await listWeighIns(tx), today);
      if (change) await markReached(tx, change.reachedOn);
      // Saving is using the app, so a week-old review catches up here as on any other use.
      await runReview(tx, today, { weighedIn, catchUp: true });
    });
  }

  async removeWeighIn(day: string, today: string): Promise<void> {
    const db = await withSchema(this.db);
    await db.withTransactionAsync(async (tx) => {
      if (!isRemovable(await listWeighIns(tx))) {
        throw new Error('The last weigh-in is corrected, never removed');
      }
      await deleteWeighIn(tx, day);
      // The trend moves as a correction moves it, so Reached is judged again on today's.
      const change = reachedChange(await readGoal(tx), await listWeighIns(tx), today);
      if (change) await markReached(tx, change.reachedOn);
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
