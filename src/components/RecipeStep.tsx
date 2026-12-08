import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';

import { isWeighed, type Recipe } from '@/domain/recipe';
import { useKeptRecipe } from '@/storage/useRecipes';

import { UnreadablePage } from './UnreadablePage';

/**
 * A step of weighing the Recipe a route names: its page once read and Not weighed yet; when the
 * Recipes cannot be read, the step's bar and *Couldn’t load your recipe* with Retry, as step 1 says
 * it; otherwise
 * nothing, as one weighed already is its Food and is not weighed again (#392).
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
  // One with no Ingredient left has nothing to weigh (#393).
  return kept && !isWeighed(kept) && kept.ingredients.length > 0 ? children(kept) : null;
}
