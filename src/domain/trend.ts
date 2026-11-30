import { daysBetween } from './day';
import type { WeighIn } from './weighIn';

/** How much of the trend a day without a new weigh-in keeps: it takes a tenth of the way each day. */
const KEPT_A_DAY = 0.9;

/** The least share of a real change the lag correction takes as shown: it at most doubles a move. */
const MIN_CAPTURED = 0.5;

/**
 * Values on days oldest first, smoothed: the first, then moved toward each later one a tenth of the
 * way for every day since the last, compounding. Days between are not filled in.
 */
function smoothed(points: readonly { day: string; value: number }[]): number[] {
  return points.reduce<number[]>((trend, { day, value }, i) => {
    const before = points[i - 1];
    const held = trend[i - 1];
    if (before === undefined || held === undefined) return [value];
    const kept = KEPT_A_DAY ** daysBetween(before.day, day);
    return [...trend, kept * held + (1 - kept) * value];
  }, []);
}

/** The item at an index the caller has found to be there. */
const at = (values: readonly number[], index: number) => values[index] ?? Number.NaN;

/**
 * The user's weight with the day-to-day noise smoothed out, in kg, from weigh-ins oldest first.
 * Unrounded; none before the first.
 */
export function trendWeight(weighIns: readonly WeighIn[]): number | undefined {
  return smoothed(weighIns.map(({ day, kg }) => ({ day, value: kg }))).at(-1);
}

/**
 * How far the Trend Weight moved, in kg, from the latest weigh-in on or before `from`, as
 * `2026-11-24`, to the newest, and over how many days: the move divided by the share of a real
 * change the smoothing has shown by then, at least half, so the lag is undone and at most doubled.
 * Undefined with no weigh-in on or before `from`.
 */
export function trendChangeSince(
  weighIns: readonly WeighIn[],
  from: string,
): { kg: number; overDays: number } | undefined {
  const anchor = weighIns.reduce((found, { day }, i) => (day <= from ? i : found), -1);
  const start = weighIns[anchor];
  if (start === undefined) return undefined;
  // With one on or before `from`, the first and the newest are there too.
  const first = weighIns[0] ?? start;
  const end = weighIns[weighIns.length - 1] ?? start;
  const overDays = daysBetween(start.day, end.day);
  if (overDays === 0) return { kg: 0, overDays };
  const trend = smoothed(weighIns.map(({ day, kg }) => ({ day, value: kg })));
  // A real change of 1 kg a day through the same smoothing on the same days: how much of it shows.
  const ramp = smoothed(weighIns.map(({ day }) => ({ day, value: daysBetween(first.day, day) })));
  const last = weighIns.length - 1;
  const captured = Math.max((at(ramp, last) - at(ramp, anchor)) / overDays, MIN_CAPTURED);
  return { kg: (at(trend, last) - at(trend, anchor)) / captured, overDays };
}
