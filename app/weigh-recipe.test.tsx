import { act, screen, userEvent, waitFor } from '@testing-library/react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { ScriptedAsk } from '@/components/ScriptedAsk';
import { Text } from '@/components/Text';
import { TestProviders } from '@/components/TestProviders';
import { InMemoryFoodStore } from '@/storage/InMemoryFoodStore';
import { InMemoryRecipeStore } from '@/storage/InMemoryRecipeStore';

import FinishRecipe from './finish-recipe';
import WeighRecipe from './weigh-recipe';

/** Chilli kept with 100 g of oats (330 kcal per 100 g). */
const chilli = async () => {
  const foods = new InMemoryFoodStore();
  await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
  const recipes = new InMemoryRecipeStore(foods);
  await recipes.keep('Chilli', 1, 100);
  return { foods, recipes };
};

/** Opens step 2 on the Recipe `id`. */
const openWeighRecipe = (foods: InMemoryFoodStore, recipes: InMemoryRecipeStore, id: number) =>
  renderRouter(
    { _layout: () => <Stack />, 'weigh-recipe': WeighRecipe },
    {
      initialUrl: `/weigh-recipe?recipe=${id}`,
      wrapper: ({ children }: { children: ReactNode }) => (
        <TestProviders foods={foods} recipes={recipes}>
          {children}
        </TestProviders>
      ),
    },
  );

