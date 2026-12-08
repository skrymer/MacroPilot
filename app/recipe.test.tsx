import { act, screen, userEvent } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { TestProviders } from '@/components/TestProviders';
import { Text } from '@/components/Text';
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

  it('opens Edit, step 1 on the Recipe, by Edit', async () => {
    // Given Chilli weighed at 250 g, its page open
    const { foods, recipes } = await weighedChilli();
    const user = userEvent.setup();
    await renderRouter(
      { _layout: () => <Stack />, recipe: RecipePage, 'add-recipe': () => <Text>Step 1</Text> },
      {
        initialUrl: '/recipe?id=1',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes}>
            {children}
          </TestProviders>
        ),
      },
    );

    // When Edit is pressed (#394)
    await user.press(await screen.findByRole('button', { name: 'Edit' }));

    // Then step 1 is open on Recipe 1
    expect(screen).toHavePathname('/add-recipe');
    expect(screen).toHaveSearchParams({ recipe: '1' });
  });

  it('opens Edit in its place, so Edit’s X closes to Foods and never to a page of a Recipe changed since', async () => {
    // Given Chilli weighed at 250 g, its page open over Foods
    const { foods, recipes } = await weighedChilli();
    const user = userEvent.setup();
    await renderRouter(
      {
        _layout: () => <Stack />,
        index: () => <Text>The foods</Text>,
        recipe: RecipePage,
        'add-recipe': () => <Text>Step 1</Text>,
      },
      {
        initialUrl: '/',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes}>
            {children}
          </TestProviders>
        ),
      },
    );
    await act(async () => router.push('/recipe?id=1'));

    // When Edit is pressed, and step 1 left by going back (#394)
    await user.press(await screen.findByRole('button', { name: 'Edit' }));
    await screen.findByText('Step 1');
    await act(async () => router.back());

    // Then Foods is in front, not the Recipe's page
    expect(screen).toHavePathname('/');
  });

  it('says it could not load the recipe, with Retry, and shows it on Retry', async () => {
    // Given Chilli weighed at 250 g, and the recipes unreadable
    const { foods, recipes } = await weighedChilli();
    recipes.unreadable = true;
    const user = userEvent.setup();
    await openRecipe(foods, recipes, 1);

    // When it says so, and Retry is pressed once they can be read
    await screen.findByText('Couldn’t load your recipe');
    recipes.unreadable = false;
    await user.press(screen.getByRole('button', { name: 'Retry' }));

    // Then the page is Chilli's, with Edit
    expect(await screen.findByRole('button', { name: 'Edit' })).toBeOnTheScreen();
  });

  it('closes by its X to the page under it while the recipe cannot be read', async () => {
    // Given Chilli weighed at 250 g, the recipes unreadable, and its page open over Foods
    const { foods, recipes } = await weighedChilli();
    recipes.unreadable = true;
    const user = userEvent.setup();
    await renderRouter(
      { _layout: () => <Stack />, index: () => <Text>The foods</Text>, recipe: RecipePage },
      {
        initialUrl: '/',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes}>
            {children}
          </TestProviders>
        ),
      },
    );
    await act(async () => router.push('/recipe?id=1'));
    await screen.findByText('Couldn’t load your recipe');

    // When its X is pressed
    await user.press(screen.getByRole('button', { name: 'Cancel' }));

    // Then Foods is in front again
    expect(screen).toHavePathname('/');
  });

  it('closes by its X to the page under it', async () => {
    // Given Chilli weighed at 250 g, its page open over Foods
    const { foods, recipes } = await weighedChilli();
    const user = userEvent.setup();
    await renderRouter(
      { _layout: () => <Stack />, index: () => <Text>The foods</Text>, recipe: RecipePage },
      {
        initialUrl: '/',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes}>
            {children}
          </TestProviders>
        ),
      },
    );
    await act(async () => router.push('/recipe?id=1'));

    // When its X is pressed
    await user.press(await screen.findByRole('button', { name: 'Cancel' }));

    // Then Foods is in front again
    expect(screen).toHavePathname('/');
  });
});
