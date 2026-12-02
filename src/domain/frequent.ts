import { daysBefore } from './day';

/** How many times a Food was logged by weight over a window, and the latest day it was. */
export type Tally = { foodId: number; count: number; latestDay: string };

/**
 * The foods logged most, as their ids, most first; as often, the one logged latest first; and as
 * lately, the one added first.
 */
export function rankFrequent(tallies: readonly Tally[]): number[] {
  return [...tallies]
    .sort(
      (a, b) => b.count - a.count || b.latestDay.localeCompare(a.latestDay) || a.foodId - b.foodId,
    )
    .slice(0, FREQUENT_KEPT)
    .map(({ foodId }) => foodId);
}

/** How many days Frequent foods count, today the last of them. */
const WINDOW_DAYS = 30;

/** The days Frequent foods count, `from` and `to` both included: never one after today. */
export const frequentWindow = (today: string) => ({
  from: daysBefore(today, WINDOW_DAYS - 1),
  to: today,
});

/** How many frequent foods are kept: a shortlist. */
export const FREQUENT_KEPT = 10;
