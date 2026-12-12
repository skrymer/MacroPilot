import { weightSpan, type TimelineDay } from '@/domain/timeline';

import { chartScale } from './chartScale';

/** A point in the box, in dp from its top left. */
type Point = { x: number; y: number };

/**
 * The Weight Timeline's days, oldest first, laid out in a box of `width` by `height` dp with `inset`
 * at each edge: each Weigh-in's point and the trend's, the heaviest kg at the top and the lightest at
 * the foot, the x of a day by index, and which day a tap at `x` dp is nearest, by index.
 */
export function timelinePlot(
  days: readonly TimelineDay[],
  box: { width: number; height: number; inset: number },
): {
  weighIns: Point[];
  trend: Point[];
  plan: Point[];
  heaviest: number;
  x: (index: number) => number;
  nearest: (x: number) => number;
} {
  const { lightestKg: lowest, heaviestKg: highest } = weightSpan(days);
  const { x, y, nearest } = chartScale(days.length, { lowest, highest }, box);
  // A point for each day that has the kg picked, and none for a day without.
  const pointsOf = (pick: (day: TimelineDay) => number | undefined) =>
    days.flatMap((day, i) => {
      const kg = pick(day);
      return kg === undefined ? [] : [{ x: x(i), y: y(kg) }];
    });
  return {
    weighIns: pointsOf(({ kg }) => kg),
    trend: pointsOf(({ trend }) => trend),
    plan: pointsOf(({ plan }) => plan),
    heaviest: highest,
    x,
    nearest,
  };
}
