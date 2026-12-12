import type { WindowEntry } from './adaptive';
import { daysBefore, daysBetween } from './day';
import { totalsOf } from './dailyLog';
import { loggedDays } from './entry';
import { plannedWeightOn, type Goal } from './goal';
import { reviewFor } from './heldTo';
import type { Review } from './review';
import { pastBudget } from './verdict';
import { trendByDay } from './trend';
import type { WeighIn } from './weighIn';

/**
 * One day of the Weight Timeline (CONTEXT.md): its Weigh-in in kg, none on a day without one, and
 * the Trend Weight over the Weigh-ins on or before it, unrounded, and the running Goal's Planned
 * Weight, none on a day without one.
 */
export type TimelineDay = { day: string; kg?: number; trend: number; planned?: number };

/**
 * A day's Calories on the Weight Timeline (CONTEXT.md): none on a day not logged; the Calorie Budget
 * of the Weekly Review that held it, none before the first; its standing against that budget; and
 * whether its Entries are estimates alone.
 */
export type DayCalories = {
  calories?: number;
  budgetKcal?: number;
  standing?: 'within' | 'slightly over' | 'over budget';
  estimated?: true;
};

/** A day's Calories, from the entries' days and kcal and the Weekly Reviews. */
export function intakeOn(
  day: string,
  entries: readonly WindowEntry[],
  reviews: readonly Review[],
): DayCalories {
  const logged = entries.filter((entry) => entry.day === day);
  const totals = totalsOf(logged);
  const calories = logged.length === 0 ? undefined : totals.calories;
  const budgetKcal = reviewFor(reviews, day)?.budgetKcal;
  return {
    calories,
    budgetKcal,
    standing:
      budgetKcal === undefined || calories === undefined
        ? undefined
        : (pastBudget(calories, budgetKcal) ?? 'within'),
    estimated: totals.estimated || undefined,
  };
}

/** The longest window the Weight Timeline is shown over, in days ending today. */
export const LONGEST_TIMELINE_DAYS = 90;

/** The first day of the Weight Timeline's longest window ending `today`, as `2026-12-12`. */
export const timelineFrom = (today: string) => daysBefore(today, LONGEST_TIMELINE_DAYS - 1);

/**
 * The Weight Timeline's Calories over its `days`, oldest first, from the entries' days and kcal and
 * the Weekly Reviews: each day's, and how many of the days are Logged Days (CONTEXT.md).
 */
export function caloriesOver(
  days: readonly string[],
  entries: readonly WindowEntry[],
  reviews: readonly Review[],
) {
  const window = new Set(days);
  const logged = entries.filter(({ day }) => window.has(day));
  return {
    days: days.map((day) => intakeOn(day, logged, reviews)),
    loggedDays: loggedDays(logged),
  };
}

/** The lightest and heaviest kg the Weight Timeline's days hold, over their Weigh-ins and trend. */
export function weightSpan(days: readonly TimelineDay[]): {
  lightestKg: number;
  heaviestKg: number;
} {
  const kgs = days
    .flatMap(({ kg, trend, planned }) => [kg, trend, planned])
    .filter((v) => v !== undefined);
  return { lightestKg: Math.min(...kgs), heaviestKg: Math.max(...kgs) };
}

/** The most kcal the days' Calories and budgets reach, the top of the scale their bars stand on. */
export function caloriesSpan(days: readonly DayCalories[]): { highestKcal: number } {
  const kcals = days
    .flatMap(({ calories, budgetKcal }) => [calories, budgetKcal])
    .filter((v) => v !== undefined);
  return { highestKcal: Math.max(...kcals) };
}

/**
 * The Weight Timeline over `daysShown` days ending `today`, as `2026-12-10`, from weigh-ins oldest
 * first (CONTEXT.md): a window that opens before the first Weigh-in starts at it, each day with
 * `goal`'s Planned Weight. None before the second Weigh-in, since a line needs two points.
 */
export function weightTimeline(
  weighIns: readonly WeighIn[],
  today: string,
  daysShown: number,
  goal?: Goal,
): [TimelineDay, ...TimelineDay[]] | undefined {
  if (weighIns.length < 2) return undefined;
  // There are two weigh-ins, so there is a first.
  const first = weighIns[0] as WeighIn;
  const length = Math.min(daysShown, daysBetween(first.day, today) + 1);
  const trendOn = trendByDay(weighIns);
  // At least the first weigh-in's day; the window starts there at the earliest, so each day has a
  // weigh-in on or before it.
  return Array.from({ length }, (_, i) => {
    const day = daysBefore(today, length - 1 - i);
    return {
      day,
      kg: weighIns.find((weighIn) => weighIn.day === day)?.kg,
      trend: trendOn(day),
      planned: goal && plannedWeightOn(goal, day),
    };
  }) as [TimelineDay, ...TimelineDay[]];
}
