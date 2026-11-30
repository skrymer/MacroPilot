import { daysBefore, daysBetween } from './day';
import type { WeighIn } from './weighIn';

/** How much of the trend a day without a new weigh-in keeps: it takes a tenth of the way each day. */
const KEPT_A_DAY = 0.9;

/** The least share of a real change the lag correction takes as shown: it at most doubles a move. */
const MIN_CAPTURED = 0.5;

/** The days back the Observed Rate reads from. */
const OBSERVED_WINDOW_DAYS = 28;

/** The days the first weigh-in must be old before there is an Observed Rate. */
const MIN_HISTORY_DAYS = 14;

const DAYS_A_WEEK = 7;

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
 * The Observed Rate on `today`, as `2026-12-01`, in kg a week, a loss above 0 (CONTEXT.md).
 */
export function observedRate(weighIns: readonly WeighIn[], today: string): number | undefined {
  const first = weighIns[0];
  if (first === undefined || daysBetween(first.day, today) < MIN_HISTORY_DAYS) return undefined;
  // The latest on or before 28 days back, or the first there is.
  const opened = daysBefore(today, OBSERVED_WINDOW_DAYS);
  const anchor = Math.max(
    weighIns.reduce((found, { day }, i) => (day <= opened ? i : found), -1),
    0,
  );
  const start = weighIns[anchor];
  if (start === undefined) return undefined;
  const moved = movedFrom(weighIns, anchor);
  // A loss above 0; `0 -` and not `-`, so that a trend that has not moved is 0 and never −0.
  return ((0 - moved) / daysBetween(start.day, today)) * DAYS_A_WEEK;
}

/**
 * The Trend Weight's move, in kg, from the weigh-in at `anchor` to the newest, divided by the share
 * of a real change the smoothing has shown by then, at least half: the lag undone, at most doubled.
 */
function movedFrom(weighIns: readonly WeighIn[], anchor: number): number {
  const start = weighIns[anchor];
  const first = weighIns[0];
  const end = weighIns[weighIns.length - 1];
  if (start === undefined || first === undefined || end === undefined) return 0;
  const overDays = daysBetween(start.day, end.day);
  if (overDays === 0) return 0;
  const trend = smoothed(weighIns.map(({ day, kg }) => ({ day, value: kg })));
  // A real change of 1 kg a day through the same smoothing on the same days: how much of it shows.
  const ramp = smoothed(weighIns.map(({ day }) => ({ day, value: daysBetween(first.day, day) })));
  const last = weighIns.length - 1;
  const captured = Math.max((at(ramp, last) - at(ramp, anchor)) / overDays, MIN_CAPTURED);
  return (at(trend, last) - at(trend, anchor)) / captured;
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
