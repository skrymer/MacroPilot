import type { Macros } from './food';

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

/** No Common food is a drink, so none states Alcohol. */
export function commonFoodOf(row: AfcdRow): CommonFood {
  const { key, name, protein, availableCarbohydrate, fat, totalDietaryFibre } = row;
  return {
    key,
    name,
    macros: {
      protein,
      carbohydrate: availableCarbohydrate,
      fat,
      ...(totalDietaryFibre !== null && { fibre: totalDietaryFibre }),
    },
  };
}
