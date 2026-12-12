/** How far a day not logged rises from the foot, in dp: a tick, never a bar of 0. */
const TICK = 2;

/**
 * Each day's Calories on Your weight, oldest first, as bars standing on `foot` and rising at most
 * `band` dp, across `width` dp with `inset` at each end.
 */
export function intakePlot(
  intakes: readonly { calories?: number; budgetKcal?: number }[],
  box: { width: number; inset: number; foot: number; band: number },
): { bars: { top: number }[] } {
  const highest = Math.max(
    ...intakes.flatMap(({ calories, budgetKcal }) => [calories ?? 0, budgetKcal ?? 0]),
  );
  return {
    bars: intakes.map(({ calories }) => ({
      top: calories === undefined ? box.foot - TICK : box.foot - (calories / highest) * box.band,
    })),
  };
}
