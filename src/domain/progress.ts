import { daysBefore } from './day';
import type { Goal } from './goal';
import { trendWeight } from './trend';
import type { WeighIn } from './weighIn';

/** Where the Trend Weight stands on a running Goal (CONTEXT.md, *Goal Progress*). */
export type GoalProgress = {
  /** The trend above the target, in kg, never under 0. */
  kgToGo: number;
  /** Of the way from the start to the target, 0 to 100. */
  percent: number;
  /** As `2027-02-16`: today plus the kg to go at the Goal's rate. */
  plannedFinish: string;
};

const DAYS_A_WEEK = 7;

/** The date `days` after `day`, both as `2026-12-01`. */
const daysAfter = (day: string, days: number) => daysBefore(day, -days);

/**
 * The Goal's progress on `today`, as `2026-12-01`, from the weigh-ins oldest first, all unrounded.
 * Undefined with no Trend Weight to stand on.
 */
export function goalProgress(
  goal: Goal,
  weighIns: readonly WeighIn[],
  today: string,
): GoalProgress | undefined {
  const trendKg = trendWeight(weighIns);
  if (trendKg === undefined) return undefined;
  const kgToGo = Math.max(trendKg - goal.targetKg, 0);
  const share = (goal.startKg - trendKg) / (goal.startKg - goal.targetKg);
  const percent = Math.min(Math.max(share * 100, 0), 100);
  return {
    kgToGo,
    percent,
    plannedFinish: daysAfter(today, Math.round((kgToGo / goal.rateKgPerWeek) * DAYS_A_WEEK)),
  };
}
