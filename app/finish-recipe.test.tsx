import { act, screen, userEvent, waitFor } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { ScriptedAsk } from '@/components/ScriptedAsk';
import { TestProviders } from '@/components/TestProviders';
import { Text } from '@/components/Text';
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

  it('shows no page for a Cooked weight of 0 from a link', async () => {
    // Given Chilli of 100 g of oats
    const { foods, recipes } = await chilli();

    // When step 3 is opened by a link with a Cooked weight of 0
    await openFinishRecipe(foods, recipes, 1, 0);
    await act(async () => recipes.list());

    // Then it draws no step 3 to save, and nothing breaks
    expect(screen.queryByRole('button', { name: 'Save recipe' })).not.toBeOnTheScreen();
  });

  it('says the recipe could not be read, as step 1 says it, with Retry, and reads it when asked', async () => {
    // Given Chilli kept, and the recipes cannot be read
    const { foods, recipes } = await chilli();
    recipes.unreadable = true;
    const user = userEvent.setup();
    await openFinishRecipe(foods, recipes, 1, 250);

    // When it says so and Retry is pressed once they can be read
    await screen.findByText('Couldn’t load your recipe');
    recipes.unreadable = false;
    await user.press(screen.getByRole('button', { name: 'Retry' }));

    // Then step 3 is Chilli's
    expect(await screen.findByRole('button', { name: 'Save recipe' })).toBeOnTheScreen();
  });

  it('draws nothing to save for a Recipe with no Ingredient left, never figures of 0 g', async () => {
    // Given Chilli of 100 g of oats, then the oats removed
    const { foods, recipes } = await chilli();
    await recipes.removeIngredient(1, 1);

    // When step 3 opens on it at 250 g, by a link
    await openFinishRecipe(foods, recipes, 1, 250);
    await act(async () => recipes.list());

    // Then there is nothing to save, and no figures
    expect(screen.queryByRole('button', { name: 'Save recipe' })).not.toBeOnTheScreen();
  });

  it('saves a Recipe weighed already at its new Cooked weight (#394: Weigh it again)', async () => {
    // Given Chilli of 100 g of oats, weighed at 250 g
    const { foods, recipes } = await chilli();
    await recipes.weigh(1, 250, []);
    const user = userEvent.setup();

    // When step 3 opens on it at 200 g and Save recipe is pressed
    await openFinishRecipe(foods, recipes, 1, 200);
    await user.press(await screen.findByRole('button', { name: 'Save recipe' }));

    // Then the Recipe makes 200 g
    await waitFor(async () => expect((await recipes.list())[0]!.cookedGrams).toBe(200));
  });

  it('opens on a Recipe weighed already with its Food’s Tags chosen, so weighing again keeps them', async () => {
    // Given Chilli of 100 g of oats, weighed at 250 g tagged Dinner
    const { foods, recipes } = await chilli();
    await recipes.weigh(1, 250, ['Dinner']);

    // When step 3 opens on it at 200 g (#394)
    await openFinishRecipe(foods, recipes, 1, 200);

    // Then Dinner is chosen
    expect(await screen.findByRole('checkbox', { name: 'Dinner' })).toBeChecked();
  });

  it('opens with its Food’s Tags chosen on a Recipe whose grams changed since it was weighed', async () => {
    // Given Oats and Skyr, and Chilli of 100 g of oats weighed at 250 g tagged Dinner, its skyr added since
    const { foods, recipes } = await chilli();
    await foods.add({ name: 'Skyr', macros: { protein: 11, carbohydrate: 4, fat: 0.2 } });
    await recipes.weigh(1, 250, ['Dinner']);
    await recipes.addIngredient(1, 2, 200);

    // When step 3 opens on it at 400 g (#394: Weigh it now after Edit)
    await openFinishRecipe(foods, recipes, 1, 400);

    // Then Dinner is chosen, though its Food is not offered while it is Not weighed yet
    expect(await screen.findByRole('checkbox', { name: 'Dinner' })).toBeChecked();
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

  it('asks Discard changes? before Tags chosen on step 3 are left', async () => {
    // Given Dinner, a Tag on skyr, and step 3 open on Chilli over the first page, Dinner chosen
    const { foods, recipes } = await chilli();
    const skyr = { name: 'Skyr', macros: { protein: 11, carbohydrate: 4, fat: 0.2 } };
    await foods.add(skyr, ['Dinner']);
    const ask = new ScriptedAsk();
    const user = userEvent.setup();
    await renderRouter(
      {
        _layout: () => <Stack />,
        index: () => <Text>The first page</Text>,
        'finish-recipe': FinishRecipe,
      },
      {
        initialUrl: '/',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes} ask={ask}>
            {children}
          </TestProviders>
        ),
      },
    );
    await act(async () => router.push('/finish-recipe?recipe=1&cooked=250'));
    await user.press(await screen.findByRole('checkbox', { name: 'Dinner' }));

    // When it is left by Cancel
    await user.press(screen.getByRole('button', { name: 'Cancel' }));

    // Then it asks before the choice is thrown away
    await waitFor(() => expect(ask.question?.title).toBe('Discard changes?'));
  });

  it('weighs the Recipe and goes back to Foods when Save recipe is pressed', async () => {
    // Given step 3 open on Chilli at 250 g cooked
    const { foods, recipes } = await chilli();
    const user = userEvent.setup();
    await renderRouter(
      {
        _layout: () => <Stack />,
        'finish-recipe': FinishRecipe,
        foods: () => <Text>The foods</Text>,
      },
      {
        initialUrl: '/finish-recipe?recipe=1&cooked=250',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes}>
            {children}
          </TestProviders>
        ),
      },
    );

    // When Save recipe is pressed
    await user.press(await screen.findByRole('button', { name: 'Save recipe' }));

    // Then Foods is showing, Chilli is a Food, and the Recipe is weighed at 250 g
    expect(await screen.findByText('The foods')).toBeOnTheScreen();
    expect((await foods.list()).map(({ name }) => name)).toContain('Chilli');
    expect((await recipes.list())[0]!.cookedGrams).toBe(250);
  });

  it('says the recipe could not be saved, kept as it was, and stays open', async () => {
    // Given step 3 open on Chilli at 250 g cooked, and the foods cannot be written
    const { foods, recipes } = await chilli();
    foods.unwritable = true;
    const user = userEvent.setup();
    await openFinishRecipe(foods, recipes, 1, 250);

    // When Save recipe is pressed
    await user.press(await screen.findByRole('button', { name: 'Save recipe' }));

    // Then it says so, the page still open, and the Recipe is Not weighed yet
    expect(
      await screen.findByText('Could not save the recipe. It is kept as it was.'),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Save recipe' })).toBeOnTheScreen();
    expect((await recipes.list())[0]!.cookedGrams).toBeUndefined();
  });

  it('keeps the Tags chosen on step 3 with the Recipe’s Food', async () => {
    // Given Dinner, a Tag on skyr, and step 3 open on Chilli at 250 g cooked
    const { foods, recipes } = await chilli();
    const skyr = { name: 'Skyr', macros: { protein: 11, carbohydrate: 4, fat: 0.2 } };
    await foods.add(skyr, ['Dinner']);
    const user = userEvent.setup();
    await renderRouter(
      {
        _layout: () => <Stack />,
        'finish-recipe': FinishRecipe,
        foods: () => <Text>The foods</Text>,
      },
      {
        initialUrl: '/finish-recipe?recipe=1&cooked=250',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes}>
            {children}
          </TestProviders>
        ),
      },
    );

    // When Dinner is chosen and the recipe saved
    await user.press(await screen.findByRole('checkbox', { name: 'Dinner' }));
    await user.press(screen.getByRole('button', { name: 'Save recipe' }));

    // Then Chilli, the Food, carries Dinner
    await screen.findByText('The foods');
    const chilliFood = (await foods.list()).find(({ name }) => name === 'Chilli')!;
    expect(chilliFood.tags?.map(({ name }) => name)).toEqual(['Dinner']);
  });

  it('keeps a New tag added on step 3 with the Recipe’s Food', async () => {
    // Given step 3 open on Chilli at 250 g cooked, no Tag kept anywhere
    const { foods, recipes } = await chilli();
    const user = userEvent.setup();
    await renderRouter(
      {
        _layout: () => <Stack />,
        'finish-recipe': FinishRecipe,
        foods: () => <Text>The foods</Text>,
      },
      {
        initialUrl: '/finish-recipe?recipe=1&cooked=250',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes}>
            {children}
          </TestProviders>
        ),
      },
    );

    // When Batch cook is added as a New tag and the recipe saved
    await user.type(await screen.findByLabelText('New tag'), 'Batch cook');
    await user.press(screen.getByRole('button', { name: 'Add' }));
    await user.press(screen.getByRole('button', { name: 'Save recipe' }));

    // Then Chilli, the Food, carries Batch cook
    await screen.findByText('The foods');
    const chilliFood = (await foods.list()).find(({ name }) => name === 'Chilli')!;
    expect(chilliFood.tags?.map(({ name }) => name)).toEqual(['Batch cook']);
  });
});
