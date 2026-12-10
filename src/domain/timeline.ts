import { daysBefore } from './day';
import { trendWeight } from './trend';
import type { WeighIn } from './weighIn';

/**
 * One day of the Weight Timeline (CONTEXT.md): its Weigh-in in kg, none on a day without one, and
 * the Trend Weight over the Weigh-ins on or before it, unrounded.
 */
export type TimelineDay = { day: string; kg?: number; trend?: number };

/** The Weight Timeline over `daysShown` days ending `today`, as `2026-12-10` (CONTEXT.md). */
export function weightTimeline(
  weighIns: readonly WeighIn[],
  today: string,
  daysShown: number,
): TimelineDay[] {
  return Array.from({ length: daysShown }, (_, i) => {
    const day = daysBefore(today, daysShown - 1 - i);
    return {
      day,
      kg: weighIns.find((weighIn) => weighIn.day === day)?.kg,
      trend: trendWeight(weighIns.filter((weighIn) => weighIn.day <= day)),
    };
  });
}
