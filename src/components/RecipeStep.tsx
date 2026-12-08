import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';

import { canWeigh, type Recipe } from '@/domain/recipe';
import { useKeptRecipe } from '@/storage/useRecipes';

import { UnreadablePage } from './UnreadablePage';

/**
 * A page of the Recipe a route names, its weighing steps' and its own page's (#394): the page once read
 * and with an Ingredient, weighed already or not; when the Recipes cannot be read, the page's bar and
 * *Couldn’t load your recipe* with Retry, as step 1 says it; otherwise nothing, as one with no
 * Ingredient has none to weigh or show.
 */
export function RecipeStep({
  id,
  title,
  children,
}: {
  id: string | undefined;
  title: string;
  children: (recipe: Recipe) => ReactNode;
}) {
  const router = useRouter();
  const { kept, recipes, readAgain } = useKeptRecipe(id);
  if (recipes === 'unreadable') {
    return (
      <UnreadablePage
        title={title}
        words="Couldn’t load your recipe"
        onCancel={() => router.back()}
        onRetry={() => void readAgain()}
      />
    );
  }
  return kept && canWeigh(kept) ? children(kept) : null;
}
