import catalog from './commonFoods.json';
import { inNameOrder, newFood, toATenth, type Food, type Macros, type NewFood } from './food';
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
 * No Common food is a drink, so none states Alcohol. Each figure is to the nearest tenth as a filled
 * field reads it, so a figure stated just under a half, as 1.45 is held, goes down: ADR 0019, as the
 * Lookup's figures are.
 */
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
  return inNameOrder(narrowFoods(catalog, query));
}

/**
 * Log's filter over the user's Foods and the catalog: what each offers, and whether neither offers
 * anything. A Common food made one of `foods` is listed only as that Food, and not at all where that
 * Food is in `leaveOut`, which narrows only the Foods listed; `offered` is the Foods left in. Over Foods
 * not read (`null`), nothing is offered and nothing is claimed: any Common food may already be one of
 * them.
 */
export function logOffer<F extends Pick<Food, 'id' | 'name' | 'tags' | 'commonKey'>>(
  foods: F[] | null,
  catalog: readonly CommonFood[],
  query: string,
  tagId: number | undefined,
  leaveOut?: ReadonlySet<number>,
) {
  if (foods === null) {
    return {
      ...logFilter([], query, tagId),
      offered: [],
      common: [],
      nothingMatched: false,
      findable: false,
    };
  }
  const kept = foods.filter(({ id }) => !leaveOut?.has(id));
  const filter = logFilter(kept, query, tagId);
  const common = notYetFoods(foods, offeredCommonFoods(catalog, filter.query, filter.tag?.id));
  return {
    ...filter,
    offered: kept,
    common,
    nothingMatched: filter.listed.length === 0 && common.length === 0,
    findable: kept.length > 0 || catalog.length > 0,
  };
}

/**
 * The Common foods Add food's catalog offers: every one not already made one of `foods`, the user's
 * Foods less those Retired, which then fill from it no second time. Over Foods not read (`null`), what
 * it offers is unknown (`null`): any Common food may already be one of them.
 */
export function catalogOffer(
  foods: Pick<Food, 'commonKey'>[] | null,
  catalog: readonly CommonFood[],
  query: string,
): CommonFood[] | null {
  if (foods === null) return null;
  return inNameOrder(notYetFoods(foods, narrowFoods(catalog, query)));
}

/** The Common foods of `commons` that none of `foods` was made from. */
function notYetFoods<C extends Pick<CommonFood, 'key'>>(
  foods: Pick<Food, 'commonKey'>[],
  commons: C[],
): C[] {
  const made = new Set(foods.map(({ commonKey }) => commonKey));
  return commons.filter(({ key }) => !made.has(key));
}

/** The Food a Common food is made as when it is first logged: its name and Macros, linked by its key. */
export function foodOf({ key, name, macros }: CommonFood): NewFood {
  return newFood({ name, macros, commonKey: key });
}

/** The catalog that ships with the app, in no order. */
export const COMMON_FOODS: readonly CommonFood[] = catalog.map(commonFoodOf);

/** The catalog's Common food of this AFCD key, if it holds one. */
export const commonFoodByKey = (key: string | undefined) =>
  COMMON_FOODS.find((common) => common.key === key);
