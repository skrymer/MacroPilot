/** In kg: under this a weight is a slip, not a body. */
export const MIN_WEIGHT_KG = 20;

/** In kg: over this, the same. */
export const MAX_WEIGHT_KG = 400;

/** The user's weight on one day, as `2026-11-24`. A day has at most one. */
export type WeighIn = { day: string; kg: number };

/** Judged on `today`, as `2026-11-24`. */
export function newWeighIn(weighIn: WeighIn, today: string): WeighIn {
  if (weighIn.day > today) throw new Error('A weigh-in is for today or a day before it');
  if (!isWeight(weighIn.kg)) {
    throw new Error(`A weight is from ${MIN_WEIGHT_KG} to ${MAX_WEIGHT_KG} kg`);
  }
  return weighIn;
}

/** The weigh-in of `day`, as `2026-11-24`, if there is one. */
export const weighInOn = (weighIns: readonly WeighIn[], day: string): WeighIn | undefined =>
  weighIns.find((weighIn) => weighIn.day === day);

/**
 * What a weigh-in saved for `day`, as `2026-11-24`, on `today` is to today's review, against the
 * weigh-ins kept before it: one replacing today's own, today's first, or the first of a past day.
 */
export const weighingIn = (
  before: readonly WeighIn[],
  day: string,
  today: string,
): 'first' | 'today' | 'replaced' => {
  if (day !== today) return 'first';
  return weighInOn(before, day) === undefined ? 'today' : 'replaced';
};

/**
 * Whether one of `weighIns` can be removed: never the last left, which is only corrected, so Setup
 * once complete stays complete (CONTEXT.md, *Weigh-in*).
 */
export const isRemovable = (weighIns: readonly WeighIn[]) => weighIns.length > 1;

/** In kg, the ends included. */
export const isWeight = (kg: number) => kg >= MIN_WEIGHT_KG && kg <= MAX_WEIGHT_KG;
