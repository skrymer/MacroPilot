import { isEstimated, type Entry } from './entry';

/** What a window's Calories came from, by Food or by estimate's label (CONTEXT.md, Intake Breakdown). */
export type Share = { name: string; calories: number; protein?: number; estimated: boolean };

/** Two figures summed, Not stated where either is. */
const stated = (a?: number, b?: number) => (a === undefined || b === undefined ? undefined : a + b);

export function intakeBreakdown(entries: readonly (Entry & { name: string })[]): {
  shares: Share[];
  calories: number;
} {
  const byKey = new Map<string, Share>();
  for (const entry of entries) {
    // An estimate is one with its label, case aside; a weighed entry one with its Food.
    const estimated = isEstimated(entry);
    const key = estimated ? `label ${entry.label.toLowerCase()}` : `food ${entry.foodId}`;
    const had = byKey.get(key);
    byKey.set(key, {
      name: had?.name ?? entry.name,
      calories: (had?.calories ?? 0) + entry.calories,
      protein: had === undefined ? entry.protein : stated(had.protein, entry.protein),
      estimated,
    });
  }
  const shares = [...byKey.values()].sort((a, b) => b.calories - a.calories);
  return { shares, calories: shares.reduce((sum, share) => sum + share.calories, 0) };
}
