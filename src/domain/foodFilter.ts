import type { Food } from './food';
import { tagsCarried } from './tag';

/** The foods whose name holds the query and, with a Tag chosen, that carry it, in the order given. */
export function narrowFoods<F extends Pick<Food, 'name' | 'tags'>>(
  foods: readonly F[],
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

/**
 * Log's filter: the query as it counts (trimmed; blanks are none), the chosen Tag while a food still
 * carries it (otherwise *All*), whether either narrows the list, and the foods listed.
 */
export function logFilter<F extends Pick<Food, 'name' | 'tags'>>(
  foods: F[],
  query: string,
  tagId: number | undefined,
) {
  const tag = tagsCarried(foods).find(({ id }) => id === tagId);
  const trimmed = query.trim();
  return {
    filtering: trimmed !== '' || tag !== undefined,
    listed: narrowFoods(foods, trimmed, tag?.id),
    tag,
    query: trimmed,
  };
}

/** A name as a user can be expected to type it: no case, no accents. */
export function fold(text: string): string {
  return text
    .trim()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}