describe('Weigh it', () => {
  it('opens on the Recipe with its raw total and an empty Cooked weight', async () => {
    // Given Chilli kept with 100 g of oats
    const { foods, recipes } = await chilli();

    // When step 2 opens on it
    await openWeighRecipe(foods, recipes, 1);

    // Then it names the Recipe, says its raw total, and asks its Cooked weight, nothing filled
    expect(await screen.findByText('Chilli')).toBeOnTheScreen();
    expect(screen.getByText('Raw total 100 g · 330 kcal')).toBeOnTheScreen();
    expect(screen.getByLabelText('Cooked weight (g)')).toHaveDisplayValue('');
  });

  it('opens on the Recipe its link names, of two kept', async () => {
    // Given Chilli of 100 g of oats, and Porridge of 200 g of them
    const { foods, recipes } = await chilli();
    await recipes.keep('Porridge', 1, 200);

    // When step 2 opens on Porridge
    await openWeighRecipe(foods, recipes, 2);

    // Then it is Porridge's, its raw total 200 g
    expect(await screen.findByText('Porridge')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Nothing cooked off: 200.g$/ })).toBeOnTheScreen();
  });

  it('fills the same whole grams Nothing cooked off says, for a raw total with a fraction', async () => {
    // Given Chilli kept with 100.4 g of oats
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.keep('Chilli', 1, 100.4);
    const user = userEvent.setup();
    await openWeighRecipe(foods, recipes, 1);

    // When Nothing cooked off is pressed
    await user.press(await screen.findByRole('button', { name: /^Nothing cooked off: 100.g$/ }));

    // Then the Cooked weight is the 100 it said
    expect(screen.getByLabelText('Cooked weight (g)')).toHaveDisplayValue('100');
  });

  it('says the recipe could not be read, as step 1 says it, with Retry, and reads it when asked', async () => {
    // Given Chilli kept, and the recipes cannot be read
    const { foods, recipes } = await chilli();
    recipes.unreadable = true;
    const user = userEvent.setup();
    await openWeighRecipe(foods, recipes, 1);

    // When it says so and Retry is pressed once they can be read
    await screen.findByText('Couldn’t load your recipe');
    recipes.unreadable = false;
    await user.press(screen.getByRole('button', { name: 'Retry' }));

    // Then step 2 is Chilli's
    expect(await screen.findByLabelText('Cooked weight (g)')).toBeOnTheScreen();
  });

  it('goes back by Cancel from a recipe that could not be read', async () => {
    // Given step 2 opened over the first page, and the recipes cannot be read
    const { foods, recipes } = await chilli();
    recipes.unreadable = true;
    const user = userEvent.setup();
    await renderRouter(
      {
        _layout: () => <Stack />,
        index: () => <Text>The first page</Text>,
        'weigh-recipe': WeighRecipe,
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
    await act(async () => router.push('/weigh-recipe?recipe=1'));
    await screen.findByText('Couldn’t load your recipe');

    // When Cancel is pressed
    await user.press(screen.getByRole('button', { name: 'Cancel' }));

    // Then the first page is back
    expect(await screen.findByText('The first page')).toBeOnTheScreen();
  });

  it('takes a new Cooked weight for a Recipe weighed already, its field empty (#394: Weigh it again)', async () => {
    // Given Chilli of 100 g of oats, weighed at 250 g
    const { foods, recipes } = await chilli();
    await recipes.weigh(1, 250, []);

    // When step 2 opens on it
    await openWeighRecipe(foods, recipes, 1);

    // Then there is a Cooked weight to type, empty, so a new pot is never saved at the old weight unasked
    expect(await screen.findByLabelText('Cooked weight (g)')).toHaveDisplayValue('');
  });

  it('fills the last Cooked weight by Same as last time, and only when it is pressed', async () => {
    // Given Chilli of 100 g of oats, weighed at 250 g, and step 2 open on it
    const { foods, recipes } = await chilli();
    await recipes.weigh(1, 250, []);
    const user = userEvent.setup();
    await openWeighRecipe(foods, recipes, 1);

    // When Same as last time is pressed (#394)
    await user.press(await screen.findByRole('button', { name: 'Same as last time: 250 g' }));

    // Then the Cooked weight reads 250
    expect(screen.getByLabelText('Cooked weight (g)')).toHaveDisplayValue('250');
  });

  it('fills by Same as last time the whole figure it says, never a fraction it did not show', async () => {
    // Given Chilli of 100 g of oats, weighed at 250.5 g, and step 2 open on it
    const { foods, recipes } = await chilli();
    await recipes.weigh(1, 250.5, []);
    const user = userEvent.setup();
    await openWeighRecipe(foods, recipes, 1);

    // When Same as last time: 251 g is pressed (DESIGN.md, Weigh it, #394)
    await user.press(await screen.findByRole('button', { name: 'Same as last time: 251 g' }));

    // Then the Cooked weight reads 251
    expect(screen.getByLabelText('Cooked weight (g)')).toHaveDisplayValue('251');
  });

  it('offers no Same as last time on a Recipe never weighed', async () => {
    // Given Chilli kept with 100 g of oats, never weighed
    const { foods, recipes } = await chilli();

    // When step 2 opens on it (#394)
    await openWeighRecipe(foods, recipes, 1);

    // Then there is Nothing cooked off and no Same as last time
    expect(await screen.findByRole('button', { name: /^Nothing cooked off/ })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Same as last time/ })).not.toBeOnTheScreen();
  });

  it('says to weigh the finished dish without its pot', async () => {
    // Given Chilli kept with 100 g of oats
    const { foods, recipes } = await chilli();

    // When step 2 opens on it
    await openWeighRecipe(foods, recipes, 1);

    // Then it says how the Cooked weight is taken
    expect(await screen.findByText('Weigh the finished dish without its pot.')).toBeOnTheScreen();
  });

  it('fills the raw total as the Cooked weight when Nothing cooked off is pressed', async () => {
    // Given step 2 open on Chilli, of 100 g raw
    const { foods, recipes } = await chilli();
    const user = userEvent.setup();
    await openWeighRecipe(foods, recipes, 1);

    // When Nothing cooked off is pressed
    await user.press(await screen.findByRole('button', { name: 'Nothing cooked off: 100 g' }));

    // Then the Cooked weight is 100
    expect(screen.getByLabelText('Cooked weight (g)')).toHaveDisplayValue('100');
  });

  it('asks Discard changes? before a typed Cooked weight is left', async () => {
    // Given step 2 open on Chilli over the first page, 250 g typed
    const { foods, recipes } = await chilli();
    const ask = new ScriptedAsk();
    const user = userEvent.setup();
    await renderRouter(
      {
        _layout: () => <Stack />,
        index: () => <Text>The first page</Text>,
        'weigh-recipe': WeighRecipe,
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
    await act(async () => router.push('/weigh-recipe?recipe=1'));
    await user.type(await screen.findByLabelText('Cooked weight (g)'), '250');

    // When it is left by Cancel
    await user.press(screen.getByRole('button', { name: 'Cancel' }));

    // Then it asks before the weight is thrown away
    await waitFor(() => expect(ask.question?.title).toBe('Discard changes?'));
  });

  it('asks Discard changes? before a weight filled by Same as last time is left', async () => {
    // Given Chilli weighed at 250 g, step 2 open on it over the first page, its weight filled by Same as last time
    const { foods, recipes } = await chilli();
    await recipes.weigh(1, 250, []);
    const ask = new ScriptedAsk();
    const user = userEvent.setup();
    await renderRouter(
      {
        _layout: () => <Stack />,
        index: () => <Text>The first page</Text>,
        'weigh-recipe': WeighRecipe,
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
    await act(async () => router.push('/weigh-recipe?recipe=1'));
    await user.press(await screen.findByRole('button', { name: 'Same as last time: 250 g' }));

    // When it is left by Cancel (DESIGN.md, Asking and telling: a fill made for the user asks too)
    await user.press(screen.getByRole('button', { name: 'Cancel' }));

    // Then it asks before the weight is thrown away
    await waitFor(() => expect(ask.question?.title).toBe('Discard changes?'));
  });

  it('asks Discard changes? before a weight filled by Nothing cooked off is left', async () => {
    // Given step 2 open on Chilli over the first page, its weight filled by Nothing cooked off
    const { foods, recipes } = await chilli();
    const ask = new ScriptedAsk();
    const user = userEvent.setup();
    await renderRouter(
      {
        _layout: () => <Stack />,
        index: () => <Text>The first page</Text>,
        'weigh-recipe': WeighRecipe,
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
    await act(async () => router.push('/weigh-recipe?recipe=1'));
    await user.press(await screen.findByRole('button', { name: /^Nothing cooked off/ }));

    // When it is left by Cancel
    await user.press(screen.getByRole('button', { name: 'Cancel' }));

    // Then it asks before the weight is thrown away
    await waitFor(() => expect(ask.question?.title).toBe('Discard changes?'));
  });

  it('lets the weight go once it is taken to step 3, so saving the recipe closes both without asking', async () => {
    // Given step 2 open on Chilli over Foods, 250 g typed and taken to step 3
    const { foods, recipes } = await chilli();
    const ask = new ScriptedAsk();
    const user = userEvent.setup();
    await renderRouter(
      {
        _layout: () => <Stack />,
        'weigh-recipe': WeighRecipe,
        'finish-recipe': FinishRecipe,
        foods: () => <Text>The foods</Text>,
      },
      {
        initialUrl: '/foods',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes} ask={ask}>
            {children}
          </TestProviders>
        ),
      },
    );
    await act(async () => router.push('/weigh-recipe?recipe=1'));
    await user.type(await screen.findByLabelText('Cooked weight (g)'), '250');
    await user.press(screen.getByRole('button', { name: 'Next' }));

    // When the recipe is saved on step 3
    await user.press(await screen.findByRole('button', { name: 'Save recipe' }));

    // Then Foods is showing again, and nothing asked to discard the weight on the way
    expect(await screen.findByText('The foods')).toBeOnTheScreen();
    expect(ask.question).toBeUndefined();
  });

  it('opens step 3 on the Recipe and its Cooked weight when Next is pressed', async () => {
    // Given step 2 open on Chilli, 250 g typed, and a step 3 that says what it was handed
    const { foods, recipes } = await chilli();
    const user = userEvent.setup();
    const Finish = () => {
      const { recipe, cooked } = useLocalSearchParams<{ recipe: string; cooked: string }>();
      return <Text>{`Finish ${recipe} at ${cooked}`}</Text>;
    };
    await renderRouter(
      { _layout: () => <Stack />, 'weigh-recipe': WeighRecipe, 'finish-recipe': Finish },
      {
        initialUrl: '/weigh-recipe?recipe=1',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes}>
            {children}
          </TestProviders>
        ),
      },
    );
    await user.type(await screen.findByLabelText('Cooked weight (g)'), '250');

    // When Next is pressed
    await user.press(screen.getByRole('button', { name: 'Next' }));

    // Then step 3 is open on Chilli at 250 g
    expect(await screen.findByText('Finish 1 at 250')).toBeOnTheScreen();
  });

  it.each([
    ['blank', ''],
    ['0', '0'],
  ])('refuses a Cooked weight %s, and stays', async (_, typed) => {
    // Given step 2 open on Chilli over the first page, the weight as typed
    const { foods, recipes } = await chilli();
    const user = userEvent.setup();
    await renderRouter(
      {
        _layout: () => <Stack />,
        'weigh-recipe': WeighRecipe,
        'finish-recipe': () => <Text>Finish</Text>,
      },
      {
        initialUrl: '/weigh-recipe?recipe=1',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes}>
            {children}
          </TestProviders>
        ),
      },
    );
    if (typed !== '') await user.type(await screen.findByLabelText('Cooked weight (g)'), typed);

    // When Next is pressed
    await user.press(await screen.findByRole('button', { name: 'Next' }));

    // Then the weight is refused, and step 3 does not open
    expect(
      await screen.findByText(/^(Enter the weight in grams|Grams must be greater than 0)$/),
    ).toBeOnTheScreen();
    expect(screen.queryByText('Finish')).not.toBeOnTheScreen();
  });
});
