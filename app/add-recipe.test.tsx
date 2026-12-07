import { screen, userEvent } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { TestProviders } from '@/components/TestProviders';
import { InMemoryFoodStore } from '@/storage/InMemoryFoodStore';

import AddIngredient from './add-ingredient';
import AddRecipe from './add-recipe';

/** Oats and Skyr kept as foods. */
const oatsAndSkyr = async () => {
  const foods = new InMemoryFoodStore();
  await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
  await foods.add({ name: 'Skyr', macros: { protein: 11, carbohydrate: 4, fat: 0.2 } });
  return foods;
};

/** Opens New recipe, over `foods`. */
const openAddRecipe = (foods: InMemoryFoodStore) =>
  renderRouter(
    {
      _layout: () => <Stack />,
      index: () => null,
      'add-recipe': AddRecipe,
      'add-ingredient': AddIngredient,
    },
    {
      initialUrl: '/add-recipe',
      wrapper: ({ children }: { children: ReactNode }) => (
        <TestProviders foods={foods}>{children}</TestProviders>
      ),
    },
  );

describe('Add recipe', () => {
  it('offers Log’s own list of foods from Add ingredient', async () => {
    // Given New recipe open, over Oats and Skyr
    const foods = await oatsAndSkyr();
    const user = userEvent.setup();
    await openAddRecipe(foods);

    // When Add ingredient is pressed
    await user.press(await screen.findByRole('button', { name: 'Add ingredient' }));

    // Then the list of foods is open, with its filter and each food
    expect(await screen.findByLabelText('Filter foods')).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Add Oats, /)).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Add Skyr, /)).toBeOnTheScreen();
  });
});
