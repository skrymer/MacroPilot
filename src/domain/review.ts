import {
  reviewMaintenance,
  type HeldReason,
  type ReviewMaintenance,
  type WindowEntry,
} from './adaptive';
import { daysBetween } from './day';
import { reviewFor } from './heldTo';
import { BUDGET_FLOOR_KCAL, dailyDeficit, type Goal } from './goal';
import { seedMaintenance, setsTargets } from './maintenance';
import type { Profile } from './profile';
import { trendWeight } from './trend';
import type { WeighIn } from './weighIn';

/**
 * The dated decision of what a day's targets are, with the Trend Weight they were set from. All in
 * kcal, g and kg, unrounded.
 */
export type Review = {
  /** As `2026-11-24`. */
  day: string;
  /** Where its maintenance came from. */
  basis: ReviewMaintenance['basis'];
  /** Why a held maintenance was held; only on a held one. */
  heldReason?: HeldReason;
  trendKg: number;
  maintenanceKcal: number;
  budgetKcal: number;
  proteinFloorG: number;
};

// Its own module, so that adaptive.ts, which review.ts reads, reads it without reading review.ts.
export { reviewFor };

/**
 * The review to run now, if one is due: none before Setup; the first once Setup completes, whichever
 * came second; and today's again when today's weigh-in has been replaced or a Goal set or ended, the
 * budget taking the Goal in force, when a weigh-in comes to a day whose review waits for one, and,
 * where a review is held today, on today's first weigh-in or a removal that moves the trend. A change
 * of height or birth date runs none (ADR 0012), and neither do details whose seeded maintenance is
 * not above 0.
 */
export function reviewDue({
  profile,
  weighIns,
  reviews,
  today,
  weighedIn,
  removedFrom,
  goal,
  goalSet = false,
  goalEnded = false,
  byHand = false,
  catchUp = false,
  entries = [],
}: {
  profile: Profile | undefined;
  weighIns: readonly WeighIn[];
  reviews: readonly Review[];
  today: string;
  /**
   * A weigh-in was just saved: `replaced` when it replaced the day judged's own, `today` when it is
   * the day judged's first, `first` for a past day's. A replaced one runs that day's review again, and
   * so does today's first; any does when the review the day is held to waits for one.
   */
  weighedIn?: 'first' | 'today' | 'replaced';
  /** A weigh-in was just removed: the weigh-ins as they were before it. */
  removedFrom?: readonly WeighIn[];
  /** The Goal in force, whose deficit the budget takes. */
  goal?: Goal;
  /** A Goal was just set. */
  goalSet?: boolean;
  /** The Goal was just ended: the user switched to Maintenance Mode. */
  goalEnded?: boolean;
  /** The user asked for one, which runs unless today has one. */
  byHand?: boolean;
  /** The app was used: one runs when the review today is held to is a week old. */
  catchUp?: boolean;
  /** The entries a review's Adaptive Window reads its Logged Days from. */
  entries?: readonly WindowEntry[];
}): Review | undefined {
  if (profile === undefined || !weighIns.some((weighIn) => weighIn.day <= today)) return undefined;
  const heldTo = reviewFor(reviews, today);
  const heldToday = heldTo?.day === today;
  const asked =
    weighedIn === 'replaced' ||
    (weighedIn === 'today' && heldToday) ||
    (removedFrom !== undefined &&
      heldToday &&
      trendWeight(removedFrom) !== trendWeight(weighIns)) ||
    (weighedIn !== undefined && heldTo?.heldReason === 'no weigh-in') ||
    goalSet ||
    goalEnded ||
    (catchUp && heldTo !== undefined && daysBetween(heldTo.day, today) >= 7) ||
    (byHand && !heldToday);
  if (reviews.length > 0 && !asked) return undefined;
  const review = newReview(profile, weighIns, today, goal, { reviews, entries });
  return setsTargets(review.maintenanceKcal) ? review : undefined;
}

/**
 * The maintenance on `day`, as `2026-11-24`, in kcal a day, unrounded: the seed from the Profile and
 * the Trend Weight of the weigh-ins, oldest first. Undefined without a weigh-in.
 */
export function maintenanceOn(
  profile: Profile,
  weighIns: readonly WeighIn[],
  day: string,
): number | undefined {
  const trendKg = trendWeight(weighIns);
  return trendKg === undefined ? undefined : seedMaintenance(profile, trendKg, day);
}

/** A whole figure's move between two reviews. */
type Move = { from: number; to: number };

/** What a review changed: `day` is that review's, and each figure that moved is given. */
export type TargetsChanged = { day: string; budgetKcal?: Move; proteinFloorG?: Move };

/**
 * What the review `today` stands on changed from the one before it, each figure rounded to the whole:
 * the budget, the floor, or both. Undefined with fewer than two reviews standing on today, when
 * neither moved, or when that review's card is among `closed`, the days of those the user closed.
 */
export function targetsChanged(
  reviews: readonly Review[],
  today: string,
  closed: readonly string[] = [],
): TargetsChanged | undefined {
  const standing = reviews.filter((review) => review.day <= today);
  const latest = standing[standing.length - 1];
  const before = standing[standing.length - 2];
  if (latest === undefined || before === undefined || closed.includes(latest.day)) return undefined;
  const budget = moved(before.budgetKcal, latest.budgetKcal);
  const floor = moved(before.proteinFloorG, latest.proteinFloorG);
  if (budget === undefined && floor === undefined) return undefined;
  return {
    day: latest.day,
    ...(budget && { budgetKcal: budget }),
    ...(floor && { proteinFloorG: floor }),
  };
}

/** The move from one figure to another as both are shown, whole; undefined where they read the same. */
function moved(from: number, to: number): Move | undefined {
  const shown = { from: Math.round(from), to: Math.round(to) };
  return shown.from === shown.to ? undefined : shown;
}

/** The protein a day should reach at least, per kg of Trend Weight. */
const PROTEIN_G_PER_KG = 2;

/**
 * The review run on `day`, as `2026-11-24`, from the Profile and the weigh-ins oldest first. The budget
 * is maintenance less the Goal's daily deficit, and maintenance without a Goal. Setup must be complete:
 * there is no review without a weigh-in.
 */
export function newReview(
  profile: Profile,
  weighIns: readonly WeighIn[],
  day: string,
  goal?: Goal,
  history: {
    /** The reviews already kept, whose latest before `day` a hold keeps. */
    reviews: readonly Review[];
    /** The entries its Adaptive Window's Logged Days are read from. */
    entries: readonly WindowEntry[];
  } = { reviews: [], entries: [] },
): Review {
  const trendKg = trendWeight(weighIns.filter((weighIn) => weighIn.day <= day));
  if (trendKg === undefined) throw new Error('A review needs a weigh-in');
  const maintenance = reviewMaintenance({ profile, weighIns, day, ...history });
  const maintenanceKcal = maintenance.kcal;
  // A Goal never takes the budget under the Budget Floor, nor under maintenance where that is lower.
  const budgetKcal =
    goal === undefined
      ? maintenanceKcal
      : Math.max(
          maintenanceKcal - dailyDeficit(goal.rateKgPerWeek),
          Math.min(BUDGET_FLOOR_KCAL, maintenanceKcal),
        );
  return {
    day,
    basis: maintenance.basis,
    ...(maintenance.heldReason && { heldReason: maintenance.heldReason }),
    trendKg,
    maintenanceKcal,
    budgetKcal,
    proteinFloorG: PROTEIN_G_PER_KG * trendKg,
  };
}
