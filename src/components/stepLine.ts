import { budgetSpan } from '@/domain/ledger';

import { chartScale } from './chartScale';
import { svgPoints } from './svgPoints';

/**
 * A step line of budgets, oldest first, in a box of `width` by `height` dp: the points of its polyline
 * and where the newest budget stands. Each budget holds until the next review sets another; the
 * highest stands at the top inset and the lowest at the foot.
 */
export function stepLine(
  budgets: readonly number[],
  box: { width: number; height: number; inset: number },
): { points: string; newest: { x: number; y: number } } {
  const { highestKcal: highest, lowestKcal: lowest } = budgetSpan(budgets);
  const { x, y } = chartScale(budgets.length, { lowest, highest }, box);
  const points = budgets.flatMap((budget, i) => {
    const held = budgets[i - 1];
    return held === undefined
      ? [{ x: x(i), y: y(budget) }]
      : [
          { x: x(i), y: y(held) },
          { x: x(i), y: y(budget) },
        ];
  });
  const last = budgets.length - 1;
  return { points: svgPoints(points), newest: { x: x(last), y: y(budgets[last] ?? lowest) } };
}
