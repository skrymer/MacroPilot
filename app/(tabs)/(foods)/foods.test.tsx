import { act, fireEvent, screen, userEvent, within } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { ScriptedAsk } from '@/components/ScriptedAsk';
import { TestProviders } from '@/components/TestProviders';
import { weighedEntry } from '@/domain/entry';
import { InMemoryEntryStore } from '@/storage/InMemoryEntryStore';
import { InMemoryFoodStore } from '@/storage/InMemoryFoodStore';
import { InMemoryRecipeStore } from '@/storage/InMemoryRecipeStore';

import { startSwipe } from '../../../tests/swipe';

import TabsLayout from '../_layout';
import FoodsStack from './_layout';
import AddRecipe from '../../add-recipe';
import WeighRecipe from '../../weigh-recipe';
import Foods from './foods';

/** Opens the app on Foods, over `foods`. */
const openFoods = (foods: InMemoryFoodStore, ask?: ScriptedAsk, entries?: InMemoryEntryStore) =>
  renderRouter(
    {
      '(tabs)/_layout': TabsLayout,
      '(tabs)/(today)/index': () => null,
      log: () => null,
      '(tabs)/(foods)/_layout': FoodsStack,
      '(tabs)/(foods)/foods': Foods,
      '(tabs)/developer': () => null,
    },
    {
      initialUrl: '/foods',
      wrapper: ({ children }: { children: ReactNode }) => (
        <TestProviders foods={foods} ask={ask} entries={entries}>
          {children}
        </TestProviders>
      ),
    },
  );

/** Deletes a food the way a screen reader does, in place of the swipe: the row's Delete action. */
const deleteFrom = async (name: string) => {
  const row = await screen.findByLabelText(new RegExp(`^${name}, `));
  await act(async () => {
    fireEvent(row, 'accessibilityAction', { nativeEvent: { actionName: 'delete' } });
  });
};

