/** How far a day not logged rises from the foot, in dp: a tick, never a bar of 0. */
const TICK = 2;
/** The room between two bars, in dp. */
const GAP = 2;

/**
 * Each day's Calories on Your weight, oldest first, as bars standing on `foot` and rising at most
 * `band` dp, across `width` dp with `inset` at each end; and the budget as a step across each day a
 * review held, half a day to either side, cut at the box's edges.
 */
export function intakePlot(
  intakes: readonly { calories?: number; budgetKcal?: number }[],
  box: { width: number; inset: number; foot: number; band: number },
): {
  bars: { x: number; width: number; top: number }[];
  budget: { x1: number; x2: number; y: number }[];
} {
  const highest = Math.max(
    ...intakes.flatMap(({ calories, budgetKcal }) => [calories ?? 0, budgetKcal ?? 0]),
  );
  const y = (kcal: number) => box.foot - (kcal / highest) * box.band;
  const step = (box.width - 2 * box.inset) / (intakes.length - 1);
  const barWidth = (box.width - 2 * box.inset) / intakes.length - GAP;
  return {
    bars: intakes.map(({ calories }, i) => ({
      x: box.inset + i * step - barWidth / 2,
      width: barWidth,
      top: calories === undefined ? box.foot - TICK : y(calories),
    })),
    budget: intakes.flatMap(({ budgetKcal }, i) => {
      if (budgetKcal === undefined) return [];
      const x = box.inset + i * step;
      return [
        {
          x1: Math.max(x - step / 2, 0),
          x2: Math.min(x + step / 2, box.width),
          y: y(budgetKcal),
        },
      ];
    }),
  };
}
