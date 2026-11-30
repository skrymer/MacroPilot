import { daysBefore } from './day';
import type { Goal } from './goal';
import { observedRate, trendWeight } from './trend';
import type { WeighIn } from './weighIn';

/** Where the Trend Weight stands on a running Goal (CONTEXT.md, *Goal Progress*). */
export type GoalProgress = {
  /** The trend above the target, in kg, never under 0. */
  kgToGo: number;
  /** Of the way from the start to the target, 0 to 100. */
  percent: number;
  /** As `2027-02-16`: today plus the kg to go at the Goal's rate. */
  plannedFinish: string;
  /** In kg a week, with its Pace; none until the first weigh-in is 14 days old. */
  observedRate?: number;
  pace?: Pace;
  /** As `2027-02-26`: today plus the kg to go at the Observed Rate; none when Stalled. */
  observedFinish?: string;
};

const DAYS_A_WEEK = 7;

/** The Observed Rate against a Goal's (CONTEXT.md, *Pace*). */
export type Pace = 'stalled' | 'behind' | 'on pace' | 'ahead';

/** The Pace of an Observed Rate against a Goal's rate, both in kg a week. */
export function pace(observedRate: number, rateKgPerWeek: number): Pace {
  // A flat or rising trend has no loss to keep pace with.
  if (observedRate <= 0) return 'stalled';
  if (observedRate < rateKgPerWeek * (1 - PACE_BAND)) return 'behind';
  if (observedRate > rateKgPerWeek * (1 + PACE_BAND)) return 'ahead';
  return 'on pace';
}

/** How far from a Goal's rate an Observed Rate is still on pace, either way, as a share of it. */
const PACE_BAND = 0.2;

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
  // Today plus the kg to go at a rate, in kg a week.
  const finishAt = (rate: number) => daysAfter(today, Math.round((kgToGo / rate) * DAYS_A_WEEK));
  const planned = { kgToGo, percent, plannedFinish: finishAt(goal.rateKgPerWeek) };
  const rate = observedRate(weighIns, today);
  if (rate === undefined) return planned;
  const judged = pace(rate, goal.rateKgPerWeek);
  return {
    ...planned,
    observedRate: rate,
    pace: judged,
    // A trend that is not falling reaches no target.
    ...(judged !== 'stalled' && { observedFinish: finishAt(rate) }),
  };
}
