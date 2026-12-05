import { isAbv } from './abv';
import { isAmount, isFoodName } from './food';

/**
 * A product a nutrition source offers for a scanned barcode, before the user reviews it into a Food.
 * Each figure is per 100 g and undefined where the source states none, which is not zero. Alcohol is
 * percent by volume, as a label and the form give it. The stated kcal is a cross-check, never stored:
 * a Food's Calories are worked out from its macros.
 */
export type ProductOffered = {
  name: string;
  barcode: string;
  protein?: number;
  carbohydrate?: number;
  fat?: number;
  fibre?: number;
  abv?: number;
  statedKcal?: number;
  source: 'Open Food Facts';
};

export function productOffered(product: ProductOffered): ProductOffered {
  if (!isFoodName(product.name)) throw new Error('A product needs a name');
  for (const macro of ['protein', 'carbohydrate', 'fat'] as const) {
    const grams = product[macro];
    if (grams !== undefined && !isAmount(grams)) throw new Error(`${macro} must be 0 or more`);
  }
  // A fibre or ABV the domain refuses is a source's slip, not the product's: it is dropped, the rest stands.
  const { fibre, abv } = product;
  return {
    ...product,
    fibre: fibre !== undefined && isAmount(fibre) ? fibre : undefined,
    abv: abv !== undefined && isAbv(abv) ? abv : undefined,
  };
}
