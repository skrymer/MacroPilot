import { DAYS_A_WEEK, daysBetween } from './day';
import { setsTargets } from './maintenance';
import { trendWeight } from './trend';
import type { WeighIn } from './weighIn';

/** The energy in a kg of body fat, which a rate of loss is reckoned in. */
const KCAL_PER_KG = 7700;

/**
 * A weight to lose down to, at a rate: from the Trend Weight on the day it was set, as
 * `2026-11-24`. One at a time; setting another replaces it.
 */
export type Goal = {
  setOn: string;
  startKg: number;
  targetKg: number;
  rateKgPerWeek: number;
  /** As `2026-11-21`: the day it was Reached, kept whatever the trend does on later days. */
  reachedOn?: string;
};

/**
 * Maintenance Mode (CONTEXT.md): no Goal `running` and one in `past`, newest first, ended; since
 * the day that one was reached, when it was. Undefined otherwise.
 */
export function maintenanceSince(
  running: Goal | undefined,
  past: readonly Goal[],
): { since?: string } | undefined {
  const [ended] = past;
  if (running !== undefined || ended === undefined) return undefined;
  return ended.reachedOn === undefined ? {} : { since: ended.reachedOn };
}

/**
 * What a weigh-in on `day`, as `2026-11-21`, changes of whether the running `goal` is Reached, from
 * the weigh-ins oldest first: the day it is now reached on, undefined when it no longer is. Nothing
 * when it does not change, or no Goal runs.
 */
export function reachedChange(
  goal: Goal | undefined,
  weighIns: readonly WeighIn[],
  day: string,
): { reachedOn: string | undefined } | undefined {
  if (goal === undefined) return undefined;
  const now = reachedOn(goal, weighIns, day);
  return now === goal.reachedOn ? undefined : { reachedOn: now };
}

/**
 * The day `goal` is Reached, judged on `day`, as `2026-11-21`, from the weigh-ins oldest first: the
 * one it was, or `day` once the Trend Weight is at or below its target (CONTEXT.md, *Reached*). A
 * Goal reached on `day` itself is judged again, so a weigh-in replaced that day can undo it.
 */
export function reachedOn(
  goal: Goal,
  weighIns: readonly WeighIn[],
  day: string,
): string | undefined {
  if (goal.reachedOn !== undefined && goal.reachedOn !== day) return goal.reachedOn;
  const trendKg = trendWeight(weighIns);
  return trendKg !== undefined && trendKg <= goal.targetKg ? day : undefined;
}

/**
 * In kg: where `goal` plans the Trend Weight on `day`, as `2026-11-21` (CONTEXT.md, *Planned
 * Weight*). None before the day it was set.
 */
export function plannedWeightOn(goal: Goal, day: string): number | undefined {
  const days = daysBetween(goal.setOn, day);
  if (days < 0) return undefined;
  return Math.max(goal.startKg - (goal.rateKgPerWeek * days) / DAYS_A_WEEK, goal.targetKg);
}

/** A Goal set on `day`, from the Trend Weight and maintenance then. */
export function newGoal(
  said: { targetKg: number; rateKgPerWeek: number },
  now: { trendKg: number; maintenanceKcal: number },
  day: string,
): Goal {
  if (!isTargetWeight(said.targetKg, now.trendKg)) {
    throw new Error('A Goal needs a target weight above 0 and below the Trend Weight');
  }
  if (!isRate(said.rateKgPerWeek)) {
    throw new Error(`A rate is from ${MIN_RATE_KG_A_WEEK} to ${MAX_RATE_KG_A_WEEK} kg a week`);
  }
  if (!leavesFood(said.rateKgPerWeek, now.maintenanceKcal)) {
    throw new Error(
      `A rate whose deficit would take the budget under ${BUDGET_FLOOR_KCAL} kcal a day`,
    );
  }
  return {
    setOn: day,
    startKg: now.trendKg,
    targetKg: said.targetKg,
    rateKgPerWeek: said.rateKgPerWeek,
  };
}

/** In kg a week: slower than this a Goal is maintenance in all but name. */
export const MIN_RATE_KG_A_WEEK = 0.05;

/** In kg a week: faster than this risks losing muscle. */
export const MAX_RATE_KG_A_WEEK = 1.5;

/** In kg a week, the ends included. */
export const isRate = (rateKgPerWeek: number) =>
  rateKgPerWeek >= MIN_RATE_KG_A_WEEK && rateKgPerWeek <= MAX_RATE_KG_A_WEEK;

/** Which end of the rates a rate, in kg a week, is past: slower than the least, or faster than the most. */
export const ratePast = (rateKgPerWeek: number): 'least' | 'most' | undefined =>
  rateKgPerWeek < MIN_RATE_KG_A_WEEK
    ? 'least'
    : rateKgPerWeek > MAX_RATE_KG_A_WEEK
      ? 'most'
      : undefined;

/** In kg: a weight to lose down to, from the Trend Weight. */
export const isTargetWeight = (targetKg: number, trendKg: number) =>
  targetKg > 0 && targetKg < trendKg;

/** In kcal a day: the least a Goal may leave of maintenance (ADR 0013). */
export const BUDGET_FLOOR_KCAL = 1000;

/**
 * Whether a rate, in kg a week, leaves of a maintenance, in kcal a day, at least the Budget Floor.
 */
export const leavesFood = (rateKgPerWeek: number, maintenanceKcal: number) =>
  dailyDeficit(rateKgPerWeek) <= maintenanceKcal - BUDGET_FLOOR_KCAL;

/**
 * What a maintenance, in kcal a day, leaves for a Goal: no budget at all where it is not above 0, no
 * room where even the slowest rate would pass the floor, or room.
 */
export const goalRoom = (maintenanceKcal: number): 'no budget' | 'no room' | 'room' =>
  !setsTargets(maintenanceKcal) ? 'no budget' : roomForGoal(maintenanceKcal) ? 'room' : 'no room';

/** Whether a maintenance, in kcal a day, leaves room for any Goal: the slowest rate keeps the floor. */
export const roomForGoal = (maintenanceKcal: number) =>
  leavesFood(MIN_RATE_KG_A_WEEK, maintenanceKcal);

/**
 * In kg a week: the fastest rate whose deficit keeps the Budget Floor at a maintenance, in kcal a
 * day, rounded down to two places so that it is itself accepted.
 */
export function fastestRate(maintenanceKcal: number): number {
  const hundredths = Math.floor(
    (((maintenanceKcal - BUDGET_FLOOR_KCAL) * DAYS_A_WEEK) / KCAL_PER_KG) * 100,
  );
  // Float noise can leave the quotient a hair under a rate that is exactly accepted.
  const next = (hundredths + 1) / 100;
  return leavesFood(next, maintenanceKcal) ? next : hundredths / 100;
}

/**
 * Whether a running Goal's deficit is a Reduced Deficit at a maintenance, in kcal a day: there is a
 * Goal, and its whole deficit would take the budget under the Budget Floor. No Goal, nothing reduced.
 */
export const isReduced = (goal: Goal | undefined, maintenanceKcal: number) =>
  goal !== undefined && !leavesFood(goal.rateKgPerWeek, maintenanceKcal);

/** The kcal a day a rate of loss takes, in kg a week. */
export const dailyDeficit = (rateKgPerWeek: number) => (rateKgPerWeek * KCAL_PER_KG) / DAYS_A_WEEK;
