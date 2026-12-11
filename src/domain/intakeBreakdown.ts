import { DAYS_A_WEEK, daysBefore } from './day';
import { totalsOf } from './dailyLog';
import { isEstimated, loggedDays, type Entry } from './entry';

/** Today alone, or the last 7 days to today. */
export type IntakeWindow = 'today' | 'week';

/** The days a breakdown is over, `from` to `to`, both kept. */
export function intakeWindow(today: string, window: IntakeWindow) {
  const days = window === 'today' ? 1 : DAYS_A_WEEK;
  return { from: daysBefore(today, days - 1), to: today, days };
}

/** A share before its percent and length. `key` tells apart shares that share a name. */
type Summed = { key: string; name: string; calories: number; protein?: number; estimated: boolean };

/**
 * `percent` is of the window's Calories, unrounded; Not stated where they are 0. `ofLargest` is the
 * share's Calories over the largest share's, 0 to 1.
 */
export type Share = Summed & { percent?: number; ofLargest?: number };

/** What a window's Calories came from, by Food or by estimate's label (CONTEXT.md, Intake Breakdown). */
export function intakeBreakdown(entries: readonly (Entry & { name: string })[]): {
  shares: Share[];
  calories: number;
  daysLogged: number;
} {
  const byKey = new Map<string, { name: string; entries: Entry[] }>();
  for (const entry of entries) {
    // An estimate is one with its label, case aside; a weighed entry one with its Food.
    const key = isEstimated(entry) ? `label ${entry.label.toLowerCase()}` : `food ${entry.foodId}`;
    let group = byKey.get(key);
    if (group === undefined) {
      group = { name: entry.name, entries: [] };
      byKey.set(key, group);
    }
    group.entries.push(entry);
  }
  const summed: Summed[] = [...byKey]
    .map(([key, { name, entries: its }]) => {
      const totals = totalsOf(its);
      // A share's protein is Not stated where any of its Entries states none (CONTEXT.md).
      const protein = totals.proteinStated === 'all' ? totals.protein : undefined;
      return { key, name, calories: totals.calories, protein, estimated: totals.estimated };
    })
    .sort((a, b) => b.calories - a.calories);
  const calories = summed.reduce((sum, share) => sum + share.calories, 0);
  const largest = summed[0]?.calories ?? 0;
  return {
    shares: summed.map((share) => ({
      ...share,
      percent: calories === 0 ? undefined : (share.calories / calories) * 100,
      ofLargest: largest === 0 ? undefined : share.calories / largest,
    })),
    calories,
    daysLogged: loggedDays(entries),
  };
}

/** The breakdown over a window, from the Entries of the last 7 days to today. */
export function breakdownOver(
  week: readonly (Entry & { name: string })[],
  today: string,
  window: IntakeWindow,
) {
  const { from, days } = intakeWindow(today, window);
  const breakdown = intakeBreakdown(week.filter(({ day }) => day >= from));
  return { ...breakdown, days, daysLogged: days > 1 ? breakdown.daysLogged : undefined };
}
