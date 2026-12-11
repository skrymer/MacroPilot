import { daysBetween } from './day';
import { atGrams, caloriesPer100g, isAmount, type Food } from './food';

/** What was eaten of a Food on a day, its figures as they were when it was logged. */
export type WeighedEntry = {
  day: string;
  foodId: number;
  grams: number;
  calories: number;
  protein: number;
};

/** What was eaten on a day and could not be weighed. Protein is undefined where not stated, which is not zero. */
export type EstimatedEntry = {
  day: string;
  label: string;
  calories: number;
  protein?: number;
};

export type Entry = WeighedEntry | EstimatedEntry;

/** An estimate is the one with a label of its own. */
export function isEstimated(entry: { calories: number; label?: string }): entry is EstimatedEntry {
  return entry.label !== undefined;
}

export const isLabel = (label: string) => label.trim() !== '';

/** The Logged Days among `entries`: a day with an Entry, one of 0 kcal included (CONTEXT.md). */
export const loggedDays = (entries: readonly Pick<Entry, 'day'>[]) =>
  new Set(entries.map(({ day }) => day)).size;

/** The fewest calories an estimate has, so that none is kept as nothing (the user's word, 26 November 2026). */
export const LEAST_ESTIMATED_CALORIES = 1;

export const isEstimatedCalories = (calories: number) =>
  isAmount(calories) && calories >= LEAST_ESTIMATED_CALORIES;

/** The label is kept as typed. */
export function estimatedEntry(estimate: Omit<EstimatedEntry, 'day'>, day: string): EstimatedEntry {
  const { label, calories, protein } = estimate;
  if (!isLabel(label)) throw new Error('An estimate needs a label');
  if (!isEstimatedCalories(calories)) {
    throw new Error(`calories must be ${LEAST_ESTIMATED_CALORIES} or more`);
  }
  if (protein !== undefined && !isAmount(protein)) throw new Error('protein must be 0 or more');
  return { day, label, calories, protein };
}

/** The entry, as it may be logged on `today`: tomorrow is the furthest ahead an Entry can be dated. */
export function loggable<E extends Entry>(entry: E, today: string): E {
  if (daysBetween(today, entry.day) > 1) {
    throw new Error(
      `an Entry can be dated no later than tomorrow (was ${entry.day}, today is ${today})`,
    );
  }
  return entry;
}

export const isPortion = (grams: number) => Number.isFinite(grams) && grams > 0;

/**
 * The Weighed Entry with its grams corrected: the calories and protein it was logged with, scaled to
 * the new grams, never worked out from its Food as it stands now. Unrounded.
 */
export function correctedGrams(entry: WeighedEntry, grams: number): WeighedEntry {
  if (!isPortion(grams)) throw new Error('grams must be more than 0');
  const scale = grams / entry.grams;
  return {
    ...entry,
    grams,
    calories: entry.calories * scale,
    protein: entry.protein * scale,
  };
}

/** Unrounded. */
export function weighedEntry(food: Food, grams: number, day: string): WeighedEntry {
  if (!isPortion(grams)) throw new Error('grams must be more than 0');
  const eaten = (per100g: number) => atGrams(per100g, grams);
  return {
    day,
    foodId: food.id,
    grams,
    calories: eaten(caloriesPer100g(food.macros)),
    protein: eaten(food.macros.protein),
  };
}
