import { useCallback } from 'react';

import { useRecipeStore } from './RecipeStoreContext';
import { useReading } from './useReading';

/** The kept Recipe a route names by its id, with the reading it was found in. */
export function useKeptRecipe(id: string | undefined) {
  const reading = useRecipes();
  const { recipes } = reading;
  const kept = Array.isArray(recipes)
    ? recipes.find((recipe) => String(recipe.id) === id)
    : undefined;
  return { ...reading, kept };
}

/** The user's Recipes, read each time the screen is come to, and again when asked. */
export function useRecipes() {
  const store = useRecipeStore();
  const list = useCallback(() => store.list(), [store]);
  const { found: recipes, ...reading } = useReading(list);
  return { recipes, ...reading };
}
