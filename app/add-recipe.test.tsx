import { act, fireEvent, screen, userEvent, waitFor, within } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { ScriptedAsk } from '@/components/ScriptedAsk';
import { TestProviders } from '@/components/TestProviders';
import { Text } from '@/components/Text';
import { InMemoryFoodStore } from '@/storage/InMemoryFoodStore';
import { InMemoryRecipeStore } from '@/storage/InMemoryRecipeStore';

import { startSwipe } from '../tests/swipe';

import AddFood from './add-food';
import AddIngredient from './add-ingredient';
import AddRecipe from './add-recipe';
import CommonFoods from './common-foods';
import FinishRecipe from './finish-recipe';
import IngredientGrams from './ingredient-grams';
import WeighRecipe from './weigh-recipe';

/** Oats and Skyr kept as foods. */
const oatsAndSkyr = async () => {
  const foods = new InMemoryFoodStore();
  await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
  await foods.add({ name: 'Skyr', macros: { protein: 11, carbohydrate: 4, fat: 0.2 } });
  return foods;
};

/** Opens New recipe, over `foods`, and `recipes` where they are given. */
const openAddRecipe = (
  foods: InMemoryFoodStore,
  recipes?: InMemoryRecipeStore,
  ask?: ScriptedAsk,
) =>
  renderRouter(
    {
      _layout: () => <Stack />,
      index: () => null,
      'add-recipe': AddRecipe,
      'add-ingredient': AddIngredient,
      'ingredient-grams': IngredientGrams,
      'add-food': AddFood,
      'common-foods': CommonFoods,
      // Foods, as far as a link to it goes.
      foods: () => <Text>The foods</Text>,
    },
    {
      initialUrl: '/add-recipe',
      wrapper: ({ children }: { children: ReactNode }) => (
        <TestProviders foods={foods} recipes={recipes} ask={ask}>
          {children}
        </TestProviders>
      ),
    },
  );

