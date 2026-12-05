import { alcoholPer100g } from './abv';
import { caloriesPer100g } from './food';
import type { ProductOffered } from './product';

/** The share of the stated kcal a reading may miss by and still be the label's (the reference's 5%). */
export const FIBRE_FOLDED_TOLERANCE = 0.05;

/**
 * A product's carbohydrate less its fibre, where the label's stated kcal says the fibre was folded in
 * (CONTEXT.md, **Folded-in fibre**); undefined where it was not, or nothing can say.
 */
export function adjustedCarbohydrate(product: ProductOffered): number | undefined {
  const { carbohydrate, fibre } = product;
  if (carbohydrate === undefined || fibre === undefined) return undefined;
  if (derivesStatedKcal(product, carbohydrate)) return undefined;
  const lower = carbohydrate - fibre;
  return lower >= 0 && vouchesFor(product, lower) ? lower : undefined;
}

/**
 * A product's fibre, where the stated kcal vouches for a reading of its carbohydrate, as given or with
 * the fibre taken out; undefined otherwise, so a scan never lands further from its label than one
 * without fibre.
 */
export function offeredFibre(product: ProductOffered): number | undefined {
  const { carbohydrate } = product;
  const vouched =
    adjustedCarbohydrate(product) !== undefined ||
    (carbohydrate !== undefined && vouchesFor(product, carbohydrate));
  return vouched ? product.fibre : undefined;
}

/** How far the macros, with this carbohydrate and fibre, miss the stated kcal; undefined where they cannot be read. */
function kcalGap(
  { protein, fat, abv, statedKcal }: ProductOffered,
  carbohydrate: number,
  fibre: number | undefined,
): number | undefined {
  if (statedKcal === undefined || protein === undefined || fat === undefined) return undefined;
  const alcohol = abv === undefined ? undefined : alcoholPer100g(abv);
  return Math.abs(caloriesPer100g({ protein, carbohydrate, fat, fibre, alcohol }) - statedKcal);
}

/** Whether the macros with this carbohydrate, fibre counted, come within the tolerance of the stated kcal. */
function derivesStatedKcal(product: ProductOffered, carbohydrate: number): boolean {
  const gap = kcalGap(product, carbohydrate, product.fibre);
  return gap !== undefined && gap <= FIBRE_FOLDED_TOLERANCE * product.statedKcal!;
}

/**
 * Whether this carbohydrate, fibre counted, reproduces the stated kcal and sits closer to it than the
 * carbohydrate as given with no fibre energy: the reading a scan without fibre would save.
 */
function vouchesFor(product: ProductOffered, carbohydrate: number): boolean {
  const withFibre = kcalGap(product, carbohydrate, product.fibre);
  const withoutFibre = kcalGap(product, product.carbohydrate!, undefined);
  if (withFibre === undefined || withoutFibre === undefined) return false;
  return derivesStatedKcal(product, carbohydrate) && withFibre < withoutFibre;
}
