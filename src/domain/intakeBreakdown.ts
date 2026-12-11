import { DAYS_A_WEEK, daysBefore } from './day';
import { isEstimated, type Entry } from './entry';

/** The days a breakdown is over, `from` to `to`, both kept: today alone, or the last 7 days to today. */
export function intakeWindow(today: string, window: 'today' | 'week') {
  const days = window === 'today' ? 1 : DAYS_A_WEEK;
  return { from: daysBefore(today, days - 1), to: today, days };
}

/** What a window's Calories came from, by Food or by estimate's label (CONTEXT.md, Intake Breakdown). */
type Summed = { name: string; calories: number; protein?: number; estimated: boolean };

/**
 * `percent` is of the window's Calories, unrounded; Not stated where they are 0. `ofLargest` is the
 * share's Calories over the largest share's, 0 to 1.
 */
export type Share = Summed & { percent?: number; ofLargest?: number };

/** Two figures summed, Not stated where either is. */
const stated = (a?: number, b?: number) => (a === undefined || b === undefined ? undefined : a + b);

export function intakeBreakdown(entries: readonly (Entry & { name: string })[]): {
  shares: Share[];
  calories: number;
  daysLogged: number;
} {
  const byKey = new Map<string, Summed>();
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
  const summed = [...byKey.values()].sort((a, b) => b.calories - a.calories);
  const calories = summed.reduce((sum, share) => sum + share.calories, 0);
  const largest = summed[0]?.calories ?? 0;
  return {
    shares: summed.map((share) => ({
      ...share,
      percent: calories === 0 ? undefined : (share.calories / calories) * 100,
      ofLargest: largest === 0 ? undefined : share.calories / largest,
    })),
    calories,
    daysLogged: new Set(entries.map(({ day }) => day)).size,
  };
}

/** The breakdown over a window, from the Entries of the last 7 days to today. */
export function breakdownOver(
  week: readonly (Entry & { name: string })[],
  today: string,
  window: 'today' | 'week',
) {
  const { from, days } = intakeWindow(today, window);
  const breakdown = intakeBreakdown(week.filter(({ day }) => day >= from));
  return { ...breakdown, daysLogged: days > 1 ? breakdown.daysLogged : undefined };
}
