import type { Food } from './food';

/** The foods whose name holds the query and, with a Tag chosen, that carry it, in the order given. */
export function narrowFoods<F extends Pick<Food, 'name' | 'tags'>>(
  foods: F[],
  query: string,
  tagId?: number,
): F[] {
  const needle = fold(query);
  return foods.filter(
    (food) =>
      fold(food.name).includes(needle) &&
      (tagId === undefined || (food.tags ?? []).some((tag) => tag.id === tagId)),
  );
}

/** A name as a user can be expected to type it: no case, no accents. */
function fold(text: string): string {
  return text
    .trim()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}
