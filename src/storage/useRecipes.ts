import { useCallback } from 'react';

import { useRecipeStore } from './RecipeStoreContext';
import { useReading } from './useReading';

/** The user's Recipes, read each time the screen is come to, and again when asked. */
export function useRecipes() {
  const store = useRecipeStore();
  const list = useCallback(() => store.list(), [store]);
  const { found: recipes, ...reading } = useReading(list);
  return { recipes, ...reading };
}
