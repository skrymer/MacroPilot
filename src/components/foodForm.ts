import { z } from 'zod';

import { abvOf, alcoholPer100g, isAbv, MAX_ABV } from '@/domain/abv';
import { isFoodName, type Food, type NewFood } from '@/domain/food';
import type { ProductOffered } from '@/domain/product';

import { grams, toATenth } from './figures';
import { optionalAmount } from './figureText';
import { tagFields } from './tagFields';

const macro = (name: string) =>
  optionalAmount(name).pipe(z.number(`Enter ${name.toLowerCase()} per ${grams(100)}`));

/** A food as it is typed: grams per 100 g, with alcohol in percent by volume as a label gives it. */
export const foodForm = z.object({
  name: z.string().refine(isFoodName, 'Enter a name for this food'),
  protein: macro('Protein'),
  carbohydrate: macro('Carbohydrate'),
  fat: macro('Fat'),
  fibre: optionalAmount('Fibre'),
  abv: optionalAmount('Alcohol').refine(
    (abv) => abv === undefined || isAbv(abv),
    `ABV can’t be over ${MAX_ABV}%`,
  ),
});

/** A food form's fields from the top, each with its label: Add food and Edit food draw these. */
export const FOOD_FIELDS = [
  ['name', 'Name'],
  ['protein', `Protein per ${grams(100)}`],
  ['carbohydrate', `Carbohydrate per ${grams(100)}`],
  ['fat', `Fat per ${grams(100)}`],
  ['fibre', `Fibre per ${grams(100)}, optional`],
  ['abv', 'Alcohol % volume, optional'],
] as const;

/** Their names, in that order: the order a refused food form's first fault is found in. */
export const FOOD_FIELD_NAMES = FOOD_FIELDS.map(([name]) => name);

/** The food form with its Tags: the chosen, the New tags and the New tag's text are the form's. */
export const taggedFoodForm = foodForm.extend(tagFields.shape);

/**
 * A figure as a field shows it, to the nearest tenth (of a gram, of a percent for alcohol), rounded
 * as the filled note rounds the same figures: blank where none is stated, never 0.
 */
const fieldText = (figure?: number) => (figure === undefined ? '' : String(toATenth(figure)));

/** A product as the form would have it typed, its figures named one by one as `foodOf` reads them. */
export function formOf(product: ProductOffered): z.input<typeof foodForm> {
  return {
    name: product.name,
    protein: fieldText(product.protein),
    carbohydrate: fieldText(product.carbohydrate),
    fat: fieldText(product.fat),
    fibre: fieldText(product.fibre),
    abv: fieldText(product.abv),
  };
}

/**
 * A kept Food, or a Common food, as the form would have it typed: each Macro to a tenth, blank where
 * not stated.
 */
export function formOfFood({
  name,
  macros,
}: Pick<Food, 'name' | 'macros'>): z.input<typeof foodForm> {
  return {
    name,
    protein: fieldText(macros.protein),
    carbohydrate: fieldText(macros.carbohydrate),
    fat: fieldText(macros.fat),
    fibre: fieldText(macros.fibre),
    abv: fieldText(macros.alcohol === undefined ? undefined : abvOf(macros.alcohol)),
  };
}

/**
 * The food an edited form said: a figure left as its field showed it (the stored one to a tenth) is
 * the stored figure, so that saving a new name does not round the Macros past the tenth.
 */
export function foodAsEdited(said: z.output<typeof foodForm>, stored: Food): NewFood {
  const asked = foodOf(said);
  // The figure is as its field showed it, to a tenth, as `formOfFood` fills it.
  const leftAsShown = (was?: number, now?: number) => was !== undefined && now === toATenth(was);
  const keep = (was: number | undefined, now: number | undefined) =>
    leftAsShown(was, now) ? was : now;
  const { protein, carbohydrate, fat, fibre, alcohol } = stored.macros;
  // No alcohol is NaN, which no typed percent equals.
  const shownAbv = abvOf(alcohol ?? Number.NaN);
  return {
    name: asked.name,
    macros: {
      protein: keep(protein, asked.macros.protein)!,
      carbohydrate: keep(carbohydrate, asked.macros.carbohydrate)!,
      fat: keep(fat, asked.macros.fat)!,
      fibre: keep(fibre, asked.macros.fibre),
      alcohol: leftAsShown(shownAbv, said.abv) ? alcohol : asked.macros.alcohol,
    },
  };
}

/** The food a form said. Its figures are named one by one, so that no percent is kept as grams. */
export function foodOf(said: z.output<typeof foodForm>): NewFood {
  const { name, protein, carbohydrate, fat, fibre, abv } = said;
  const alcohol = abv === undefined ? undefined : alcoholPer100g(abv);
  return { name, macros: { protein, carbohydrate, fat, fibre, alcohol } };
}
