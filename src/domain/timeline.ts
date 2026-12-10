import { daysBefore, daysBetween } from './day';
import { latestOnOrBefore, trendSeries } from './trend';
import type { WeighIn } from './weighIn';

/**
 * One day of the Weight Timeline (CONTEXT.md): its Weigh-in in kg, none on a day without one, and
 * the Trend Weight over the Weigh-ins on or before it, unrounded.
 */
export type TimelineDay = { day: string; kg?: number; trend: number };

/** The lightest and heaviest kg the Weight Timeline's days hold, over their Weigh-ins and trend. */
export function weightSpan(days: readonly TimelineDay[]): {
  lightestKg: number;
  heaviestKg: number;
} {
  const kgs = days.flatMap(({ kg, trend }) => [kg, trend]).filter((v) => v !== undefined);
  return { lightestKg: Math.min(...kgs), heaviestKg: Math.max(...kgs) };
}

/**
 * The Weight Timeline over `daysShown` days ending `today`, as `2026-12-10`, from weigh-ins oldest
 * first (CONTEXT.md): a window that opens before the first Weigh-in starts at it. None before the
 * second Weigh-in, since a line needs two points.
 */
export function weightTimeline(
  weighIns: readonly WeighIn[],
  today: string,
  daysShown: number,
): TimelineDay[] | undefined {
  if (weighIns.length < 2) return undefined;
  const first = weighIns[0]?.day ?? today;
  const length = Math.min(daysShown, daysBetween(first, today) + 1);
  const trend = trendSeries(weighIns);
  return Array.from({ length }, (_, i) => {
    const day = daysBefore(today, length - 1 - i);
    return {
      day,
      kg: weighIns.find((weighIn) => weighIn.day === day)?.kg,
      // The window starts at the first weigh-in at the earliest, so each day has one on or before it.
      trend: trend[latestOnOrBefore(weighIns, day)] ?? Number.NaN,
    };
  });
}
