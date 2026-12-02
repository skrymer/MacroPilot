import type { Food } from './food';

/** The foods whose name holds the query, in the order given. */
export function narrowFoods<F extends Pick<Food, 'name'>>(foods: F[], query: string): F[] {
  const needle = fold(query);
  return foods.filter((food) => fold(food.name).includes(needle));
}

/** A name as a user can be expected to type it: no case, no accents. */
function fold(text: string): string {
  return text
    .trim()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}
