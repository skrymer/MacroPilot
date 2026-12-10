import type { WeighedEntry } from './entry';

/** What a window's Calories came from, by Food or by estimate's label (CONTEXT.md, Intake Breakdown). */
export type Share = { name: string; calories: number };

export function intakeBreakdown(entries: readonly (WeighedEntry & { name: string })[]): {
  shares: Share[];
} {
  const byFood = new Map<number, Share>();
  for (const { foodId, name, calories } of entries) {
    byFood.set(foodId, { name, calories: (byFood.get(foodId)?.calories ?? 0) + calories });
  }
  return { shares: [...byFood.values()].sort((a, b) => b.calories - a.calories) };
}