describe('Foods', () => {
  it('lists a Recipe Not weighed yet with its Ingredient count, and Weigh it', async () => {
    // Given Foods open on Oats and Skyr, and a kept Recipe Chilli of both
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    await foods.add({ name: 'Skyr', macros: { protein: 11, carbohydrate: 4, fat: 0.2 } });
    const recipes = new InMemoryRecipeStore(foods);
    const id = await recipes.keep('Chilli', 1, 100);
    await recipes.addIngredient(id, 2, 200);

    // When Foods opens
    await renderRouter(
      {
        '(tabs)/_layout': TabsLayout,
        '(tabs)/(today)/index': () => null,
        '(tabs)/(foods)/_layout': FoodsStack,
        '(tabs)/(foods)/foods': Foods,
        '(tabs)/developer': () => null,
      },
      {
        initialUrl: '/foods',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes}>
            {children}
          </TestProviders>
        ),
      },
    );

    // Then the Recipe is listed as not weighed yet, with its two Ingredients and Weigh it
    expect(
      await screen.findByLabelText('Chilli, Recipe, 2 ingredients, Not weighed yet'),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Weigh it' })).toBeOnTheScreen();
  });

  it('lists a weighed Recipe as its Food, saying what it makes, and no longer as Not weighed yet', async () => {
    // Given Oats, and Chilli of 100 g of it weighed at 250 g cooked
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    const recipes = new InMemoryRecipeStore(foods);
    const id = await recipes.keep('Chilli', 1, 100);
    await recipes.weigh(id, 250, []);

    // When Foods opens
    await renderRouter(
      {
        '(tabs)/_layout': TabsLayout,
        '(tabs)/(today)/index': () => null,
        '(tabs)/(foods)/_layout': FoodsStack,
        '(tabs)/(foods)/foods': Foods,
        '(tabs)/developer': () => null,
      },
      {
        initialUrl: '/foods',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes}>
            {children}
          </TestProviders>
        ),
      },
    );

    // Then Chilli's row says it is a Recipe of 1 ingredient that makes 250 g, at 132 kcal per 100 g,
    // and there is no Weigh it
    expect(await screen.findByText('Recipe · 1 ingredient · makes 250 g')).toBeOnTheScreen();
    expect(screen.getByText('132 kcal')).toBeOnTheScreen();
    expect(screen.queryByText(/Not weighed yet/)).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Weigh it' })).not.toBeOnTheScreen();
  });

  it('opens step 1, not a blank step 2, by Weigh it on a Recipe with no Ingredient left', async () => {
    // Given Foods open on Oats, and Chilli kept with 100 g of it, then the oats removed
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.removeIngredient(await recipes.keep('Chilli', 1, 100), 1);
    const user = userEvent.setup();
    await renderRouter(
      {
        _layout: () => <Stack />,
        '(tabs)/_layout': TabsLayout,
        '(tabs)/(today)/index': () => null,
        '(tabs)/(foods)/_layout': FoodsStack,
        '(tabs)/(foods)/foods': Foods,
        '(tabs)/developer': () => null,
        'add-recipe': AddRecipe,
        'weigh-recipe': WeighRecipe,
      },
      {
        initialUrl: '/foods',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes}>
            {children}
          </TestProviders>
        ),
      },
    );

    // When its Weigh it is pressed
    await user.press(await screen.findByRole('button', { name: 'Weigh it' }));

    // Then step 1 is open on Chilli, where an Ingredient can be added
    expect(await screen.findByText('Add each food as it goes in, weighed raw.')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Cooked weight (g)')).not.toBeOnTheScreen();
  });

  it('opens step 2 on the Recipe when its Weigh it is pressed', async () => {
    // Given Foods open on Oats, and a kept Recipe Chilli of it
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.keep('Chilli', 1, 100);
    const user = userEvent.setup();
    await renderRouter(
      {
        _layout: () => <Stack />,
        '(tabs)/_layout': TabsLayout,
        '(tabs)/(today)/index': () => null,
        '(tabs)/(foods)/_layout': FoodsStack,
        '(tabs)/(foods)/foods': Foods,
        '(tabs)/developer': () => null,
        'weigh-recipe': WeighRecipe,
      },
      {
        initialUrl: '/foods',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes}>
            {children}
          </TestProviders>
        ),
      },
    );

    // When its Weigh it is pressed
    await user.press(await screen.findByRole('button', { name: 'Weigh it' }));

    // Then step 2 asks Chilli's Cooked weight
    expect(await screen.findByLabelText('Cooked weight (g)')).toBeOnTheScreen();
  });

  it('still lists a Recipe Not weighed yet when no Food is left', async () => {
    // Given Chilli of oats, and Oats then deleted, so no Food is left
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.keep('Chilli', 1, 100);
    await foods.delete(1);

    // When Foods opens
    await renderRouter(
      {
        '(tabs)/_layout': TabsLayout,
        '(tabs)/(today)/index': () => null,
        '(tabs)/(foods)/_layout': FoodsStack,
        '(tabs)/(foods)/foods': Foods,
        '(tabs)/developer': () => null,
      },
      {
        initialUrl: '/foods',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes}>
            {children}
          </TestProviders>
        ),
      },
    );

    // Then the Recipe is still listed, with the way to weigh it
    expect(
      await screen.findByLabelText('Chilli, Recipe, 1 ingredient, Not weighed yet'),
    ).toBeOnTheScreen();
  });

  it('says it could not load the recipes, with Retry, and lists them on Retry', async () => {
    // Given Foods with Oats and a kept Chilli, its recipes unreadable
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.keep('Chilli', 1, 100);
    recipes.unreadable = true;
    const user = userEvent.setup();
    await renderRouter(
      {
        '(tabs)/_layout': TabsLayout,
        '(tabs)/(today)/index': () => null,
        '(tabs)/(foods)/_layout': FoodsStack,
        '(tabs)/(foods)/foods': Foods,
        '(tabs)/developer': () => null,
      },
      {
        initialUrl: '/foods',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes}>
            {children}
          </TestProviders>
        ),
      },
    );

    // When it says so, and Retry is pressed once they can be read
    expect(await screen.findByText('Couldn’t load your recipes')).toBeOnTheScreen();
    recipes.unreadable = false;
    await user.press(screen.getByRole('button', { name: 'Retry' }));

    // Then Chilli is listed
    expect(
      await screen.findByLabelText('Chilli, Recipe, 1 ingredient, Not weighed yet'),
    ).toBeOnTheScreen();
  });

  it('opens New recipe from Add recipe, with its name, no Ingredients yet and Add ingredient', async () => {
    // Given Foods open on Oats, with a page for a new recipe to go to
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    const user = userEvent.setup();
    await renderRouter(
      {
        _layout: () => <Stack />,
        '(tabs)/_layout': TabsLayout,
        '(tabs)/(today)/index': () => null,
        '(tabs)/(foods)/_layout': FoodsStack,
        '(tabs)/(foods)/foods': Foods,
        '(tabs)/developer': () => null,
        'add-recipe': AddRecipe,
      },
      {
        initialUrl: '/foods',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods}>{children}</TestProviders>
        ),
      },
    );

    // When Add recipe is pressed
    await user.press(await screen.findByRole('button', { name: 'Add recipe' }));

    // Then New recipe is open: the name, the empty Ingredients and Add ingredient
    expect(await screen.findByLabelText('Recipe name')).toBeOnTheScreen();
    expect(screen.getByText('Add each food as it goes in, weighed raw.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Add ingredient' })).toBeOnTheScreen();
  });

  it('opens a weighed Recipe’s page, not Edit food, when it is pressed', async () => {
    // Given Oats, and Chilli of 100 g of it weighed at 250 g cooked, so Food 2
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.weigh(await recipes.keep('Chilli', 1, 100), 250, []);
    const user = userEvent.setup();
    await renderRouter(
      {
        '(tabs)/_layout': TabsLayout,
        '(tabs)/(today)/index': () => null,
        recipe: () => null,
        'edit-food': () => null,
        '(tabs)/(foods)/_layout': FoodsStack,
        '(tabs)/(foods)/foods': Foods,
        '(tabs)/developer': () => null,
      },
      {
        initialUrl: '/foods',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes}>
            {children}
          </TestProviders>
        ),
      },
    );

    // When Chilli is pressed (#394: its Macros are its Ingredients', never typed)
    await user.press(await screen.findByRole('button', { name: /^Chilli, / }));

    // Then the page of Recipe 1 opens
    expect(screen).toHavePathname('/recipe');
    expect(screen).toHaveSearchParams({ id: '1' });
  });

  it('opens Edit food on the Food that is pressed', async () => {
    // Given Foods open on Oats and Skyr, with an edit page to go to
    const foods = new InMemoryFoodStore();
    const macros = { protein: 13, carbohydrate: 56, fat: 6 };
    await foods.add({ name: 'Skyr', macros });
    await foods.add({ name: 'Oats', macros });
    const user = userEvent.setup();
    await renderRouter(
      {
        '(tabs)/_layout': TabsLayout,
        '(tabs)/(today)/index': () => null,
        log: () => null,
        'edit-food': () => null,
        '(tabs)/(foods)/_layout': FoodsStack,
        '(tabs)/(foods)/foods': Foods,
        '(tabs)/developer': () => null,
      },
      {
        initialUrl: '/foods',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods}>{children}</TestProviders>
        ),
      },
    );

    // When Oats is pressed
    await user.press(await screen.findByRole('button', { name: /^Oats, / }));

    // Then Edit food opens on Oats, which is the second Food kept
    expect(screen).toHavePathname('/edit-food');
    expect(screen).toHaveSearchParams({ id: '2' });
  });

  it('opens no Edit food when the touch that pressed a Food swiped it', async () => {
    // Given Foods open on Oats, with an edit page to go to, and a touch on its row that has begun to swipe it
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    const user = userEvent.setup();
    await renderRouter(
      {
        '(tabs)/_layout': TabsLayout,
        '(tabs)/(today)/index': () => null,
        log: () => null,
        'edit-food': () => null,
        '(tabs)/(foods)/_layout': FoodsStack,
        '(tabs)/(foods)/foods': Foods,
        '(tabs)/developer': () => null,
      },
      {
        initialUrl: '/foods',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods}>{children}</TestProviders>
        ),
      },
    );
    const oats = await screen.findByRole('button', { name: /^Oats, / });
    await startSwipe(oats);

    // When the row is pressed as the touch lifts
    await user.press(oats);

    // Then Foods stays open
    expect(screen).toHavePathname('/foods');
  });

  it('opens no weighing when the touch that pressed a Recipe’s Weigh it swiped its row', async () => {
    // Given Foods open on Oats and Chilli kept with 100 g of it, and a touch on Weigh it that has begun to swipe the row
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.keep('Chilli', 1, 100);
    const user = userEvent.setup();
    await renderRouter(
      {
        '(tabs)/_layout': TabsLayout,
        '(tabs)/(today)/index': () => null,
        '(tabs)/(foods)/_layout': FoodsStack,
        '(tabs)/(foods)/foods': Foods,
        '(tabs)/developer': () => null,
        'weigh-recipe': () => null,
      },
      {
        initialUrl: '/foods',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes}>
            {children}
          </TestProviders>
        ),
      },
    );
    const weigh = await screen.findByRole('button', { name: 'Weigh it' });
    await startSwipe(weigh);

    // When Weigh it is pressed as the touch lifts
    await user.press(weigh);

    // Then Foods stays open
    expect(screen).toHavePathname('/foods');
  });

  it('says a food’s calories and protein per 100 g, worked out from its macros', async () => {
    // Given one food
    const foods = new InMemoryFoodStore();
    await foods.add({
      name: 'rolled OATS',
      macros: { protein: 13.2, carbohydrate: 56.1, fat: 6.5 },
    });

    // When the user opens Foods
    await openFoods(foods);

    // Then its row says them in whole figures, its name in sentence case
    expect(await screen.findByText('Rolled oats')).toBeOnTheScreen();
    expect(screen.getByText('336 kcal')).toBeOnTheScreen();
    expect(screen.getByText('13 g protein per 100 g')).toBeOnTheScreen();
  });

  it('says a known zero, as a figure and to a screen reader as one row', async () => {
    // Given a food with nothing in it
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'black coffee', macros: { protein: 0, carbohydrate: 0, fat: 0 } });

    // When the user opens Foods
    await openFoods(foods);

    // Then its zeros are shown, and read out with their units as words
    expect(
      await screen.findByLabelText('Black coffee, 0 calories, 0 grams of protein per 100 grams'),
    ).toBeOnTheScreen();
    expect(screen.getByText('0 kcal')).toBeOnTheScreen();
    expect(screen.getByText('0 g protein per 100 g')).toBeOnTheScreen();
  });

  it('is heard in the singular where a figure is one', async () => {
    // Given a food of one calorie, and one of one gram of protein
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'tea', macros: { protein: 0, carbohydrate: 0.25, fat: 0 } });
    await foods.add({ name: 'plum', macros: { protein: 1, carbohydrate: 0, fat: 0 } });

    // When the user opens Foods
    await openFoods(foods);

    // Then each is said as one
    expect(
      await screen.findByLabelText('Tea, 1 calorie, 0 grams of protein per 100 grams'),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Plum, 4 calories, 1 gram of protein per 100 grams'),
    ).toBeOnTheScreen();
  });

  it('asks about a Recipe Not weighed yet deleted from its row’s actions', async () => {
    // Given Foods open on Oats, and Chilli kept with 100 g of it, not weighed
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.keep('Chilli', 1, 100);
    const ask = new ScriptedAsk();
    await renderRouter(
      {
        '(tabs)/_layout': TabsLayout,
        '(tabs)/(today)/index': () => null,
        '(tabs)/(foods)/_layout': FoodsStack,
        '(tabs)/(foods)/foods': Foods,
        '(tabs)/developer': () => null,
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

    // When Chilli is deleted from its row's actions
    await deleteFrom('Chilli');

    // Then the system asks whether to delete the recipe
    expect(ask.question).toEqual({
      title: 'Delete this recipe?',
      message: 'Chilli will be removed from your catalog.',
      loses: 'Delete',
    });
  });

  it('deletes the Recipe Not weighed yet it asked about, once told to, keeping the Food', async () => {
    // Given Foods open on Oats, and Chilli kept with 100 g of it, not weighed, asked to be deleted
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.keep('Chilli', 1, 100);
    const ask = new ScriptedAsk();
    await renderRouter(
      {
        '(tabs)/_layout': TabsLayout,
        '(tabs)/(today)/index': () => null,
        '(tabs)/(foods)/_layout': FoodsStack,
        '(tabs)/(foods)/foods': Foods,
        '(tabs)/developer': () => null,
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
    await deleteFrom('Chilli');

    // When the user says to
    await act(async () => ask.answer(true));

    // Then Chilli is gone from Foods and the store, Oats stays, and nothing more is said
    expect(await screen.findByText('Oats')).toBeOnTheScreen();
    expect(screen.queryByText('Chilli')).not.toBeOnTheScreen();
    expect(screen.queryByRole('alert')).not.toBeOnTheScreen();
    expect(await recipes.list()).toEqual([]);
  });

  it('deletes the food it asked about, once told to', async () => {
    // Given Foods open on two, and one asked to be deleted
    const foods = new InMemoryFoodStore();
    const macros = { protein: 13, carbohydrate: 56, fat: 6 };
    for (const name of ['rolled OATS', 'milk']) await foods.add({ name, macros });
    const ask = new ScriptedAsk();
    await openFoods(foods, ask);
    await deleteFrom('Rolled oats');
    expect(ask.question).toEqual({
      title: 'Delete this food?',
      message: 'Rolled oats will be removed from your catalog.',
      loses: 'Delete',
    });

    // When the user says to
    await act(async () => ask.answer(true));

    // Then it is gone, and nothing more is said
    expect(await screen.findByText('Milk')).toBeOnTheScreen();
    expect(screen.queryByText('Rolled oats')).not.toBeOnTheScreen();
    expect(screen.queryByRole('alert')).not.toBeOnTheScreen();
    expect((await foods.list()).map(({ name }) => name)).toEqual(['milk']);
  });

  it('asks about a food deleted from its row’s actions, as a screen reader does in place of a swipe', async () => {
    // Given Foods open on a food
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'milk', macros: { protein: 3, carbohydrate: 5, fat: 3 } });
    const ask = new ScriptedAsk();
    await openFoods(foods, ask);
    const row = await screen.findByLabelText(/^Milk, /);

    // When a screen reader takes the row's Delete action (userEvent has none to take)
    fireEvent(row, 'accessibilityAction', { nativeEvent: { actionName: 'delete' } });

    // Then the system asks about that food
    expect(row).toHaveProp('accessibilityActions', [{ name: 'delete', label: 'Delete' }]);
    expect(ask.question?.title).toBe('Delete this food?');
  });

  it('asks nothing for a row’s action that is not Delete', async () => {
    // Given Foods open on a food
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'milk', macros: { protein: 3, carbohydrate: 5, fat: 3 } });
    const ask = new ScriptedAsk();
    await openFoods(foods, ask);
    const row = await screen.findByLabelText(/^Milk, /);

    // When the system dispatches another action to the row (userEvent has none to take)
    fireEvent(row, 'accessibilityAction', { nativeEvent: { actionName: 'activate' } });

    // Then nothing is asked
    expect(ask.question).toBeUndefined();
  });

  it('ends a food’s row in its figures, with nothing beside them to delete it', async () => {
    // Given a food
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'milk', macros: { protein: 3, carbohydrate: 5, fat: 3 } });

    // When the user opens Foods
    await openFoods(foods);

    // Then its row has no button of its own: it is swiped, or a screen reader takes its action
    expect(await screen.findByLabelText(/^Milk, /)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /Delete/ })).not.toBeOnTheScreen();
    expect(screen.queryByText('Delete')).not.toBeOnTheScreen();
  });

  // The swipe itself is a gesture Jest cannot make; its flow is e2e/delete-food-by-swipe.yaml (ADR 0011).
  it('keeps the swipe’s Delete under a row and from a screen reader, which has the row’s action', async () => {
    // Given a food
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'milk', macros: { protein: 3, carbohydrate: 5, fat: 3 } });

    // When the user opens Foods
    await openFoods(foods);

    // Then Delete lies under the row, and a screen reader is not sent to it
    expect(await screen.findByText('Delete', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByText('Delete')).not.toBeOnTheScreen();
  });

  it('keeps a food whose question is cancelled', async () => {
    // Given Foods open on one, asked to be deleted
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'milk', macros: { protein: 3, carbohydrate: 5, fat: 3 } });
    const ask = new ScriptedAsk();
    await openFoods(foods, ask);
    await deleteFrom('Milk');

    // When the user cancels
    await act(async () => ask.answer(false));

    // Then it is there
    expect(screen.getByText('Milk')).toBeOnTheScreen();
    expect(await foods.list()).toHaveLength(1);
  });

  it('leaves a Recipe Not weighed yet whose delete fails, and says so in its row', async () => {
    // Given Foods open on Oats and Chilli kept with 100 g of it, in a database that cannot write Recipes
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.keep('Chilli', 1, 100);
    recipes.unwritable = true;
    const ask = new ScriptedAsk();
    await renderRouter(
      {
        '(tabs)/_layout': TabsLayout,
        '(tabs)/(today)/index': () => null,
        '(tabs)/(foods)/_layout': FoodsStack,
        '(tabs)/(foods)/foods': Foods,
        '(tabs)/developer': () => null,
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
    await deleteFrom('Chilli');

    // When the user says to delete it
    await act(async () => ask.answer(true));

    // Then the row says it could not, and Chilli is still there
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not delete recipe');
    expect(screen.getByText('Chilli')).toBeOnTheScreen();
  });

  it('leaves a food whose delete fails, says so in its row, and deletes it when asked again', async () => {
    // Given Foods open on a food whose delete failed, and now can be written
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'milk', macros: { protein: 3, carbohydrate: 5, fat: 3 } });
    foods.unwritable = true;
    const ask = new ScriptedAsk();
    await openFoods(foods, ask);
    await deleteFrom('Milk');
    await act(async () => ask.answer(true));
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not delete food');
    expect(screen.getByText('Milk')).toBeOnTheScreen();
    foods.unwritable = false;
    await deleteFrom('Milk');
    expect(screen.queryByText('Could not delete food')).not.toBeOnTheScreen();

    // When the user says to delete it again
    await act(async () => ask.answer(true));

    // Then it is gone, and nothing says it was not
    expect(await screen.findByText('Build your food catalog')).toBeOnTheScreen();
    expect(screen.queryByText('Could not delete food')).not.toBeOnTheScreen();
  });

  it('says a delete failed over the one food asked about, and no other', async () => {
    // Given Foods open on two foods, in a database that cannot be written, and Milk asked about
    const foods = new InMemoryFoodStore();
    const macros = { protein: 3, carbohydrate: 5, fat: 3 };
    for (const name of ['milk', 'oats']) await foods.add({ name, macros });
    foods.unwritable = true;
    const ask = new ScriptedAsk();
    await openFoods(foods, ask);
    await deleteFrom('Milk');

    // When the user says to
    await act(async () => ask.answer(true));

    // Then it is said once, over Milk alone
    expect(await screen.findAllByText('Could not delete food')).toHaveLength(1);
  });

  it('says a food was not deleted over its name, since what is under the lowest row is out of view', async () => {
    // Given Foods open on a food that cannot be deleted, asked about
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'milk', macros: { protein: 3, carbohydrate: 5, fat: 3 } });
    foods.unwritable = true;
    const ask = new ScriptedAsk();
    await openFoods(foods, ask);
    await deleteFrom('Milk');

    // When the user says to
    await act(async () => ask.answer(true));

    // Then the words are met before the food's name
    const met = await screen.findAllByText(/^(Could not delete food|Milk)$/);
    expect(met.map((text) => text.children[0])).toEqual(['Could not delete food', 'Milk']);
  });

  it('deletes a logged food as it does any other, and says nothing more', async () => {
    // Given Foods open on two, one of them logged and asked to be deleted
    const foods = new InMemoryFoodStore();
    const macros = { protein: 13, carbohydrate: 56, fat: 6 };
    for (const name of ['rolled OATS', 'milk']) await foods.add({ name, macros });
    const kept = await foods.list();
    const entries = new InMemoryEntryStore(kept);
    const oats = kept.find(({ name }) => name === 'rolled OATS');
    await entries.add(weighedEntry(oats as NonNullable<typeof oats>, 80, '2026-11-24'));
    const ask = new ScriptedAsk();
    await openFoods(foods, ask, entries);
    await deleteFrom('Rolled oats');
    expect(ask.question?.message).toBe('Rolled oats will be removed from your catalog.');

    // When the user says to
    await act(async () => ask.answer(true));

    // Then it is gone from Foods, with no alert, and its entry is kept
    expect(await screen.findByText('Milk')).toBeOnTheScreen();
    expect(screen.queryByText('Rolled oats')).not.toBeOnTheScreen();
    expect(screen.queryByRole('alert')).not.toBeOnTheScreen();
    expect(await foods.list()).toHaveLength(1);
    expect(await entries.listOn('2026-11-24')).toHaveLength(1);
  });

  it('says no more of a delete that failed once Foods is left', async () => {
    // Given a food that could not be deleted, and the user gone to Today
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'milk', macros: { protein: 3, carbohydrate: 5, fat: 3 } });
    foods.unwritable = true;
    const ask = new ScriptedAsk();
    await openFoods(foods, ask);
    await deleteFrom('Milk');
    await act(async () => ask.answer(true));
    expect(await screen.findByRole('alert')).toBeOnTheScreen();
    await act(() => router.navigate('/'));

    // When the user comes back
    await act(() => router.navigate('/foods'));

    // Then the food is there, and nothing is said of it: what stopped it may be gone
    expect(await screen.findByText('Milk')).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).not.toBeOnTheScreen();
  });

  it('asks nothing more while it asks, or while it deletes', async () => {
    // Given Foods open on two, with one asked about, and the other's Delete pressed over the question
    const foods = new InMemoryFoodStore();
    const macros = { protein: 3, carbohydrate: 5, fat: 3 };
    for (const name of ['milk', 'oats']) await foods.add({ name, macros });
    const deleted = foods.holdWrites();
    const ask = new ScriptedAsk();
    await openFoods(foods, ask);
    await deleteFrom('Milk');
    await deleteFrom('Oats');
    expect(ask.question?.message).toMatch(/^Milk will be removed from your catalog\./);
    await act(async () => ask.answer(true));

    // When it is pressed again while the first is being deleted
    await deleteFrom('Oats');

    // Then nothing is asked, nor while the list is read again, and the first alone goes
    expect(ask.question).toBeUndefined();
    const read = foods.holdNextRead();
    await act(async () => deleted());
    await deleteFrom('Milk');
    expect(ask.question).toBeUndefined();
    await act(async () => read());
    expect(screen.getByText('Oats')).toBeOnTheScreen();
    expect(screen.queryByText('Milk')).not.toBeOnTheScreen();
  });

  it('says what to do where there are no foods, and shows no figure', async () => {
    // Given no foods
    const foods = new InMemoryFoodStore();

    // When the user opens Foods
    await openFoods(foods);

    // Then the page says so and offers the way on
    expect(await screen.findByText('Build your food catalog')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Add your first food' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Add food' })).not.toBeOnTheScreen();
    expect(screen.queryByText(/kcal/)).not.toBeOnTheScreen();
  });

  it('announces that it could not read the foods', async () => {
    // Given foods that cannot be read
    const foods = new InMemoryFoodStore();
    foods.unreadable = true;

    // When the user opens Foods
    await openFoods(foods);

    // Then a screen reader is told at once
    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t load your foods');
  });

  it('says it could not read the foods, rather than that there are none', async () => {
    // Given a food that cannot be read
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    foods.unreadable = true;

    // When the user opens Foods
    await openFoods(foods);

    // Then the page says so, offers to try again, and claims nothing
    expect(await screen.findByText('Couldn’t load your foods')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeOnTheScreen();
    expect(screen.queryByText('Build your food catalog')).not.toBeOnTheScreen();
    expect(screen.queryByText('Oats')).not.toBeOnTheScreen();
  });

  it('says nothing of the last reading while it reads again', async () => {
    // Given Foods open on foods that could not be read, with the next reading slow
    const foods = new InMemoryFoodStore();
    foods.unreadable = true;
    await openFoods(foods);
    const tryAgain = await screen.findByRole('button', { name: 'Retry' });
    foods.holdNextRead();

    // When the user tries again
    await userEvent.press(tryAgain);

    // Then the page no longer says they could not be read, nor that there are none
    expect(screen.queryByText('Couldn’t load your foods')).not.toBeOnTheScreen();
    expect(screen.queryByText('Build your food catalog')).not.toBeOnTheScreen();
  });

  it('reads the foods again when asked, once they can be read', async () => {
    // Given Foods open on foods that could not be read, and now can be
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    foods.unreadable = true;
    await openFoods(foods);
    const tryAgain = await screen.findByRole('button', { name: 'Retry' });
    foods.unreadable = false;

    // When the user tries again
    await userEvent.press(tryAgain);

    // Then the foods are listed, and nothing says they could not be read
    expect(await screen.findByText('Oats')).toBeOnTheScreen();
    expect(screen.queryByText('Couldn’t load your foods')).not.toBeOnTheScreen();
  });
});