describe('Add recipe', () => {
  it('offers Log’s own list of foods from Add ingredient', async () => {
    // Given New recipe open and named Chilli, over Oats and Skyr
    const foods = await oatsAndSkyr();
    const user = userEvent.setup();
    await openAddRecipe(foods);
    await user.type(await screen.findByLabelText('Recipe name'), 'Chilli');

    // When Add ingredient is pressed
    await user.press(await screen.findByRole('button', { name: 'Add ingredient' }));

    // Then the list of foods is open, with its filter and each food
    expect(await screen.findByLabelText('Filter foods')).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Add Oats, /)).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Add Skyr, /)).toBeOnTheScreen();
  });

  it('offers the catalog’s Broccoli under Common foods on Add ingredient, heard as Add Broccoli', async () => {
    // Given Add ingredient open over Oats and Skyr
    const foods = await oatsAndSkyr();
    const user = userEvent.setup();
    await openAddRecipe(foods);
    await user.type(await screen.findByLabelText('Recipe name'), 'Chilli');
    await user.press(await screen.findByRole('button', { name: 'Add ingredient' }));

    // When "broc", which the catalog's Broccoli holds, is typed in the filter
    await user.type(await screen.findByLabelText('Filter foods'), 'broc');

    // Then the Common foods card offers Broccoli at 31 kcal (4 × 4 + 1.2 × 4 + 0.4 × 9 + 3.5 × 2 = 31.4),
    // heard as Add Broccoli, and nothing says no foods match
    expect(await screen.findByRole('header', { name: 'Common foods' })).toBeOnTheScreen();
    const row = screen.getByRole('button', {
      name: 'Add Broccoli, 31 calories, 4 grams of protein per 100 grams',
    });
    expect(within(row).getByText('Broccoli')).toBeOnTheScreen();
    expect(screen.queryByText('No foods match “broc”.')).not.toBeOnTheScreen();
  });

  it('keeps the filter on Add ingredient over an empty catalog, under the words of finding a common food', async () => {
    // Given New recipe named Chilli, with no foods kept
    const user = userEvent.setup();
    await openAddRecipe(new InMemoryFoodStore());
    await user.type(await screen.findByLabelText('Recipe name'), 'Chilli');

    // When Add ingredient is pressed
    await user.press(await screen.findByRole('button', { name: 'Add ingredient' }));

    // Then the filter stands, over the words of finding a common food, in place of the ask for a first food
    expect(await screen.findByLabelText('Filter foods')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'No foods yet. Type a food’s name to find a common food, or add one from Foods.',
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByText('Build your food catalog')).not.toBeOnTheScreen();
  });

  it('opens the grams of the catalog’s Broccoli pressed on Add ingredient', async () => {
    // Given Add ingredient open from New recipe named Chilli, over Oats and Skyr, with "broc" typed
    const user = userEvent.setup();
    await openAddRecipe(await oatsAndSkyr());
    await user.type(await screen.findByLabelText('Recipe name'), 'Chilli');
    await user.press(screen.getByRole('button', { name: 'Add ingredient' }));
    await user.type(await screen.findByLabelText('Filter foods'), 'broc');

    // When the catalog's Broccoli is pressed
    await user.press(await screen.findByRole('button', { name: /^Add Broccoli, 31/ }));

    // Then its grams page opens, named Broccoli
    expect(await screen.findByRole('header', { name: 'Broccoli' })).toBeOnTheScreen();
  });

  it('adds the catalog’s Broccoli to the Recipe and to Foods, linked, counted in the raw total', async () => {
    // Given New recipe named Chilli, holding 100 g of oats (330 kcal), and Add ingredient open with "broc" typed
    const foods = await oatsAndSkyr();
    const user = userEvent.setup();
    await openAddRecipe(foods);
    await user.type(await screen.findByLabelText('Recipe name'), 'Chilli');
    await user.press(screen.getByRole('button', { name: 'Add ingredient' }));
    await user.press(await screen.findByLabelText(/^Add Oats, /));
    await user.type(await screen.findByLabelText('Weight (g)'), '100');
    await user.press(screen.getByRole('button', { name: 'Add to recipe' }));
    await user.press(await screen.findByRole('button', { name: 'Add ingredient' }));
    await user.type(await screen.findByLabelText('Filter foods'), 'broc');

    // When the catalog's Broccoli is added at 200 g
    await user.press(await screen.findByRole('button', { name: /^Add Broccoli, 31/ }));
    await user.type(await screen.findByLabelText('Weight (g)'), '200');
    await user.press(screen.getByRole('button', { name: 'Add to recipe' }));

    // Then Chilli lists the broccoli at 200 g and 63 kcal (31.4 × 2 = 62.8), the raw total is 300 g and
    // 393 kcal (330 + 62.8), and Broccoli is a Food linked to F001905
    expect(await screen.findByLabelText('Broccoli, 200 grams, 63 calories')).toBeOnTheScreen();
    expect(screen.getByText(/^Raw total 300\sg · 393\skcal$/)).toBeOnTheScreen();
    expect(await foods.list()).toContainEqual(
      expect.objectContaining({ id: 3, name: 'Broccoli', commonKey: 'F001905' }),
    );
  });

  it('keeps a new Recipe with the catalog’s Broccoli as its first Ingredient', async () => {
    // Given New recipe named Stir fry, with no Ingredient, and Add ingredient open with "broc" typed
    const foods = await oatsAndSkyr();
    const user = userEvent.setup();
    await openAddRecipe(foods);
    await user.type(await screen.findByLabelText('Recipe name'), 'Stir fry');
    await user.press(screen.getByRole('button', { name: 'Add ingredient' }));
    await user.type(await screen.findByLabelText('Filter foods'), 'broc');

    // When the catalog's Broccoli is added at 200 g
    await user.press(await screen.findByRole('button', { name: /^Add Broccoli, 31/ }));
    await user.type(await screen.findByLabelText('Weight (g)'), '200');
    await user.press(screen.getByRole('button', { name: 'Add to recipe' }));

    // Then Stir fry lists the broccoli at 200 g and 63 kcal (31.4 × 2 = 62.8), and says it is kept
    expect(await screen.findByLabelText('Broccoli, 200 grams, 63 calories')).toBeOnTheScreen();
    expect(screen.getByText('Kept as you go. Weigh it when it’s cooked.')).toBeOnTheScreen();
  });

  it('adds no Food and no Ingredient when the catalog’s Broccoli is cancelled at its grams', async () => {
    // Given Chilli holding 100 g of oats, and the grams page of the catalog's Broccoli with 200 typed
    const foods = await oatsAndSkyr();
    const recipes = new InMemoryRecipeStore(foods);
    const ask = new ScriptedAsk();
    const user = userEvent.setup();
    await openAddRecipe(foods, recipes, ask);
    await user.type(await screen.findByLabelText('Recipe name'), 'Chilli');
    await user.press(screen.getByRole('button', { name: 'Add ingredient' }));
    await user.press(await screen.findByLabelText(/^Add Oats, /));
    await user.type(await screen.findByLabelText('Weight (g)'), '100');
    await user.press(screen.getByRole('button', { name: 'Add to recipe' }));
    await user.press(await screen.findByRole('button', { name: 'Add ingredient' }));
    await user.type(await screen.findByLabelText('Filter foods'), 'broc');
    await user.press(await screen.findByRole('button', { name: /^Add Broccoli, 31/ }));
    await user.type(await screen.findByLabelText('Weight (g)'), '200');

    // When the page is cancelled, and what was typed discarded
    await user.press(screen.getByRole('button', { name: 'Cancel' }));
    await act(async () => ask.answer(true));

    // Then Add ingredient is back, Oats and Skyr are still the only Foods, and Chilli holds only the oats
    expect(await screen.findByLabelText('Filter foods')).toBeOnTheScreen();
    expect((await foods.list()).map(({ name }) => name)).toEqual(['Oats', 'Skyr']);
    const [chilli] = await recipes.list();
    expect(chilli!.ingredients.map(({ food, grams }) => [food.name, grams])).toEqual([
      ['Oats', 100],
    ]);
  });

  it('lists the catalog’s Broccoli only as the Food made from it, once it is added', async () => {
    // Given Stir fry kept with 200 g of the catalog's Broccoli, so made a Food
    const foods = await oatsAndSkyr();
    const user = userEvent.setup();
    await openAddRecipe(foods);
    await user.type(await screen.findByLabelText('Recipe name'), 'Stir fry');
    await user.press(screen.getByRole('button', { name: 'Add ingredient' }));
    await user.type(await screen.findByLabelText('Filter foods'), 'broc');
    await user.press(await screen.findByRole('button', { name: /^Add Broccoli, 31/ }));
    await user.type(await screen.findByLabelText('Weight (g)'), '200');
    await user.press(screen.getByRole('button', { name: 'Add to recipe' }));
    await screen.findByLabelText('Broccoli, 200 grams, 63 calories');

    // When Add ingredient is opened again, with "broc" typed
    await user.press(screen.getByRole('button', { name: 'Add ingredient' }));
    await user.type(await screen.findByLabelText('Filter foods'), 'broc');

    // Then Broccoli is offered once, among the user's Foods, and the Common foods card still offers
    // Broccolini, which "broc" also matches
    expect(await screen.findAllByRole('button', { name: /^Add Broccoli, 31/ })).toHaveLength(1);
    expect(screen.getByRole('header', { name: 'Matching foods' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Add Broccolini, / })).toBeOnTheScreen();
  });

  it('lists an Ingredient once it is added, with its grams, its calories and the raw total', async () => {
    // Given New recipe named Chilli, over Oats (330 kcal per 100 g) and Skyr
    const foods = await oatsAndSkyr();
    const user = userEvent.setup();
    await openAddRecipe(foods);
    await user.type(await screen.findByLabelText('Recipe name'), 'Chilli');

    // When 100 g of oats is added
    await user.press(screen.getByRole('button', { name: 'Add ingredient' }));
    await user.press(await screen.findByLabelText(/^Add Oats, /));
    await user.type(await screen.findByLabelText('Weight (g)'), '100');
    await user.press(screen.getByRole('button', { name: 'Add to recipe' }));

    // Then New recipe lists the oats at 100 g and 330 kcal, the raw total, and that it is kept
    expect(await screen.findByLabelText('Oats, 100 grams, 330 calories')).toBeOnTheScreen();
    expect(screen.getByText(/^Raw total 100\sg · 330\skcal$/)).toBeOnTheScreen();
    expect(screen.getByText('Kept as you go. Weigh it when it’s cooked.')).toBeOnTheScreen();
  });

  it('reaches a new food from Add ingredient, and offers it once it is saved', async () => {
    // Given the list of foods open from New recipe named Chilli, over Oats
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    const user = userEvent.setup();
    await openAddRecipe(foods);
    await user.type(await screen.findByLabelText('Recipe name'), 'Chilli');
    await user.press(screen.getByRole('button', { name: 'Add ingredient' }));
    await user.press(await screen.findByRole('button', { name: 'Add food' }));

    // When a food, Beans, is filled in and saved
    await user.type(await screen.findByLabelText('Name'), 'Beans');
    await user.type(screen.getByLabelText('Protein per 100 g'), '21');
    await user.type(screen.getByLabelText('Carbohydrate per 100 g'), '60');
    await user.type(screen.getByLabelText('Fat per 100 g'), '1');
    await user.press(screen.getByRole('button', { name: 'Save food' }));

    // Then the list of foods is showing again, offering the beans to put in
    expect(await screen.findByLabelText(/^Add Beans, /)).toBeOnTheScreen();
  });

  it('goes back to Add ingredient from a new food filled from a common food, and offers it once it is saved', async () => {
    // Given Add food reached from Add ingredient on New recipe named Chilli, over Oats
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    const user = userEvent.setup();
    await openAddRecipe(foods);
    await user.type(await screen.findByLabelText('Recipe name'), 'Chilli');
    await user.press(screen.getByRole('button', { name: 'Add ingredient' }));
    await user.press(await screen.findByRole('button', { name: 'Add food' }));

    // When it is filled from the catalog's Carrot and saved
    await user.press(await screen.findByRole('button', { name: 'Fill from a common food' }));
    await user.press(await screen.findByRole('button', { name: /^Fill with Carrot, \d/ }));
    await screen.findByDisplayValue('Carrot');
    await user.press(screen.getByRole('button', { name: 'Save food' }));

    // Then the list of foods is showing again, offering Carrot to put in, and Foods is not
    expect(await screen.findByLabelText(/^Add Carrot, /)).toBeOnTheScreen();
    expect(screen.queryByText('The foods')).not.toBeOnTheScreen();
  });

  it('says the ingredient could not be added, and keeps what was typed, when the recipes cannot be written', async () => {
    // Given New recipe named Chilli over recipes that cannot be written, with oats chosen
    const foods = await oatsAndSkyr();
    const recipes = new InMemoryRecipeStore(foods);
    recipes.unwritable = true;
    const user = userEvent.setup();
    await openAddRecipe(foods, recipes);
    await user.type(await screen.findByLabelText('Recipe name'), 'Chilli');
    await user.press(screen.getByRole('button', { name: 'Add ingredient' }));
    await user.press(await screen.findByLabelText(/^Add Oats, /));
    await user.type(await screen.findByLabelText('Weight (g)'), '100');

    // When Add to recipe is pressed
    await user.press(screen.getByRole('button', { name: 'Add to recipe' }));

    // Then it says so above the button, and the grams are still there
    expect(
      await screen.findByText('Could not add the ingredient. What you typed is still here.'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Weight (g)')).toHaveDisplayValue('100');
  });

  it('asks Discard this ingredient? before grams typed are left, and keeps them when kept', async () => {
    // Given the grams page open on oats, named Chilli, with 100 typed
    const foods = await oatsAndSkyr();
    const ask = new ScriptedAsk();
    const user = userEvent.setup();
    await openAddRecipe(foods, undefined, ask);
    await user.type(await screen.findByLabelText('Recipe name'), 'Chilli');
    await user.press(screen.getByRole('button', { name: 'Add ingredient' }));
    await user.press(await screen.findByLabelText(/^Add Oats, /));
    await user.type(await screen.findByLabelText('Weight (g)'), '100');

    // When the user cancels, and then keeps the page
    await user.press(screen.getByRole('button', { name: 'Cancel' }));
    expect(ask.question).toEqual({ title: 'Discard this ingredient?', loses: 'Discard' });
    await act(async () => ask.answer(false));

    // Then the grams are still there
    expect(screen.getByLabelText('Weight (g)')).toHaveDisplayValue('100');
  });

  it('puts a second Ingredient in the same Recipe, and the raw total holds both', async () => {
    // Given Chilli with 100 g of oats added (330 kcal) over Oats and Skyr (61.8 kcal per 100 g)
    const foods = await oatsAndSkyr();
    const user = userEvent.setup();
    await openAddRecipe(foods);
    await user.type(await screen.findByLabelText('Recipe name'), 'Chilli');
    await user.press(screen.getByRole('button', { name: 'Add ingredient' }));
    await user.press(await screen.findByLabelText(/^Add Oats, /));
    await user.type(await screen.findByLabelText('Weight (g)'), '100');
    await user.press(screen.getByRole('button', { name: 'Add to recipe' }));
    await screen.findByLabelText('Oats, 100 grams, 330 calories');

    // When 200 g of skyr is added
    await user.press(screen.getByRole('button', { name: 'Add ingredient' }));
    await user.press(await screen.findByLabelText(/^Add Skyr, /));
    await user.type(await screen.findByLabelText('Weight (g)'), '200');
    await user.press(screen.getByRole('button', { name: 'Add to recipe' }));

    // Then the one Recipe lists both, 300 g and 330 + 123.6 kcal raw
    expect(await screen.findByLabelText('Skyr, 200 grams, 124 calories')).toBeOnTheScreen();
    expect(screen.getByLabelText('Oats, 100 grams, 330 calories')).toBeOnTheScreen();
    expect(screen.getByText(/^Raw total 300\sg · 454\skcal$/)).toBeOnTheScreen();
  });

  it('offers only Add to recipe on a new Ingredient’s grams page', async () => {
    // Given Chilli kept with 100 g of oats, over Oats and Skyr
    const foods = await oatsAndSkyr();
    const user = userEvent.setup();
    await openAddRecipe(foods);
    await user.type(await screen.findByLabelText('Recipe name'), 'Chilli');
    await user.press(screen.getByRole('button', { name: 'Add ingredient' }));
    await user.press(await screen.findByLabelText(/^Add Oats, /));
    await user.type(await screen.findByLabelText('Weight (g)'), '100');
    await user.press(screen.getByRole('button', { name: 'Add to recipe' }));
    await screen.findByLabelText('Oats, 100 grams, 330 calories');

    // When skyr is chosen as the next Ingredient
    await user.press(screen.getByRole('button', { name: 'Add ingredient' }));
    await user.press(await screen.findByLabelText(/^Add Skyr, /));

    // Then its grams page offers Add to recipe, and no way to remove what is not yet in
    expect(await screen.findByRole('button', { name: 'Add to recipe' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Remove from recipe' })).not.toBeOnTheScreen();
  });

  it('is left by Cancel, page by page, without asking where nothing was typed', async () => {
    // Given the grams page open on oats, over the list and New recipe, nothing typed on it
    const foods = await oatsAndSkyr();
    const ask = new ScriptedAsk();
    const user = userEvent.setup();
    await renderRouter(
      {
        _layout: () => <Stack />,
        index: () => <Text>The first page</Text>,
        'add-recipe': AddRecipe,
        'add-ingredient': AddIngredient,
        'ingredient-grams': IngredientGrams,
      },
      {
        initialUrl: '/',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} ask={ask}>
            {children}
          </TestProviders>
        ),
      },
    );
    await act(async () => router.push('/add-recipe'));
    await act(async () => router.push('/add-ingredient'));
    await user.press(await screen.findByLabelText(/^Add Oats, /));
    await screen.findByLabelText('Weight (g)');

    // When Cancel is pressed on the grams page, the list and New recipe in turn
    await user.press(screen.getByRole('button', { name: 'Cancel' }));
    await screen.findByLabelText('Filter foods');
    await user.press(screen.getByRole('button', { name: 'Cancel' }));
    await screen.findByText('Add each food as it goes in, weighed raw.');
    await user.press(screen.getByRole('button', { name: 'Cancel' }));

    // Then the first page is showing, and nothing asked
    expect(await screen.findByText('The first page')).toBeOnTheScreen();
    expect(ask.question).toBeUndefined();
  });

  it('says nothing of what an Ingredient adds before its grams, and says they are missing as the field is left', async () => {
    // Given the grams page open on oats, from New recipe named Chilli
    const foods = await oatsAndSkyr();
    const user = userEvent.setup();
    await openAddRecipe(foods);
    await user.type(await screen.findByLabelText('Recipe name'), 'Chilli');
    await user.press(screen.getByRole('button', { name: 'Add ingredient' }));
    await user.press(await screen.findByLabelText(/^Add Oats, /));
    const grams = await screen.findByLabelText('Weight (g)');

    // When the field is left with nothing in it
    expect(screen.queryByText(/^Adds/)).not.toBeOnTheScreen();
    await act(async () => {
      fireEvent(grams, 'blur');
    });

    // Then it says the weight is missing, and still nothing of what it adds
    expect(await screen.findByText('Enter the weight in grams')).toBeOnTheScreen();
    expect(screen.queryByText(/^Adds/)).not.toBeOnTheScreen();
  });

  it('says it could not load a kept recipe, with Retry, and lists its Ingredients on Retry', async () => {
    // Given Chilli kept with 100 g of oats, and the recipes unreadable
    const foods = await oatsAndSkyr();
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.keep('Chilli', 1, 100);
    recipes.unreadable = true;
    const user = userEvent.setup();
    await renderRouter(
      { _layout: () => <Stack />, index: () => null, 'add-recipe': AddRecipe },
      {
        initialUrl: '/add-recipe?recipe=1',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes}>
            {children}
          </TestProviders>
        ),
      },
    );

    // When it says so, and Retry is pressed once they can be read
    expect(await screen.findByText('Couldn’t load your recipe')).toBeOnTheScreen();
    expect(screen.queryByText('Add each food as it goes in, weighed raw.')).not.toBeOnTheScreen();
    recipes.unreadable = false;
    await user.press(screen.getByRole('button', { name: 'Retry' }));

    // Then the oats are listed
    expect(await screen.findByLabelText('Oats, 100 grams, 330 calories')).toBeOnTheScreen();
  });

  it('keeps a name changed after the recipe is kept when step 1 is left, not as it is typed', async () => {
    // Given Chilli kept with 100 g of oats, its name then changed to Beef chilli
    const foods = await oatsAndSkyr();
    const recipes = new InMemoryRecipeStore(foods);
    const user = userEvent.setup();
    await openAddRecipe(foods, recipes);
    await user.type(await screen.findByLabelText('Recipe name'), 'Chilli');
    await user.press(screen.getByRole('button', { name: 'Add ingredient' }));
    await user.press(await screen.findByLabelText(/^Add Oats, /));
    await user.type(await screen.findByLabelText('Weight (g)'), '100');
    await user.press(screen.getByRole('button', { name: 'Add to recipe' }));
    await screen.findByLabelText('Oats, 100 grams, 330 calories');
    const name = screen.getByLabelText('Recipe name');
    await user.clear(name);
    await user.type(name, 'Beef chilli');
    const typed = (await recipes.list()).map(({ name: kept }) => kept);

    // When step 1 is left by Weigh it later
    await user.press(screen.getByRole('button', { name: 'Weigh it later' }));

    // Then it was still Chilli while typed, and is Beef chilli once left
    expect(typed).toEqual(['Chilli']);
    await waitFor(async () =>
      expect((await recipes.list()).map(({ name: kept }) => kept)).toEqual(['Beef chilli']),
    );
  });

  it('asks Discard changes?, not to discard the recipe, before a kept recipe’s typed name is left', async () => {
    // Given Chilli kept with 100 g of oats, its page open over the first, a name typed, the recipes unreadable
    const foods = await oatsAndSkyr();
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.keep('Chilli', 1, 100);
    recipes.unreadable = true;
    const ask = new ScriptedAsk();
    const user = userEvent.setup();
    await renderRouter(
      {
        _layout: () => <Stack />,
        index: () => <Text>The first page</Text>,
        'add-recipe': AddRecipe,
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
    await act(async () => router.push('/add-recipe?recipe=1'));
    await screen.findByText('Couldn’t load your recipe');
    await user.type(screen.getByLabelText('Recipe name'), 'Beef chilli');

    // When it is left by Cancel
    await user.press(screen.getByRole('button', { name: 'Cancel' }));

    // Then it asks whether to lose the typed name, not the Recipe, which is kept
    await waitFor(() => expect(ask.question?.title).toBe('Discard changes?'));
  });

  it('says to add each food, not that it could not load, for a recipe not kept yet when the recipes cannot be read', async () => {
    // Given Oats and Skyr, and the recipes unreadable
    const foods = await oatsAndSkyr();
    const recipes = new InMemoryRecipeStore(foods);
    recipes.unreadable = true;

    // When New recipe opens
    await openAddRecipe(foods, recipes);

    // Then it asks for the first Ingredient, as nothing is kept to load
    expect(await screen.findByText('Add each food as it goes in, weighed raw.')).toBeOnTheScreen();
    expect(screen.queryByText('Couldn’t load your recipe')).not.toBeOnTheScreen();
  });

  it('says a changed name could not be kept, and stays, when Weigh it later meets recipes that cannot be written', async () => {
    // Given Chilli kept with 100 g of oats, its name changed, and the recipes then unwritable
    const foods = await oatsAndSkyr();
    const recipes = new InMemoryRecipeStore(foods);
    const user = userEvent.setup();
    await openAddRecipe(foods, recipes);
    await user.type(await screen.findByLabelText('Recipe name'), 'Chilli');
    await user.press(screen.getByRole('button', { name: 'Add ingredient' }));
    await user.press(await screen.findByLabelText(/^Add Oats, /));
    await user.type(await screen.findByLabelText('Weight (g)'), '100');
    await user.press(screen.getByRole('button', { name: 'Add to recipe' }));
    await screen.findByLabelText('Oats, 100 grams, 330 calories');
    await user.type(screen.getByLabelText('Recipe name'), ' con carne');
    recipes.unwritable = true;

    // When step 1 is left by Weigh it later
    await user.press(screen.getByRole('button', { name: 'Weigh it later' }));

    // Then it says the name was not kept, the page stays, and the field keeps what was typed
    expect(
      await screen.findByText('Could not keep the name. What you typed is still here.'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Recipe name')).toHaveDisplayValue('Chilli con carne');
  });

  it('writes no name, and says nothing, when the name of a kept recipe is cleared', async () => {
    // Given Chilli kept with 100 g of oats
    const foods = await oatsAndSkyr();
    const recipes = new InMemoryRecipeStore(foods);
    const user = userEvent.setup();
    await openAddRecipe(foods, recipes);
    await user.type(await screen.findByLabelText('Recipe name'), 'Chilli');
    await user.press(screen.getByRole('button', { name: 'Add ingredient' }));
    await user.press(await screen.findByLabelText(/^Add Oats, /));
    await user.type(await screen.findByLabelText('Weight (g)'), '100');
    await user.press(screen.getByRole('button', { name: 'Add to recipe' }));
    await screen.findByLabelText('Oats, 100 grams, 330 calories');

    // When its name is cleared
    await user.clear(screen.getByLabelText('Recipe name'));

    // Then it is still Chilli, and no fault is said
    expect((await recipes.list()).map(({ name }) => name)).toEqual(['Chilli']);
    expect(screen.queryByText(/^Could not keep the name/)).not.toBeOnTheScreen();
  });

  it('keeps a name changed after the recipe is kept when step 1 is left by Add ingredient', async () => {
    // Given Chilli kept with 100 g of oats, its name then changed to Beef chilli
    const foods = await oatsAndSkyr();
    const recipes = new InMemoryRecipeStore(foods);
    const user = userEvent.setup();
    await openAddRecipe(foods, recipes);
    await user.type(await screen.findByLabelText('Recipe name'), 'Chilli');
    await user.press(screen.getByRole('button', { name: 'Add ingredient' }));
    await user.press(await screen.findByLabelText(/^Add Oats, /));
    await user.type(await screen.findByLabelText('Weight (g)'), '100');
    await user.press(screen.getByRole('button', { name: 'Add to recipe' }));
    await screen.findByLabelText('Oats, 100 grams, 330 calories');
    const name = screen.getByLabelText('Recipe name');
    await user.clear(name);
    await user.type(name, 'Beef chilli');

    // When step 1 is left by Add ingredient
    await user.press(screen.getByRole('button', { name: 'Add ingredient' }));

    // Then the list of foods opens, and the kept Recipe is Beef chilli
    expect(await screen.findByLabelText(/^Add Skyr, /)).toBeOnTheScreen();
    expect((await recipes.list()).map(({ name: kept }) => kept)).toEqual(['Beef chilli']);
  });

  it('keeps a changed name and opens step 2 when Weigh it now is pressed, its filled name typed over', async () => {
    // Given Chilli kept with 100 g of oats, its page open, its filled name (#393) changed to Beef chilli
    const foods = await oatsAndSkyr();
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.keep('Chilli', 1, 100);
    const user = userEvent.setup();
    await renderRouter(
      {
        _layout: () => <Stack />,
        'add-recipe': AddRecipe,
        'weigh-recipe': () => <Text>Weigh it</Text>,
      },
      {
        initialUrl: '/add-recipe?recipe=1',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes}>
            {children}
          </TestProviders>
        ),
      },
    );
    await screen.findByLabelText('Oats, 100 grams, 330 calories');
    await user.clear(screen.getByLabelText('Recipe name'));
    await user.type(screen.getByLabelText('Recipe name'), 'Beef chilli');

    // When Weigh it now is pressed
    await user.press(screen.getByRole('button', { name: 'Weigh it now' }));

    // Then step 2 is open, and the kept Recipe is Beef chilli
    expect(await screen.findByText('Weigh it')).toBeOnTheScreen();
    expect((await recipes.list()).map(({ name }) => name)).toEqual(['Beef chilli']);
  });

  it('opens step 2 on this Recipe, its raw total offered, when Weigh it now is pressed', async () => {
    // Given Chilli kept with 100 g of oats, its page open with its name
    const foods = await oatsAndSkyr();
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.keep('Chilli', 1, 100);
    const user = userEvent.setup();
    await renderRouter(
      { _layout: () => <Stack />, 'add-recipe': AddRecipe, 'weigh-recipe': WeighRecipe },
      {
        initialUrl: '/add-recipe?recipe=1',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes}>
            {children}
          </TestProviders>
        ),
      },
    );
    await screen.findByLabelText('Oats, 100 grams, 330 calories');
    await user.type(screen.getByLabelText('Recipe name'), 'Chilli');

    // When Weigh it now is pressed
    await user.press(screen.getByRole('button', { name: 'Weigh it now' }));

    // Then step 2 is of Chilli: its raw total is offered as the Cooked weight
    expect(
      await screen.findByRole('button', { name: /^Nothing cooked off: 100.g$/ }),
    ).toBeOnTheScreen();
  });

  it('still asks Discard this recipe? for a typed name once Add ingredient is come back from with nothing added', async () => {
    // Given New recipe open over the first page, Chilli typed, Add ingredient opened and left
    const foods = await oatsAndSkyr();
    const ask = new ScriptedAsk();
    const user = userEvent.setup();
    await renderRouter(
      {
        _layout: () => <Stack />,
        index: () => <Text>The first page</Text>,
        'add-recipe': AddRecipe,
        'add-ingredient': AddIngredient,
      },
      {
        initialUrl: '/',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} ask={ask}>
            {children}
          </TestProviders>
        ),
      },
    );
    await act(async () => router.push('/add-recipe'));
    await user.type(await screen.findByLabelText('Recipe name'), 'Chilli');
    await user.press(screen.getByRole('button', { name: 'Add ingredient' }));
    await screen.findByRole('button', { name: /^Add Oats/ });
    await act(async () => router.back());
    await screen.findByLabelText('Recipe name');

    // When New recipe is left
    await act(async () => router.back());

    // Then it asks before the typed name, kept nowhere, is thrown away
    await waitFor(() => expect(ask.question?.title).toBe('Discard this recipe?'));
  });

  it('asks nothing when a renamed Recipe is weighed now and saved, and closes to Foods', async () => {
    // Given Chilli kept with 100 g of oats, its page open over Foods, renamed Beef chilli
    const foods = await oatsAndSkyr();
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.keep('Chilli', 1, 100);
    const ask = new ScriptedAsk();
    const user = userEvent.setup();
    await renderRouter(
      {
        _layout: () => <Stack />,
        foods: () => <Text>The foods</Text>,
        'add-recipe': AddRecipe,
        'weigh-recipe': WeighRecipe,
        'finish-recipe': FinishRecipe,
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
    await act(async () => router.push('/add-recipe?recipe=1'));
    await screen.findByLabelText('Oats, 100 grams, 330 calories');
    await user.type(screen.getByLabelText('Recipe name'), 'Beef chilli');
    await user.press(screen.getByRole('button', { name: 'Weigh it now' }));
    await user.type(await screen.findByLabelText('Cooked weight (g)'), '250');
    await user.press(screen.getByRole('button', { name: 'Next' }));

    // When the recipe is saved on step 3
    await user.press(await screen.findByRole('button', { name: 'Save recipe' }));

    // Then Foods shows again and nothing asked to discard the name, which was saved
    expect(await screen.findByText('The foods')).toBeOnTheScreen();
    expect(ask.question).toBeUndefined();
  });

  it('keeps a kept recipe’s changed name by Weigh it later even when the recipes could not be read', async () => {
    // Given Chilli kept, its page open with the recipes unreadable, and Beef chilli typed
    const foods = await oatsAndSkyr();
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.keep('Chilli', 1, 100);
    recipes.unreadable = true;
    const user = userEvent.setup();
    await renderRouter(
      { _layout: () => <Stack />, 'add-recipe': AddRecipe, foods: () => <Text>Foods</Text> },
      {
        initialUrl: '/add-recipe?recipe=1',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes}>
            {children}
          </TestProviders>
        ),
      },
    );
    await screen.findByText('Couldn’t load your recipe');
    await user.type(screen.getByLabelText('Recipe name'), 'Beef chilli');

    // When step 1 is left by Weigh it later
    await user.press(screen.getByRole('button', { name: 'Weigh it later' }));

    // Then the kept Recipe is Beef chilli
    recipes.unreadable = false;
    await waitFor(async () =>
      expect((await recipes.list()).map(({ name }) => name)).toEqual(['Beef chilli']),
    );
  });

  it('keeps the name it had, and says one is needed, when a cleared name is left by Weigh it later', async () => {
    // Given Chilli kept with 100 g of oats, its name then cleared
    const foods = await oatsAndSkyr();
    const recipes = new InMemoryRecipeStore(foods);
    const user = userEvent.setup();
    await openAddRecipe(foods, recipes);
    await user.type(await screen.findByLabelText('Recipe name'), 'Chilli');
    await user.press(screen.getByRole('button', { name: 'Add ingredient' }));
    await user.press(await screen.findByLabelText(/^Add Oats, /));
    await user.type(await screen.findByLabelText('Weight (g)'), '100');
    await user.press(screen.getByRole('button', { name: 'Add to recipe' }));
    await screen.findByLabelText('Oats, 100 grams, 330 calories');
    await user.clear(screen.getByLabelText('Recipe name'));

    // When step 1 is left by Weigh it later
    await user.press(screen.getByRole('button', { name: 'Weigh it later' }));

    // Then it says a name is needed, stays, and the kept Recipe is still Chilli
    expect(await screen.findByText('Enter a name for this recipe')).toBeOnTheScreen();
    expect(screen.queryByText(/^Could not keep the name/)).not.toBeOnTheScreen();
    expect((await recipes.list()).map(({ name }) => name)).toEqual(['Chilli']);
  });

  it('leaves a kept recipe by Cancel without asking when its name is as kept, filled from the reading', async () => {
    // Given Chilli kept with 100 g of oats, its page open over the first, its name filled as kept (#393)
    const foods = await oatsAndSkyr();
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.keep('Chilli', 1, 100);
    const ask = new ScriptedAsk();
    const user = userEvent.setup();
    await renderRouter(
      {
        _layout: () => <Stack />,
        index: () => <Text>The first page</Text>,
        'add-recipe': AddRecipe,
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
    await act(async () => router.push('/add-recipe?recipe=1'));
    await screen.findByLabelText('Oats, 100 grams, 330 calories');
    expect(screen.getByLabelText('Recipe name')).toHaveDisplayValue('Chilli');

    // When it is left by Cancel
    await user.press(screen.getByRole('button', { name: 'Cancel' }));

    // Then it leaves without asking, since nothing typed is lost
    expect(await screen.findByText('The first page')).toBeOnTheScreen();
    expect(ask.question).toBeUndefined();
  });

  it('leaves for Foods by Weigh it later, writing nothing, when the name is as kept', async () => {
    // Given Chilli kept with 100 g of oats, its name as kept, and the recipes then unwritable
    const foods = await oatsAndSkyr();
    const recipes = new InMemoryRecipeStore(foods);
    const ask = new ScriptedAsk();
    const user = userEvent.setup();
    await openAddRecipe(foods, recipes, ask);
    await user.type(await screen.findByLabelText('Recipe name'), 'Chilli');
    await user.press(screen.getByRole('button', { name: 'Add ingredient' }));
    await user.press(await screen.findByLabelText(/^Add Oats, /));
    await user.type(await screen.findByLabelText('Weight (g)'), '100');
    await user.press(screen.getByRole('button', { name: 'Add to recipe' }));
    await screen.findByLabelText('Oats, 100 grams, 330 calories');
    recipes.unwritable = true;

    // When step 1 is left by Weigh it later
    await user.press(screen.getByRole('button', { name: 'Weigh it later' }));

    // Then Foods is showing, since there was nothing to save
    expect(await screen.findByText('The foods')).toBeOnTheScreen();
    expect(screen.queryByText(/^Could not keep the name/)).not.toBeOnTheScreen();
  });

  it('leaves for Foods without asking once Weigh it later has saved a changed name', async () => {
    // Given Chilli kept with 100 g of oats, its name then changed to Beef chilli
    const foods = await oatsAndSkyr();
    const recipes = new InMemoryRecipeStore(foods);
    const ask = new ScriptedAsk();
    const user = userEvent.setup();
    await openAddRecipe(foods, recipes, ask);
    await user.type(await screen.findByLabelText('Recipe name'), 'Chilli');
    await user.press(screen.getByRole('button', { name: 'Add ingredient' }));
    await user.press(await screen.findByLabelText(/^Add Oats, /));
    await user.type(await screen.findByLabelText('Weight (g)'), '100');
    await user.press(screen.getByRole('button', { name: 'Add to recipe' }));
    await screen.findByLabelText('Oats, 100 grams, 330 calories');
    await user.type(screen.getByLabelText('Recipe name'), ' con carne');

    // When step 1 is left by Weigh it later
    await user.press(screen.getByRole('button', { name: 'Weigh it later' }));

    // Then Foods is showing, and nothing asked
    expect(await screen.findByText('The foods')).toBeOnTheScreen();
    expect(ask.question).toBeUndefined();
  });

  it('says a changed name could not be kept, and opens no list, when Add ingredient meets recipes that cannot be written', async () => {
    // Given Chilli kept with 100 g of oats, its name changed, and the recipes then unwritable
    const foods = await oatsAndSkyr();
    const recipes = new InMemoryRecipeStore(foods);
    const user = userEvent.setup();
    await openAddRecipe(foods, recipes);
    await user.type(await screen.findByLabelText('Recipe name'), 'Chilli');
    await user.press(screen.getByRole('button', { name: 'Add ingredient' }));
    await user.press(await screen.findByLabelText(/^Add Oats, /));
    await user.type(await screen.findByLabelText('Weight (g)'), '100');
    await user.press(screen.getByRole('button', { name: 'Add to recipe' }));
    await screen.findByLabelText('Oats, 100 grams, 330 calories');
    await user.type(screen.getByLabelText('Recipe name'), ' con carne');
    recipes.unwritable = true;

    // When step 1 is left by Add ingredient
    await user.press(screen.getByRole('button', { name: 'Add ingredient' }));

    // Then it says the name was not kept, and stays with what was typed
    expect(
      await screen.findByText('Could not keep the name. What you typed is still here.'),
    ).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Add Skyr, /)).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Recipe name')).toHaveDisplayValue('Chilli con carne');
  });

  it('shows no raw total before the first Ingredient', async () => {
    // Given Oats and Skyr
    const foods = await oatsAndSkyr();

    // When New recipe opens
    await openAddRecipe(foods);

    // Then it says to add each food, and shows no total of nothing
    expect(await screen.findByText('Add each food as it goes in, weighed raw.')).toBeOnTheScreen();
    expect(screen.queryByText(/^Raw total/)).not.toBeOnTheScreen();
  });

  it('leaves a kept recipe for Foods when Weigh it later is pressed', async () => {
    // Given Chilli with 100 g of oats added, and so kept
    const foods = await oatsAndSkyr();
    const user = userEvent.setup();
    await openAddRecipe(foods);
    await user.type(await screen.findByLabelText('Recipe name'), 'Chilli');
    await user.press(screen.getByRole('button', { name: 'Add ingredient' }));
    await user.press(await screen.findByLabelText(/^Add Oats, /));
    await user.type(await screen.findByLabelText('Weight (g)'), '100');
    await user.press(screen.getByRole('button', { name: 'Add to recipe' }));

    // When Weigh it later is pressed
    await user.press(await screen.findByRole('button', { name: 'Weigh it later' }));

    // Then Foods is showing, and New recipe is gone
    expect(await screen.findByText('The foods')).toBeOnTheScreen();
    expect(screen.queryByText('Kept as you go. Weigh it when it’s cooked.')).not.toBeOnTheScreen();
  });

  it('asks Discard this recipe? before a named recipe with no Ingredient is left', async () => {
    // Given New recipe open over the first page, a name typed and no Ingredient added
    const foods = await oatsAndSkyr();
    const ask = new ScriptedAsk();
    const user = userEvent.setup();
    await renderRouter(
      { _layout: () => <Stack />, index: () => null, 'add-recipe': AddRecipe },
      {
        initialUrl: '/',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} ask={ask}>
            {children}
          </TestProviders>
        ),
      },
    );
    await act(async () => router.push('/add-recipe'));
    await user.type(await screen.findByLabelText('Recipe name'), 'Chilli');

    // When it is left, and the user keeps it
    await act(async () => router.back());
    expect(ask.question).toEqual({ title: 'Discard this recipe?', loses: 'Discard' });
    await act(async () => ask.answer(false));

    // Then the form is there, with what was typed
    expect(screen.getByLabelText('Recipe name')).toHaveDisplayValue('Chilli');
  });

  it('says a recipe needs a name, and opens no list of foods, when Add ingredient is pressed without one', async () => {
    // Given New recipe open with no name typed
    const foods = await oatsAndSkyr();
    const user = userEvent.setup();
    await openAddRecipe(foods);

    // When Add ingredient is pressed
    await user.press(await screen.findByRole('button', { name: 'Add ingredient' }));

    // Then it says the recipe needs a name, and the list of foods did not open
    expect(await screen.findByText('Enter a name for this recipe')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Filter foods')).not.toBeOnTheScreen();
  });

  it('says to add an ingredient first, and opens nothing, when Weigh it now is pressed before the Recipe is kept', async () => {
    // Given New recipe open with Chilli typed and no Ingredient
    const foods = await oatsAndSkyr();
    const user = userEvent.setup();
    await openAddRecipe(foods);
    await user.type(await screen.findByLabelText('Recipe name'), 'Chilli');

    // When Weigh it now is pressed
    await user.press(screen.getByRole('button', { name: 'Weigh it now' }));

    // Then it says to add an ingredient first, and New recipe is still open
    expect(await screen.findByText('Add an ingredient first.')).toBeOnTheScreen();
    expect(screen.getByLabelText('Recipe name')).toHaveDisplayValue('Chilli');
  });

  it('offers no weighed Recipe as an Ingredient on Add ingredient', async () => {
    // Given Oats and Skyr, and Chilli of 100 g of oats weighed at 250 g, so a Food
    const foods = await oatsAndSkyr();
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.weigh(await recipes.keep('Chilli', 1, 100), 250, []);

    // When Add ingredient opens
    await renderRouter(
      { _layout: () => <Stack />, 'add-ingredient': AddIngredient },
      {
        initialUrl: '/add-ingredient?name=Chilli%20bowl',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes}>
            {children}
          </TestProviders>
        ),
      },
    );

    // Then oats are offered, and Chilli is not
    expect(await screen.findByRole('button', { name: /^Add Oats/ })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Add Chilli/ })).not.toBeOnTheScreen();
  });

  it('opens an Ingredient’s grams, filled, with Save, when its row is pressed', async () => {
    // Given Chilli kept with 100 g of oats, its page open
    const foods = await oatsAndSkyr();
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.keep('Chilli', 1, 100);
    const user = userEvent.setup();
    await renderRouter(
      { _layout: () => <Stack />, 'add-recipe': AddRecipe, 'ingredient-grams': IngredientGrams },
      {
        initialUrl: '/add-recipe?recipe=1',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes}>
            {children}
          </TestProviders>
        ),
      },
    );

    // When the oats' row is pressed
    await user.press(await screen.findByRole('button', { name: 'Oats, 100 grams, 330 calories' }));

    // Then their grams open at 100, to be saved
    expect(await screen.findByLabelText('Weight (g)')).toHaveDisplayValue('100');
    expect(screen.getByRole('button', { name: 'Save' })).toBeOnTheScreen();
  });

  it('opens no grams page when the touch that pressed an Ingredient’s row swiped it', async () => {
    // Given Chilli kept with 100 g of oats, its page open, and a touch on the oats' row that has begun to swipe it
    const foods = await oatsAndSkyr();
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.keep('Chilli', 1, 100);
    const user = userEvent.setup();
    await renderRouter(
      { _layout: () => <Stack />, 'add-recipe': AddRecipe, 'ingredient-grams': IngredientGrams },
      {
        initialUrl: '/add-recipe?recipe=1',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes}>
            {children}
          </TestProviders>
        ),
      },
    );
    const oats = await screen.findByRole('button', { name: 'Oats, 100 grams, 330 calories' });
    await startSwipe(oats);

    // When the row is pressed as the touch lifts
    await user.press(oats);

    // Then the recipe stays open, and no grams page opens
    expect(screen.getByText('Ingredients')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Weight (g)')).not.toBeOnTheScreen();
  });

  it('opens an Ingredient’s grams on a tap after a swipe of its row came to nothing', async () => {
    // Given Chilli kept with 100 g of oats, its page open, and a swipe of the oats' row let go before it opened
    const foods = await oatsAndSkyr();
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.keep('Chilli', 1, 100);
    const user = userEvent.setup();
    await renderRouter(
      { _layout: () => <Stack />, 'add-recipe': AddRecipe, 'ingredient-grams': IngredientGrams },
      {
        initialUrl: '/add-recipe?recipe=1',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes}>
            {children}
          </TestProviders>
        ),
      },
    );
    const oats = await screen.findByRole('button', { name: 'Oats, 100 grams, 330 calories' });
    await startSwipe(oats);
    await user.press(oats);

    // When the row is tapped by a new touch
    await fireEvent(oats, 'touchStart');
    await user.press(oats);

    // Then their grams open
    expect(await screen.findByLabelText('Weight (g)')).toHaveDisplayValue('100');
  });

  it('names an Ingredient’s grams page Edit ingredient, and says what its grams come to', async () => {
    // Given Chilli kept with 100 g of oats, its page open
    const foods = await oatsAndSkyr();
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.keep('Chilli', 1, 100);
    const user = userEvent.setup();
    await renderRouter(
      { _layout: () => <Stack />, 'add-recipe': AddRecipe, 'ingredient-grams': IngredientGrams },
      {
        initialUrl: '/add-recipe?recipe=1',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes}>
            {children}
          </TestProviders>
        ),
      },
    );

    // When the oats' row is pressed
    await user.press(await screen.findByRole('button', { name: 'Oats, 100 grams, 330 calories' }));

    // Then the page is Edit ingredient, and says its 100 g come to 330 kcal
    expect(await screen.findByText('Edit ingredient')).toBeOnTheScreen();
    expect(screen.getByText(/^Comes to 330.kcal$/)).toBeOnTheScreen();
  });

  it('refuses grams of 0 on an Ingredient’s edit, as on its add, and keeps its grams', async () => {
    // Given Chilli kept with 100 g of oats, the oats' grams opened
    const foods = await oatsAndSkyr();
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.keep('Chilli', 1, 100);
    const user = userEvent.setup();
    await renderRouter(
      { _layout: () => <Stack />, 'add-recipe': AddRecipe, 'ingredient-grams': IngredientGrams },
      {
        initialUrl: '/add-recipe?recipe=1',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes}>
            {children}
          </TestProviders>
        ),
      },
    );
    await user.press(await screen.findByRole('button', { name: 'Oats, 100 grams, 330 calories' }));
    const weight = await screen.findByLabelText('Weight (g)');
    await user.clear(weight);
    await user.type(weight, '0');

    // When Save is pressed
    await user.press(screen.getByRole('button', { name: 'Save' }));

    // Then it says grams must be more than 0, and the oats stay at 100 g
    expect(await screen.findByText('Grams must be greater than 0')).toBeOnTheScreen();
    expect((await recipes.list())[0]!.ingredients[0]!.grams).toBe(100);
  });

  it('says an Ingredient’s new grams could not be saved, what was typed kept, when the save fails', async () => {
    // Given Chilli kept with 100 g of oats, the oats' grams opened and 150 typed, and the recipes unwritable
    const foods = await oatsAndSkyr();
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.keep('Chilli', 1, 100);
    const user = userEvent.setup();
    await renderRouter(
      { _layout: () => <Stack />, 'add-recipe': AddRecipe, 'ingredient-grams': IngredientGrams },
      {
        initialUrl: '/add-recipe?recipe=1',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes}>
            {children}
          </TestProviders>
        ),
      },
    );
    await user.press(await screen.findByRole('button', { name: 'Oats, 100 grams, 330 calories' }));
    const weight = await screen.findByLabelText('Weight (g)');
    await user.clear(weight);
    await user.type(weight, '150');
    recipes.unwritable = true;

    // When Save is pressed
    await user.press(screen.getByRole('button', { name: 'Save' }));

    // Then it says the grams could not be saved, and 150 is still in the field
    expect(
      await screen.findByText('Could not save the ingredient. What you typed is still here.'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Weight (g)')).toHaveDisplayValue('150');
  });

  it('changes an Ingredient’s line and the Raw total when its new grams are saved', async () => {
    // Given Chilli kept with 100 g of oats, its page open
    const foods = await oatsAndSkyr();
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.keep('Chilli', 1, 100);
    const user = userEvent.setup();
    await renderRouter(
      { _layout: () => <Stack />, 'add-recipe': AddRecipe, 'ingredient-grams': IngredientGrams },
      {
        initialUrl: '/add-recipe?recipe=1',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes}>
            {children}
          </TestProviders>
        ),
      },
    );
    await user.press(await screen.findByRole('button', { name: 'Oats, 100 grams, 330 calories' }));
    const weight = await screen.findByLabelText('Weight (g)');
    await user.clear(weight);
    await user.type(weight, '150');

    // When Save is pressed
    await user.press(screen.getByRole('button', { name: 'Save' }));

    // Then the oats' line is 150 g, 495 kcal, and so is the Raw total
    expect(
      await screen.findByRole('button', { name: 'Oats, 150 grams, 495 calories' }),
    ).toBeOnTheScreen();
    expect(screen.getByText(/^Raw total 150.g · 495.kcal$/)).toBeOnTheScreen();
  });

  it('takes an Ingredient off the Recipe by Remove from recipe on its grams', async () => {
    // Given Chilli kept with 100 g of oats and 200 g of skyr, its page open, the oats' grams opened
    const foods = await oatsAndSkyr();
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.addIngredient(await recipes.keep('Chilli', 1, 100), 2, 200);
    const user = userEvent.setup();
    await renderRouter(
      { _layout: () => <Stack />, 'add-recipe': AddRecipe, 'ingredient-grams': IngredientGrams },
      {
        initialUrl: '/add-recipe?recipe=1',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes}>
            {children}
          </TestProviders>
        ),
      },
    );
    await user.press(await screen.findByRole('button', { name: 'Oats, 100 grams, 330 calories' }));

    // When Remove from recipe is pressed
    await user.press(await screen.findByRole('button', { name: 'Remove from recipe' }));

    // Then step 1 holds the skyr alone
    expect(await screen.findByRole('button', { name: /^Skyr, 200 grams/ })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Oats, / })).not.toBeOnTheScreen();
    expect((await recipes.list())[0]!.ingredients.map(({ food }) => food.name)).toEqual(['Skyr']);
  });

  it('deletes an Ingredient by its row’s Delete, a screen reader’s swipe, once its question is answered', async () => {
    // Given Chilli kept with 100 g of oats and 200 g of skyr, its page open
    const foods = await oatsAndSkyr();
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.addIngredient(await recipes.keep('Chilli', 1, 100), 2, 200);
    const ask = new ScriptedAsk();
    await renderRouter(
      { _layout: () => <Stack />, 'add-recipe': AddRecipe },
      {
        initialUrl: '/add-recipe?recipe=1',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes} ask={ask}>
            {children}
          </TestProviders>
        ),
      },
    );
    const row = await screen.findByRole('button', { name: 'Oats, 100 grams, 330 calories' });

    // When the oats' row is deleted, and its question answered Delete
    await act(async () => {
      fireEvent(row, 'accessibilityAction', { nativeEvent: { actionName: 'delete' } });
    });
    await waitFor(() => expect(ask.question?.title).toBe('Remove this ingredient?'));
    await act(async () => ask.answer(true));

    // Then the oats are gone from the page and the Recipe, the skyr left
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /^Oats, / })).not.toBeOnTheScreen(),
    );
    expect((await recipes.list())[0]!.ingredients.map(({ food }) => food.name)).toEqual(['Skyr']);
  });

  it('says Add an ingredient first. when Weigh it now is pressed on a Recipe with none left', async () => {
    // Given Chilli kept with 100 g of oats, then the oats removed, its page open
    const foods = await oatsAndSkyr();
    const recipes = new InMemoryRecipeStore(foods);
    const id = await recipes.keep('Chilli', 1, 100);
    await recipes.removeIngredient(id, 1);
    const user = userEvent.setup();
    await renderRouter(
      {
        _layout: () => <Stack />,
        'add-recipe': AddRecipe,
        'weigh-recipe': () => <Text>Weigh it</Text>,
      },
      {
        initialUrl: '/add-recipe?recipe=1',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes}>
            {children}
          </TestProviders>
        ),
      },
    );
    await screen.findByText('Add each food as it goes in, weighed raw.');
    await waitFor(() => expect(screen.getByLabelText('Recipe name')).toHaveDisplayValue('Chilli'));

    // When Weigh it now is pressed
    await user.press(screen.getByRole('button', { name: 'Weigh it now' }));

    // Then it says to add an ingredient first, and step 2 does not open
    expect(await screen.findByText('Add an ingredient first.')).toBeOnTheScreen();
    expect(screen.queryByText('Weigh it')).not.toBeOnTheScreen();
  });

  it('asks to remove an Ingredient by its name, said to be taken out of this recipe', async () => {
    // Given Chilli kept with 100 g of oats, its page open
    const foods = await oatsAndSkyr();
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.keep('Chilli', 1, 100);
    const ask = new ScriptedAsk();
    await renderRouter(
      { _layout: () => <Stack />, 'add-recipe': AddRecipe },
      {
        initialUrl: '/add-recipe?recipe=1',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes} ask={ask}>
            {children}
          </TestProviders>
        ),
      },
    );
    const row = await screen.findByRole('button', { name: 'Oats, 100 grams, 330 calories' });

    // When the oats' row is deleted
    await act(async () => {
      fireEvent(row, 'accessibilityAction', { nativeEvent: { actionName: 'delete' } });
    });

    // Then the question names the oats, to be taken out of this recipe
    await waitFor(() =>
      expect(ask.question).toEqual({
        title: 'Remove this ingredient?',
        message: 'Oats will be taken out of this recipe.',
        loses: 'Delete',
      }),
    );
  });

  it('says an Ingredient could not be removed, still in the recipe, when Remove from recipe fails', async () => {
    // Given Chilli kept with 100 g of oats, the oats' grams opened, and the recipes unwritable
    const foods = await oatsAndSkyr();
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.keep('Chilli', 1, 100);
    const user = userEvent.setup();
    await renderRouter(
      { _layout: () => <Stack />, 'add-recipe': AddRecipe, 'ingredient-grams': IngredientGrams },
      {
        initialUrl: '/add-recipe?recipe=1',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes}>
            {children}
          </TestProviders>
        ),
      },
    );
    await user.press(await screen.findByRole('button', { name: 'Oats, 100 grams, 330 calories' }));
    recipes.unwritable = true;

    // When Remove from recipe is pressed
    await user.press(await screen.findByRole('button', { name: 'Remove from recipe' }));

    // Then it says so, and the oats are still in Chilli
    expect(
      await screen.findByText('Could not remove the ingredient. It is still in the recipe.'),
    ).toBeOnTheScreen();
    expect((await recipes.list())[0]!.ingredients).toHaveLength(1);
  });

  it('names a new Ingredient’s grams page Add ingredient, saying what it adds', async () => {
    // Given New recipe open, Chilli typed
    const foods = await oatsAndSkyr();
    const user = userEvent.setup();
    await openAddRecipe(foods);
    await user.type(await screen.findByLabelText('Recipe name'), 'Chilli');
    await user.press(screen.getByRole('button', { name: 'Add ingredient' }));

    // When oats are chosen and 100 g typed
    await user.press(await screen.findByRole('button', { name: /^Add Oats/ }));
    await user.type(await screen.findByLabelText('Weight (g)'), '100');

    // Then the page is Add ingredient, and says it adds 330 kcal
    expect(screen.getByText('Add ingredient')).toBeOnTheScreen();
    expect(screen.getByText(/^Adds 330.kcal$/)).toBeOnTheScreen();
  });

  it('keeps a name typed before a kept Recipe is read, not taking the kept one over it', async () => {
    // Given Chilli kept with 100 g of oats, and the next read of the Recipes held
    const foods = await oatsAndSkyr();
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.keep('Chilli', 1, 100);
    const release = recipes.holdNextRead();
    const user = userEvent.setup();
    await renderRouter(
      { _layout: () => <Stack />, 'add-recipe': AddRecipe },
      {
        initialUrl: '/add-recipe?recipe=1',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes}>
            {children}
          </TestProviders>
        ),
      },
    );
    await user.type(await screen.findByLabelText('Recipe name'), 'Beef chilli');

    // When the Recipe is read
    await act(async () => release());
    await screen.findByLabelText('Oats, 100 grams, 330 calories');

    // Then the name typed stays
    expect(screen.getByLabelText('Recipe name')).toHaveDisplayValue('Beef chilli');
  });

  it('asks Discard changes? before an Ingredient’s changed grams are left, never Discard this ingredient?', async () => {
    // Given Chilli kept with 100 g of oats over the first page, the oats' grams opened and 150 typed
    const foods = await oatsAndSkyr();
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.keep('Chilli', 1, 100);
    const ask = new ScriptedAsk();
    const user = userEvent.setup();
    await renderRouter(
      { _layout: () => <Stack />, 'add-recipe': AddRecipe, 'ingredient-grams': IngredientGrams },
      {
        initialUrl: '/add-recipe?recipe=1',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes} ask={ask}>
            {children}
          </TestProviders>
        ),
      },
    );
    await user.press(await screen.findByRole('button', { name: 'Oats, 100 grams, 330 calories' }));
    const weight = await screen.findByLabelText('Weight (g)');
    await user.clear(weight);
    await user.type(weight, '150');

    // When it is left by Cancel
    await user.press(screen.getByRole('button', { name: 'Cancel' }));

    // Then it asks of the change, since the Ingredient stays in the Recipe
    await waitFor(() => expect(ask.question?.title).toBe('Discard changes?'));
  });

  it('fills a kept Recipe’s name when its page is opened fresh by its id', async () => {
    // Given Chilli kept with 100 g of oats
    const foods = await oatsAndSkyr();
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.keep('Chilli', 1, 100);

    // When New recipe is opened on it by its id, nothing carried
    await renderRouter(
      { _layout: () => <Stack />, 'add-recipe': AddRecipe },
      {
        initialUrl: '/add-recipe?recipe=1',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes}>
            {children}
          </TestProviders>
        ),
      },
    );
    await screen.findByLabelText('Oats, 100 grams, 330 calories');

    // Then its name is in the field
    expect(screen.getByLabelText('Recipe name')).toHaveDisplayValue('Chilli');
  });

  it('says the name is missing as the field is left, before anything is pressed', async () => {
    // Given New recipe open with no name typed
    const foods = await oatsAndSkyr();
    await openAddRecipe(foods);
    const name = await screen.findByLabelText('Recipe name');

    // When the field is left
    await act(async () => {
      fireEvent(name, 'blur');
    });

    // Then it says the recipe needs a name
    expect(await screen.findByText('Enter a name for this recipe')).toBeOnTheScreen();
  });

  it('asks the chosen food’s grams, and says what they add', async () => {
    // Given the list of foods open from New recipe named Chilli, over Oats (330 kcal per 100 g) and Skyr
    const foods = await oatsAndSkyr();
    const user = userEvent.setup();
    await openAddRecipe(foods);
    await user.type(await screen.findByLabelText('Recipe name'), 'Chilli');
    await user.press(await screen.findByRole('button', { name: 'Add ingredient' }));

    // When the oats are pressed and 100 g is typed
    await user.press(await screen.findByLabelText(/^Add Oats, /));
    await user.type(await screen.findByLabelText('Weight (g)'), '100');

    // Then the page names the oats, says they add 330 kcal, and offers Add to recipe
    expect(screen.getByRole('header', { name: 'Oats' })).toBeOnTheScreen();
    expect(screen.getByText(/^Adds 330\skcal$/)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Add to recipe' })).toBeOnTheScreen();
  });
});

