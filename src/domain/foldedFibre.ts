import { alcoholPer100g } from './abv';
import { caloriesPer100g } from './food';
import type { ProductOffered } from './product';

/** Far past any label's figures, and far above the noise of subtracting two 15-digit ones. */
const NOISE_FREE = 1e9;

/** The share of the stated kcal a reading may miss by and still be the label's (the reference's 5%). */
export const FIBRE_FOLDED_TOLERANCE = 0.05;

/** The carbohydrate and the fibre a product offers, and the carbohydrate as given where it was adjusted. */
type Offered = Pick<ProductOffered, 'carbohydrate' | 'carbohydrateAsGiven' | 'fibre'>;

/**
 * Folded-in fibre (CONTEXT.md): the stated kcal decides whether the carbohydrate counted the fibre in,
 * so the lower figure is offered, and whether the fibre is offered at all, so a scan never lands
 * further from its label than one without fibre. Without stated kcal, or with a macro not stated,
 * nothing is adjusted and no fibre is offered.
 */
export function foldedFibre(product: ProductOffered): Offered {
  const { carbohydrate, fibre } = product;
  const notOffered = { carbohydrate, carbohydrateAsGiven: undefined, fibre: undefined };
  // These guards (and `kcalGap`'s) narrow the types and say what a figure not stated is: not offered.
  // Taken out, the arithmetic over a missing figure is NaN, every comparison with it is false, and the
  // answer is the same, so no test can tell them apart (Stryker's equivalent mutants on #326).
  if (carbohydrate === undefined || fibre === undefined) return notOffered;
  // The carbohydrate as given with no fibre energy: the reading a scan without fibre would save.
  const withoutFibre = kcalGap(product, carbohydrate, undefined);
  if (withoutFibre === undefined) return notOffered;
  const vouchesFor = (reading: number) => {
    const withFibre = kcalGap(product, reading, fibre);
    return (
      withFibre !== undefined && withinTolerance(product, withFibre) && withFibre < withoutFibre
    );
  };
  const asGivenGap = kcalGap(product, carbohydrate, fibre);
  const lower = Math.round((carbohydrate - fibre) * NOISE_FREE) / NOISE_FREE;
  const folded =
    asGivenGap !== undefined &&
    !withinTolerance(product, asGivenGap) &&
    lower >= 0 &&
    vouchesFor(lower);
  if (folded) return { carbohydrate: lower, carbohydrateAsGiven: carbohydrate, fibre };
  return vouchesFor(carbohydrate) ? { ...notOffered, fibre } : notOffered;
}

/** A product's carbohydrate less its fibre, where the stated kcal says the fibre was folded in. */
export const adjustedCarbohydrate = (product: ProductOffered): number | undefined => {
  const offered = foldedFibre(product);
  return offered.carbohydrateAsGiven === undefined ? undefined : offered.carbohydrate;
};

/** A product's fibre, where the stated kcal vouches for a reading of its carbohydrate. */
export const offeredFibre = (product: ProductOffered): number | undefined =>
  foldedFibre(product).fibre;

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

/** Whether a gap is within the tolerance of the stated kcal (a gap exists only where it is stated). */
const withinTolerance = ({ statedKcal = 0 }: ProductOffered, gap: number) =>
  gap <= FIBRE_FOLDED_TOLERANCE * statedKcal;
