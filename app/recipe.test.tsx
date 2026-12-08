import { screen } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { TestProviders } from '@/components/TestProviders';
import { InMemoryFoodStore } from '@/storage/InMemoryFoodStore';
import { InMemoryRecipeStore } from '@/storage/InMemoryRecipeStore';

import RecipePage from './recipe';

/** Chilli of 100 g of oats (13 g protein, 56 g carbohydrate, 6 g fat per 100 g), weighed at 250 g. */
const weighedChilli = async () => {
  const foods = new InMemoryFoodStore();
  await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
  const recipes = new InMemoryRecipeStore(foods);
  await recipes.weigh(await recipes.keep('Chilli', 1, 100), 250, []);
  return { foods, recipes };
};

/** Opens the Recipe `id`'s page. */
const openRecipe = (foods: InMemoryFoodStore, recipes: InMemoryRecipeStore, id: number) =>
  renderRouter(
    { _layout: () => <Stack />, recipe: RecipePage },
    {
      initialUrl: `/recipe?id=${id}`,
      wrapper: ({ children }: { children: ReactNode }) => (
        <TestProviders foods={foods} recipes={recipes}>
          {children}
        </TestProviders>
      ),
    },
  );

describe('A weighed Recipe’s page', () => {
  it('shows its figures per 100 g, its Ingredients with their grams and calories, its raw and cooked weights, and Edit', async () => {
    // Given Chilli of 100 g of oats weighed at 250 g
    const { foods, recipes } = await weighedChilli();

    // When its page opens (#394)
    await openRecipe(foods, recipes, 1);

    // Then it names Chilli, says 132 kcal and 5 g protein per 100 g (5.2, shown whole), lists the oats at 100 g and 330 kcal, says 100 g raw and 250 g made, and offers Edit
    expect(await screen.findByText('Chilli')).toBeOnTheScreen();
    expect(screen.getByText('132 kcal · 5 g protein')).toBeOnTheScreen();
    expect(screen.getByLabelText('Oats, 100 grams, 330 calories')).toBeOnTheScreen();
    expect(screen.getByText('100 g raw · makes 250 g')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Edit' })).toBeOnTheScreen();
  });
});
