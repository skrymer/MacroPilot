import { screen } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { TestProviders } from '@/components/TestProviders';
import { InMemoryFoodStore } from '@/storage/InMemoryFoodStore';
import { InMemoryRecipeStore } from '@/storage/InMemoryRecipeStore';

import FinishRecipe from './finish-recipe';

/** Chilli kept with 100 g of oats (13 g protein, 56 g carbohydrate, 6 g fat per 100 g). */
const chilli = async () => {
  const foods = new InMemoryFoodStore();
  await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
  const recipes = new InMemoryRecipeStore(foods);
  await recipes.keep('Chilli', 1, 100);
  return { foods, recipes };
};

/** Opens step 3 on the Recipe `id` at `cooked` grams. */
const openFinishRecipe = (
  foods: InMemoryFoodStore,
  recipes: InMemoryRecipeStore,
  id: number,
  cooked: number,
) =>
  renderRouter(
    { _layout: () => <Stack />, 'finish-recipe': FinishRecipe },
    {
      initialUrl: `/finish-recipe?recipe=${id}&cooked=${cooked}`,
      wrapper: ({ children }: { children: ReactNode }) => (
        <TestProviders foods={foods} recipes={recipes}>
          {children}
        </TestProviders>
      ),
    },
  );

describe('Finish recipe', () => {
  it('names the Recipe and says its counts: Ingredients, raw grams and what it makes', async () => {
    // Given Chilli of 100 g of oats
    const { foods, recipes } = await chilli();

    // When step 3 opens on it at 250 g cooked
    await openFinishRecipe(foods, recipes, 1, 250);

    // Then it names it and says 1 ingredient, 100 g raw, makes 250 g
    expect(await screen.findByText('Chilli')).toBeOnTheScreen();
    expect(screen.getByText('1 ingredient · 100 g raw · makes 250 g')).toBeOnTheScreen();
  });

  it('says what 100 g of the dish holds at its Cooked weight', async () => {
    // Given Chilli of 100 g of oats
    const { foods, recipes } = await chilli();

    // When step 3 opens on it at 250 g cooked
    await openFinishRecipe(foods, recipes, 1, 250);

    // Then it says per 100 g: 132 kcal and 5 g protein
    expect(await screen.findByText('Per 100 g')).toBeOnTheScreen();
    expect(screen.getByText('132 kcal · 5 g protein')).toBeOnTheScreen();
  });
});
