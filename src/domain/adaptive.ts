import { daysBefore } from './day';
import { loggedDays, type Entry } from './entry';
import type { Profile } from './profile';
import { reviewFor } from './heldTo';
import type { Review } from './review';
import { basalRate, seedMaintenance } from './maintenance';
import { trendChangeSince, trendWeight } from './trend';
import type { WeighIn } from './weighIn';

/**
 * What a review's Adaptive Window reads of an entry: its day and its calories; and, for Your weight,
 * the label an estimate has, none on a weighed entry.
 */
export type WindowEntry = Pick<Entry, 'day' | 'calories'> & { label?: string };

/** Why a review held the maintenance before it (CONTEXT.md, *Held Maintenance*). */
export type HeldReason = 'log and scale disagree' | 'short history' | 'thin log' | 'no weigh-in';

/** A review's maintenance, in kcal a day, unrounded, and where it came from. */
export type ReviewMaintenance = {
  kcal: number;
  basis: 'adaptive' | 'held' | 'seed';
  heldReason?: HeldReason;
};

/** The days before a review its Adaptive Window spans. */
export const ADAPTIVE_WINDOW_DAYS = 14;

/** The fewest Logged Days a window teaches from. */
const MIN_LOGGED_DAYS = 10;

/** The kcal a kilo of the trend's loss stands for. */
const KCAL_PER_KG = 7700;

/**
 * The maintenance a Weekly Review dated `day`, as `2026-11-29`, sets: Adaptive Maintenance where its
 * Adaptive Window can teach it, Held Maintenance with its reason where it cannot, and the Formula seed
 * only with no earlier review (ADR 0012, amended).
 */
export function reviewMaintenance({
  profile,
  weighIns,
  entries,
  reviews,
  day,
}: {
  profile: Profile;
  weighIns: readonly WeighIn[];
  entries: readonly WindowEntry[];
  reviews: readonly Review[];
  day: string;
}): ReviewMaintenance {
  const start = daysBefore(day, ADAPTIVE_WINDOW_DAYS);
  const inWindow = entries.filter((entry) => entry.day >= start && entry.day < day);
  // A day without an entry is left out, never counted as 0 kcal.
  const logged = loggedDays(inWindow);
  const eaten = inWindow.reduce((sum, entry) => sum + entry.calories, 0);
  const before = reviewFor(reviews, daysBefore(day, 1));
  const weighed = weighIns.filter((weighIn) => weighIn.day <= day);
  // The day's Trend Weight; a review is only run with a weigh-in on or before its day.
  const trendKg = trendWeight(weighed) ?? 0;
  // From the latest weigh-in on or before the window's first day: none, and there is no anchor.
  const change = trendChangeSince(weighed, start);
  // Enough Logged Days, and calories in them: a log of nothing but 0 kcal teaches nothing.
  const logUsable = logged >= MIN_LOGGED_DAYS && eaten > 0;
  const weighedInside = weighed.some((weighIn) => weighIn.day > start);
  const canAdapt = change !== undefined && logUsable && weighedInside;
  if (canAdapt) {
    const kcal =
      eaten / logged + (-change.kg * KCAL_PER_KG) / Math.max(change.overDays, ADAPTIVE_WINDOW_DAYS);
    // Under the basal rate, or at 0 kcal or less, no body burns: the log and the scale disagree, and
    // it is refused. The second is not the first where details give a basal rate under 0.
    if (kcal >= basalRate(profile, trendKg, day) && kcal > 0) {
      return { kcal, basis: 'adaptive' };
    }
  }
  // The seed only where there is nothing earlier to hold.
  if (before === undefined) {
    return { kcal: seedMaintenance(profile, trendKg, day), basis: 'seed' };
  }
  const heldReason: HeldReason = canAdapt
    ? 'log and scale disagree'
    : change === undefined
      ? 'short history'
      : !logUsable
        ? 'thin log'
        : 'no weigh-in';
  return { kcal: before.maintenanceKcal, basis: 'held', heldReason };
}
