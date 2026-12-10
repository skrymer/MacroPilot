import type { TimelineDay } from '@/domain/timeline';

import { whole } from './figures';

/** A point in the box, in dp from its top left. */
type Point = { x: number; y: number };

/**
 * The Weight Timeline's days, oldest first, laid out in a box of `width` by `height` dp with `inset`
 * at each edge: each Weigh-in's point, the heaviest kg of the Weigh-ins and the trend at the top and
 * the lightest at the foot, and which day a tap at `x` dp is nearest, by index.
 */
export function timelinePlot(
  days: readonly TimelineDay[],
  { width, height, inset }: { width: number; height: number; inset: number },
): { weighIns: Point[]; trend: Point[]; heaviest: number; nearest: (x: number) => number } {
  const step = (width - 2 * inset) / (days.length - 1);
  const last = days.length - 1;
  const kgs = days.flatMap(({ kg, trend }) => [kg, trend]).filter((v) => v !== undefined);
  const heaviest = Math.max(...kgs);
  const lightest = Math.min(...kgs);
  const x = (i: number) => inset + i * step;
  // A weight that has not moved stands in the middle rather than on an edge.
  const y = (kg: number) =>
    heaviest === lightest
      ? height / 2
      : inset + ((heaviest - kg) / (heaviest - lightest)) * (height - 2 * inset);
  return {
    weighIns: days.flatMap(({ kg }, i) => (kg === undefined ? [] : [{ x: x(i), y: y(kg) }])),
    trend: days.flatMap(({ trend }, i) => (trend === undefined ? [] : [{ x: x(i), y: y(trend) }])),
    heaviest,
    nearest: (tap) => Math.min(Math.max(whole((tap - inset) / step), 0), last),
  };
}
