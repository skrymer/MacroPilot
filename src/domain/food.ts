import type { Tag } from './tag';

/** Grams of each per 100 g of a food. Fibre and alcohol are undefined where not stated, which is not zero. */
export type Macros = {
  protein: number;
  carbohydrate: number;
  fat: number;
  fibre?: number;
  alcohol?: number;
};

/**
 * `barcode` is the one scanned from its packet, as read; absent when none was. `commonKey` is the AFCD
 * key of the Common food it was made from, kept whatever it is renamed or corrected to; absent when it
 * was not. Never both: a barcode names one packaged product, and a Common food is an everyday food.
 */
export type NewFood = { name: string; macros: Macros; barcode?: string; commonKey?: string };

/** A kept Food; its Tags alphabetical, as a store lists them. */
export type Food = NewFood & { id: number; tags?: readonly Tag[] };

/** Ignoring case, in the phone's own alphabet; foods of one name stay in the order they came in. */
export function inNameOrder<Named extends { name: string }>(foods: readonly Named[]): Named[] {
  const { compare } = new Intl.Collator(undefined, { sensitivity: 'accent' });
  return [...foods].sort((a, b) => compare(a.name.trim(), b.name.trim()));
}

export const isFoodName = (name: string) => name.trim() !== '';

/** Of grams or calories: none is an amount. */
export const isAmount = (figure: number) => Number.isFinite(figure) && figure >= 0;

/** The name is kept as typed. */
export function newFood(food: NewFood): NewFood {
  if (!isFoodName(food.name)) throw new Error('A food needs a name');
  if (food.commonKey && food.barcode) throw new Error('A food from the catalog carries no barcode');
  // Not stated is judged as nothing wrong for these two alone: the others are always stated.
  const { fibre = 0, alcohol = 0 } = food.macros;
  for (const [macro, grams] of Object.entries({ ...food.macros, fibre, alcohol })) {
    if (!isAmount(grams)) throw new Error(`${macro} must be 0 or more`);
  }
  return food;
}

const KCAL_PER_GRAM: Required<Macros> = {
  protein: 4,
  carbohydrate: 4,
  fat: 9,
  fibre: 2,
  alcohol: 7,
};

/** Each Macro the same in both, a Not stated one included: every Macro there is, as Calories count them. */
export const sameMacros = (a: Macros, b: Macros) =>
  (Object.keys(KCAL_PER_GRAM) as (keyof Macros)[]).every((macro) => a[macro] === b[macro]);

/** Unrounded: what so many grams hold of a figure given per 100 g. */
export const atGrams = (per100g: number, grams: number) => (per100g * grams) / 100;

/** Unrounded: the calories so many grams of a food hold, as an Entry of them states them. */
export const caloriesAt = (macros: Macros, grams: number) =>
  atGrams(caloriesPer100g(macros), grams);

/**
 * A figure to the nearest tenth, as a number, as a filled field reads it: 1.45, held just under the
 * half, is 1.4. It rounds as `oneDecimal` in `src/components/figures.ts` does, so a field and the note
 * beside it read one figure alike.
 */
export const toATenth = (figure: number) => Number(figure.toFixed(1));

/** Unrounded. A figure not stated adds none. */
export function caloriesPer100g({ protein, carbohydrate, fat, fibre, alcohol }: Macros): number {
  return (
    KCAL_PER_GRAM.protein * protein +
    KCAL_PER_GRAM.carbohydrate * carbohydrate +
    KCAL_PER_GRAM.fat * fat +
    KCAL_PER_GRAM.fibre * (fibre ?? 0) +
    KCAL_PER_GRAM.alcohol * (alcohol ?? 0)
  );
}
