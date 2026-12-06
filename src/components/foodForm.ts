import { z } from 'zod';

import { alcoholPer100g, isAbv, MAX_ABV } from '@/domain/abv';
import { isFoodName, type NewFood } from '@/domain/food';
import type { ProductOffered } from '@/domain/product';

import { grams } from './figures';
import { optionalAmount } from './figureText';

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

/**
 * A figure as a field shows it, to the nearest tenth as `gramsToATenth` rounds it (the filled note
 * quotes the same figures): blank where none is stated, never 0.
 */
const text = (figure?: number) => (figure === undefined ? '' : String(Number(figure.toFixed(1))));

/** A product as the form would have it typed, its figures named one by one as `foodOf` reads them. */
export function formOf(product: ProductOffered): z.input<typeof foodForm> {
  return {
    name: product.name,
    protein: text(product.protein),
    carbohydrate: text(product.carbohydrate),
    fat: text(product.fat),
    fibre: text(product.fibre),
    abv: text(product.abv),
  };
}

/** The food a form said. Its figures are named one by one, so that no percent is kept as grams. */
export function foodOf(said: z.output<typeof foodForm>): NewFood {
  const { name, protein, carbohydrate, fat, fibre, abv } = said;
  const alcohol = abv === undefined ? undefined : alcoholPer100g(abv);
  return { name, macros: { protein, carbohydrate, fat, fibre, alcohol } };
}
