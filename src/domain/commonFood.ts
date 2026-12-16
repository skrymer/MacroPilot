import catalog from './commonFoods.json';
import { inNameOrder, type Food, type Macros } from './food';
import { logFilter, narrowFoods } from './foodFilter';

/** A row of the AFCD as the catalog holds it: grams per 100 g, as FSANZ states them. */
export type AfcdRow = {
  key: string;
  name: string;
  protein: number;
  availableCarbohydrate: number;
  fat: number;
  /** Null where the AFCD gives none. */
  totalDietaryFibre: number | null;
};

/** An everyday food of the catalog, by its AFCD key (CONTEXT.md, *Common food*). */
export type CommonFood = { key: string; name: string; macros: Macros };

/**
 * To the nearest tenth as a filled field reads a figure (`toATenth`), so a figure stated just under a
 * half, as 1.45 is held, goes down: ADR 0019, as the Lookup's figures are.
 */
const toATenth = (grams: number) => Number(grams.toFixed(1));

/** No Common food is a drink, so none states Alcohol. */
export function commonFoodOf(row: AfcdRow): CommonFood {
  const { key, name, protein, availableCarbohydrate, fat, totalDietaryFibre } = row;
  return {
    key,
    name,
    macros: {
      protein: toATenth(protein),
      carbohydrate: toATenth(availableCarbohydrate),
      fat: toATenth(fat),
      ...(totalDietaryFibre !== null && { fibre: toATenth(totalDietaryFibre) }),
    },
  };
}

/** The Common foods Log's filter offers below the user's Foods: those whose name holds the query, folded as Log's filter folds. */
export function offeredCommonFoods(
  catalog: readonly CommonFood[],
  query: string,
  tagId: number | undefined,
): CommonFood[] {
  // The catalog is never listed unasked (CONTEXT.md, *Common food*), and carries no Tags.
  if (query.trim() === '' || tagId !== undefined) return [];
  return inNameOrder(narrowFoods([...catalog], query));
}

/** Log's filter over the user's Foods and the catalog: what each offers, and whether neither offers anything. */
export function logOffer<F extends Pick<Food, 'name' | 'tags'>>(
  foods: F[],
  catalog: readonly CommonFood[],
  query: string,
  tagId: number | undefined,
) {
  const filter = logFilter(foods, query, tagId);
  const common = offeredCommonFoods(catalog, filter.query, filter.tag?.id);
  return {
    ...filter,
    common,
    nothingMatched: filter.listed.length === 0 && common.length === 0,
  };
}

/** The catalog that ships with the app, in no order. */
export const COMMON_FOODS: readonly CommonFood[] = catalog.map(commonFoodOf);