describe('Foods’ tags', () => {
  it('shows a food’s Tags under its row, alphabetical, heard as Tags on it', async () => {
    // Given Skyr carrying Lunch and Breakfast
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'skyr', macros: { protein: 11, carbohydrate: 4, fat: 0.2 } }, [
      'Lunch',
      'Breakfast',
    ]);

    // When the user opens Foods
    await openFoods(foods);

    // Then its Tags stand under it, Breakfast then Lunch
    const pills = within(
      await screen.findByLabelText('Tags on Skyr: Breakfast, Lunch'),
    ).getAllByText(/^(Breakfast|Lunch)$/);
    expect(pills).toHaveLength(2);
    expect(pills[0]).toHaveTextContent('Breakfast');
    expect(pills[1]).toHaveTextContent('Lunch');
  });

  it('shows four Tags and how many more past five, heard as more tags on the food', async () => {
    // Given Skyr carrying six Tags
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'skyr', macros: { protein: 11, carbohydrate: 4, fat: 0.2 } }, [
      'Breakfast',
      'Dairy',
      'Lunch',
      'Protein',
      'Snack',
      'Sweet',
    ]);

    // When the user opens Foods
    await openFoods(foods);

    // Then the first four show, and +2 for the rest
    const pills = within(
      await screen.findByLabelText('Tags on Skyr: Breakfast, Dairy, Lunch, Protein, and 2 more'),
    );
    expect(pills.getByText('Protein')).toBeOnTheScreen();
    expect(pills.queryByText('Snack')).not.toBeOnTheScreen();
    expect(pills.getByLabelText('2 more tags on Skyr')).toHaveTextContent('+2');
  });

  it('shows five Tags whole, with nothing said of more', async () => {
    // Given Skyr carrying five Tags
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'skyr', macros: { protein: 11, carbohydrate: 4, fat: 0.2 } }, [
      'Breakfast',
      'Dairy',
      'Lunch',
      'Protein',
      'Snack',
    ]);

    // When the user opens Foods
    await openFoods(foods);

    // Then Snack, the fifth, shows, and no count of more
    const pills = within(
      await screen.findByLabelText('Tags on Skyr: Breakfast, Dairy, Lunch, Protein, Snack'),
    );
    expect(pills.getByText('Snack')).toBeOnTheScreen();
    expect(pills.queryByLabelText(/more tags on Skyr$/)).not.toBeOnTheScreen();
  });

  it('shows no Tags under a food that carries none', async () => {
    // Given oats with no Tags
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });

    // When the user opens Foods
    await openFoods(foods);

    // Then its row stands alone, with nothing heard as its Tags
    await screen.findByLabelText(/^Oats, /);
    expect(screen.queryByLabelText(/^Tags on Oats/)).not.toBeOnTheScreen();
  });
});
