import type { Goal } from '@/domain/goal';
import type { Profile } from '@/domain/profile';
import type { WeighIn } from '@/domain/weighIn';

/**
 * Saves that can make a Weekly Review due, each kept with that review as one: both, or, when a call
 * fails, neither (ADR 0008, *Amended: a save and the review it causes are one transaction*).
 */
export interface ReviewingStore {
  /** Sets `goal`, replacing the one before, and runs the review on the day it is set. */
  saveGoal(goal: Goal): Promise<void>;
  /**
   * Keeps `weighIn`, replacing any on its day, and runs the review due on that day: the first, when it
   * completes Setup, or that day's again when it replaces a weigh-in there.
   */
  saveWeighIn(weighIn: WeighIn): Promise<void>;
  /**
   * Keeps `profile`, replacing the one before, and runs the review due on `today`, as `2026-11-28`:
   * the first, when it completes Setup. A change of details runs none (ADR 0012).
   */
  saveProfile(profile: Profile, today: string): Promise<void>;
  /**
   * Ends the running Goal, which is kept past, and runs the review dated `today`, as `2026-11-28`,
   * again with none: Maintenance Mode.
   */
  switchToMaintenance(today: string): Promise<void>;
  /** Runs a review dated `today`, as `2026-11-28`, unless one is: the user asked for it. */
  runReviewByHand(today: string): Promise<void>;
  /**
   * Runs a review dated `today` when the app is used and the review today is held to is a week old
   * (Catch-up). Missed weeks get none of their own.
   */
  catchUp(today: string): Promise<void>;
}
