import type { DayCalories } from '@/domain/timeline';

import { chartScale } from './chartScale';
import type { Standing } from './DayRing';

/** How far a day not logged rises from the foot, in dp: a tick, never a bar of 0. */
const TICK = 2;
/** The room between two bars, in dp. */
const GAP = 2;

/** The hue of a logged day's bar by its standing against its budget, as Today's ring has them. */
const STANDING_HUE = {
  within: 'within',
  'slightly over': 'slightly-over',
  'over budget': 'over',
} as const satisfies Record<NonNullable<DayCalories['standing']>, Standing>;

/**
 * The tint a day's bar is drawn in: not logged, `line`, for a tick; before the first review, judged by
 * no budget, `ink-mid`.
 */
export function barHue({ calories, standing }: DayCalories) {
  if (calories === undefined) return 'line';
  return standing ? STANDING_HUE[standing] : 'ink-mid';
}

/**
 * Each day's Calories on Your weight, oldest first, as bars standing on `foot` and rising at most
 * `band` dp, across `width` dp with `inset` at each end, each with the day it stands for; and the
 * budget as a step across each day a review held, half a day to either side, cut at the box's edges.
 */
export function intakePlot<Day extends Pick<DayCalories, 'calories' | 'budgetKcal'>>(
  days: readonly Day[],
  box: { width: number; inset: number; foot: number; band: number },
): {
  bars: { x: number; width: number; top: number; day: Day }[];
  budget: { x1: number; x2: number; y: number }[];
} {
  const highest = Math.max(
    ...days.flatMap(({ calories, budgetKcal }) => [calories ?? 0, budgetKcal ?? 0]),
  );
  const y = (kcal: number) => box.foot - (kcal / highest) * box.band;
  // The days stand where the weight's do; the height is the weight's to scale, not the bars'.
  const { x } = chartScale(days.length, { lowest: 0, highest }, { ...box, height: box.foot });
  const halfDay = (x(1) - x(0)) / 2;
  const barWidth = (box.width - 2 * box.inset) / days.length - GAP;
  return {
    bars: days.map((day, i) => {
      const { calories } = day;
      return {
        x: x(i) - barWidth / 2,
        width: barWidth,
        top: calories === undefined ? box.foot - TICK : y(calories),
        day,
      };
    }),
    budget: days.flatMap(({ budgetKcal }, i) => {
      if (budgetKcal === undefined) return [];
      return [
        {
          x1: Math.max(x(i) - halfDay, 0),
          x2: Math.min(x(i) + halfDay, box.width),
          y: y(budgetKcal),
        },
      ];
    }),
  };
}