/** Oats and Skyr, and Chilli of 100 g of oats weighed at 250 g cooked. */
const weighedChilli = async () => {
  const foods = await oatsAndSkyr();
  const recipes = new InMemoryRecipeStore(foods);
  await recipes.weigh(await recipes.keep('Chilli', 1, 100), 250, []);
  return { foods, recipes };
};

/** Opens Edit, step 1 on the Recipe weighed before, as its page's Edit does (#394). */
const openEditRecipe = (
  foods: InMemoryFoodStore,
  recipes: InMemoryRecipeStore,
  ask?: ScriptedAsk,
) =>
  renderRouter(
    {
      _layout: () => <Stack />,
      index: () => null,
      'add-recipe': AddRecipe,
      'add-ingredient': AddIngredient,
      'ingredient-grams': IngredientGrams,
      'weigh-recipe': WeighRecipe,
      'finish-recipe': FinishRecipe,
      foods: () => <Text>The foods</Text>,
    },
    {
      initialUrl: '/add-recipe?recipe=1',
      wrapper: ({ children }: { children: ReactNode }) => (
        <TestProviders foods={foods} recipes={recipes} ask={ask}>
          {children}
        </TestProviders>
      ),
    },
  );

describe('Edit recipe', () => {
  it('names a Recipe not kept yet New recipe', async () => {
    // Given Oats and Skyr
    const foods = await oatsAndSkyr();

    // When New recipe opens (#394: Edit recipe only for one weighed before)
    await openAddRecipe(foods, new InMemoryRecipeStore(foods));

    // Then it is New recipe
    expect(await screen.findByText('New recipe')).toBeOnTheScreen();
  });

  it('opens on a weighed Recipe as Edit recipe, with Save changes and Weigh it again while its grams are as weighed', async () => {
    // Given Chilli weighed at 250 g
    const { foods, recipes } = await weighedChilli();

    // When Edit opens on it (#394)
    await openEditRecipe(foods, recipes);

    // Then it is Edit recipe, offering Save changes and Weigh it again, and no Weigh it later
    expect(await screen.findByText('Edit recipe')).toBeOnTheScreen();
    expect(await screen.findByRole('button', { name: 'Save changes' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Weigh it again' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Weigh it later' })).not.toBeOnTheScreen();
  });

  it('ends with Its grams changed, Weigh it later and Weigh it now once an Ingredient’s grams change', async () => {
    // Given Edit open on Chilli weighed at 250 g with 100 g of oats
    const { foods, recipes } = await weighedChilli();
    const user = userEvent.setup();
    await openEditRecipe(foods, recipes);

    // When the oats are saved at 120 g (#394)
    await user.press(await screen.findByLabelText('Oats, 100 grams, 330 calories'));
    const field = await screen.findByLabelText('Weight (g)');
    await user.clear(field);
    await user.type(field, '120');
    await user.press(screen.getByRole('button', { name: 'Save' }));

    // Then step 1 says its grams changed, and offers Weigh it later and Weigh it now, not Save changes
    expect(
      await screen.findByText('Its grams changed, so weigh the dish again.'),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Weigh it later' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Weigh it now' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Save changes' })).not.toBeOnTheScreen();
  });

  it('keeps a new name by Save changes, still weighed at its Cooked weight, and closes to Foods', async () => {
    // Given Edit open on Chilli weighed at 250 g, renamed Beef chilli
    const { foods, recipes } = await weighedChilli();
    const user = userEvent.setup();
    await openEditRecipe(foods, recipes);
    const field = await screen.findByLabelText('Recipe name');
    await waitFor(() => expect(field).toHaveDisplayValue('Chilli'));
    await user.clear(field);
    await user.type(field, 'Beef chilli');

    // When Save changes is pressed (#394)
    await user.press(screen.getByRole('button', { name: 'Save changes' }));

    // Then Foods is open, and Beef chilli still makes 250 g
    expect(await screen.findByText('The foods')).toBeOnTheScreen();
    const [chilli] = await recipes.list();
    expect([chilli!.name, chilli!.cookedGrams]).toEqual(['Beef chilli', 250]);
  });

  it('opens a Retired Ingredient’s grams from its row, never a blank page', async () => {
    // Given Chilli of 100 g of oats and 200 g of skyr weighed at 250 g, Skyr then deleted so Retired, and Edit open on it
    const foods = await oatsAndSkyr();
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.keep('Chilli', 1, 100);
    await recipes.addIngredient(1, 2, 200);
    await recipes.weigh(1, 250, []);
    await foods.delete(2);
    const user = userEvent.setup();
    await openEditRecipe(foods, recipes);

    // When the skyr's row is pressed (ADR 0018: a Recipe keeps its Retired Ingredient, #394)
    await user.press(await screen.findByLabelText('Skyr, 200 grams, 124 calories'));

    // Then Edit ingredient is open on the skyr, at 200 g
    expect(await screen.findByText('Edit ingredient')).toBeOnTheScreen();
    expect(screen.getByLabelText('Weight (g)')).toHaveDisplayValue('200');
  });

  it('opens step 2 by Weigh it again, its Cooked weight empty, offering the last one as Same as last time', async () => {
    // Given Edit open on Chilli weighed at 250 g
    const { foods, recipes } = await weighedChilli();
    const user = userEvent.setup();
    await openEditRecipe(foods, recipes);

    // When Weigh it again is pressed (#394)
    await user.press(await screen.findByRole('button', { name: 'Weigh it again' }));

    // Then step 2 is open with no weight in, and Same as last time: 250 g
    expect(await screen.findByLabelText('Cooked weight (g)')).toHaveDisplayValue('');
    expect(screen.getByRole('button', { name: 'Same as last time: 250 g' })).toBeOnTheScreen();
  });
});
