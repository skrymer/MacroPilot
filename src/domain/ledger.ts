/** The lowest and highest of the budgets, in kcal. */
export function budgetSpan(budgetsKcal: readonly number[]): {
  lowestKcal: number;
  highestKcal: number;
} {
  return { lowestKcal: Math.min(...budgetsKcal), highestKcal: Math.max(...budgetsKcal) };
}

/**
 * How far a review's budget moved from the review before it, in whole kcal as both are shown.
 * Undefined for the first review, and when the whole figures are the same.
 */
export function budgetChange(nowKcal: number, beforeKcal: number | undefined): number | undefined {
  if (beforeKcal === undefined) return undefined;
  const change = Math.round(nowKcal) - Math.round(beforeKcal);
  return change === 0 ? undefined : change;
}
