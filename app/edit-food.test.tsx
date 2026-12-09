import { act, fireEvent, screen, userEvent, waitFor } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { ScriptedAsk } from '@/components/ScriptedAsk';
import { TestProviders } from '@/components/TestProviders';
import { weighedEntry } from '@/domain/entry';
import { InMemoryEntryStore } from '@/storage/InMemoryEntryStore';
import { InMemoryFoodStore } from '@/storage/InMemoryFoodStore';
import { InMemoryRecipeStore } from '@/storage/InMemoryRecipeStore';

import EditFood from './edit-food';

/** Skyr, with its barcode; Oats, with none. */
const skyrAndOats = async () => {
  const foods = new InMemoryFoodStore();
  await foods.add({
    name: 'Skyr',
    macros: { protein: 11, carbohydrate: 4, fat: 0.2 },
    barcode: '5711953068881',
  });
  await foods.add({ name: 'Oats', macros: { protein: 13.2, carbohydrate: 56.1, fat: 6.5 } });
  return foods;
};

/** Opens Edit food on the Food `id`, over `foods`. */
const openEditFood = (foods: InMemoryFoodStore, id: number) =>
  renderRouter(
    { _layout: () => <Stack />, index: () => null, 'edit-food': EditFood },
    {
      initialUrl: `/edit-food?id=${id}`,
      wrapper: ({ children }: { children: ReactNode }) => (
        <TestProviders foods={foods}>{children}</TestProviders>
      ),
    },
  );

describe('Edit food', () => {
  it('opens on the Food it was opened for, its name typed in', async () => {
    // Given Skyr and Oats
    const foods = await skyrAndOats();

    // When Edit food opens on Oats
    await openEditFood(foods, 2);

    // Then its name field holds Oats
    expect(await screen.findByLabelText('Name')).toHaveDisplayValue('Oats');
  });

  it('opens with the Macros to a tenth, and a fibre or alcohol not stated blank, never 0', async () => {
    // Given Oats, which states no fibre or alcohol
    const foods = await skyrAndOats();

    // When Edit food opens on Oats
    await openEditFood(foods, 2);

    // Then each Macro is as Add food fills them, and fibre and alcohol are blank
    expect(await screen.findByLabelText(/^Protein per 100\sg$/)).toHaveDisplayValue('13.2');
    expect(screen.getByLabelText(/^Carbohydrate per 100\sg$/)).toHaveDisplayValue('56.1');
    expect(screen.getByLabelText(/^Fat per 100\sg$/)).toHaveDisplayValue('6.5');
    expect(screen.getByLabelText(/^Fibre per 100\sg, optional$/)).toHaveDisplayValue('');
    expect(screen.getByLabelText('Alcohol % volume, optional')).toHaveDisplayValue('');
  });

  it('shows the barcode a Food carries, with no field to change it', async () => {
    // Given Skyr, which carries a barcode
    const foods = await skyrAndOats();

    // When Edit food opens on Skyr
    await openEditFood(foods, 1);

    // Then the barcode is shown, and no field holds it
    expect(await screen.findByText('Barcode 5711953068881')).toBeOnTheScreen();
    expect(screen.queryByLabelText(/barcode/i)).not.toBeOnTheScreen();
  });

  it('offers every Tag, with the Food’s own chosen', async () => {
    // Given Skyr tagged Breakfast, and Oats tagged Dinner
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Skyr', macros: { protein: 11, carbohydrate: 4, fat: 0.2 } }, [
      'Breakfast',
    ]);
    await foods.add({ name: 'Oats', macros: { protein: 13.2, carbohydrate: 56.1, fat: 6.5 } }, [
      'Dinner',
    ]);

    // When Edit food opens on Skyr
    await openEditFood(foods, 1);

    // Then Breakfast is on and Dinner is offered, off
    expect(await screen.findByRole('checkbox', { name: 'Breakfast' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Dinner' })).not.toBeChecked();
  });

  it('turns a Tag off by a press, and puts a New tag on as a chip that is on', async () => {
    // Given Edit food open on Skyr, tagged Breakfast
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Skyr', macros: { protein: 11, carbohydrate: 4, fat: 0.2 } }, [
      'Breakfast',
    ]);
    const user = userEvent.setup();
    await openEditFood(foods, 1);

    // When Breakfast is pressed, and Protein is typed as a New tag and added
    await user.press(await screen.findByRole('checkbox', { name: 'Breakfast' }));
    await user.type(screen.getByLabelText('New tag'), 'Protein');
    await user.press(screen.getByRole('button', { name: 'Add' }));

    // Then Breakfast is off and Protein is a chip that is on
    expect(screen.getByRole('checkbox', { name: 'Breakfast' })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Protein' })).toBeChecked();
  });

  it('saves the Tags chosen, a New tag made with the Food and the Tag turned off left on no Food', async () => {
    // Given Edit food open on Skyr, tagged Breakfast, with Breakfast turned off and Protein added
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Skyr', macros: { protein: 11, carbohydrate: 4, fat: 0.2 } }, [
      'Breakfast',
    ]);
    const user = userEvent.setup();
    await openEditFood(foods, 1);
    await user.press(await screen.findByRole('checkbox', { name: 'Breakfast' }));
    await user.type(screen.getByLabelText('New tag'), 'Protein');
    await user.press(screen.getByRole('button', { name: 'Add' }));

    // When Save changes is pressed
    await user.press(screen.getByRole('button', { name: 'Save changes' }));

    // Then Skyr carries Protein alone, and Breakfast is still a Tag, on no Food
    await waitFor(async () =>
      expect((await foods.list())[0]?.tags?.map(({ name }) => name)).toEqual(['Protein']),
    );
    expect(foods.countedTags().map(({ name, foods: count }) => [name, count])).toEqual([
      ['Breakfast', 0],
      ['Protein', 1],
    ]);
  });

  it('asks Discard changes? before a changed form is left, and keeps it as it was when kept', async () => {
    // Given Edit food open on Oats with its name changed
    const foods = await skyrAndOats();
    const ask = new ScriptedAsk();
    const user = userEvent.setup();
    await renderRouter(
      { _layout: () => <Stack />, index: () => null, 'edit-food': EditFood },
      {
        initialUrl: '/',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} ask={ask}>
            {children}
          </TestProviders>
        ),
      },
    );
    await act(async () => router.push('/edit-food?id=2'));
    const name = await screen.findByLabelText('Name');
    await user.clear(name);
    await user.type(name, 'Porridge oats');

    // When the form is left, and the user keeps it
    await act(async () => router.back());
    expect(ask.question).toEqual({ title: 'Discard changes?', loses: 'Discard' });
    await act(async () => ask.answer(false));

    // Then the form is there, with what was typed
    expect(screen.getByLabelText('Name')).toHaveDisplayValue('Porridge oats');
  });

  it('leaves an unchanged form without asking', async () => {
    // Given Edit food open over the first page, with nothing changed
    const foods = await skyrAndOats();
    const ask = new ScriptedAsk();
    await renderRouter(
      { _layout: () => <Stack />, index: () => null, 'edit-food': EditFood },
      {
        initialUrl: '/',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} ask={ask}>
            {children}
          </TestProviders>
        ),
      },
    );
    await act(async () => router.push('/edit-food?id=2'));
    expect(await screen.findByLabelText('Name')).toHaveDisplayValue('Oats');

    // When the form is left
    await act(async () => router.back());

    // Then nothing was asked, and the form is gone
    expect(ask.question).toBeUndefined();
    expect(screen.queryByLabelText('Name')).not.toBeOnTheScreen();
  });

  it('leaves a saved form without asking, and the Food is saved', async () => {
    // Given Edit food open over the first page with the name changed
    const foods = await skyrAndOats();
    const ask = new ScriptedAsk();
    const user = userEvent.setup();
    await renderRouter(
      { _layout: () => <Stack />, index: () => null, 'edit-food': EditFood },
      {
        initialUrl: '/',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} ask={ask}>
            {children}
          </TestProviders>
        ),
      },
    );
    await act(async () => router.push('/edit-food?id=2'));
    const name = await screen.findByLabelText('Name');
    await user.clear(name);
    await user.type(name, 'Porridge oats');

    // When Save changes is pressed
    await user.press(screen.getByRole('button', { name: 'Save changes' }));

    // Then the form is gone without a question, and the new name is kept
    await waitFor(() => expect(screen.queryByLabelText('Name')).not.toBeOnTheScreen());
    expect(ask.question).toBeUndefined();
    expect((await foods.list()).map(({ name: kept }) => kept)).toContain('Porridge oats');
  });

  it('says it could not load the foods, with Retry, and opens the form on Retry', async () => {
    // Given the foods cannot be read
    const foods = await skyrAndOats();
    foods.unreadable = true;
    const user = userEvent.setup();

    // When Edit food opens on Oats, and Retry is pressed once they can be read
    await openEditFood(foods, 2);
    expect(await screen.findByText('Couldn’t load your foods')).toBeOnTheScreen();
    foods.unreadable = false;
    await user.press(screen.getByRole('button', { name: 'Retry' }));

    // Then the form opens on Oats
    expect(await screen.findByLabelText('Name')).toHaveDisplayValue('Oats');
  });

  it('can be left by Cancel when the foods could not be loaded', async () => {
    // Given Edit food open over the first page, and the foods cannot be read
    const foods = await skyrAndOats();
    foods.unreadable = true;
    const user = userEvent.setup();
    await renderRouter(
      { _layout: () => <Stack />, index: () => null, 'edit-food': EditFood },
      {
        initialUrl: '/',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods}>{children}</TestProviders>
        ),
      },
    );
    await act(async () => router.push('/edit-food?id=2'));
    expect(await screen.findByText('Couldn’t load your foods')).toBeOnTheScreen();

    // When Cancel is pressed
    await user.press(screen.getByRole('button', { name: 'Cancel' }));

    // Then the page is gone
    await waitFor(() =>
      expect(screen.queryByText('Couldn’t load your foods')).not.toBeOnTheScreen(),
    );
  });

  it('offers the Tags the foods carry and no other chip', async () => {
    // Given Skyr tagged Breakfast, and Oats tagged Dinner
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Skyr', macros: { protein: 11, carbohydrate: 4, fat: 0.2 } }, [
      'Breakfast',
    ]);
    await foods.add({ name: 'Oats', macros: { protein: 13.2, carbohydrate: 56.1, fat: 6.5 } }, [
      'Dinner',
    ]);

    // When Edit food opens on Skyr
    await openEditFood(foods, 1);

    // Then there are two chips, Breakfast and Dinner
    await screen.findByRole('checkbox', { name: 'Breakfast' });
    expect(screen.getAllByRole('checkbox')).toHaveLength(2);
    expect(screen.getByRole('checkbox', { name: 'Dinner' })).toBeOnTheScreen();
  });

  it('opens the other Food’s figures, not the first Food’s, when a link puts another Food on the page', async () => {
    // Given Edit food open on Skyr
    const foods = await skyrAndOats();
    await openEditFood(foods, 1);
    expect(await screen.findByLabelText('Name')).toHaveDisplayValue('Skyr');

    // When the page is pointed at Oats
    await act(async () => router.setParams({ id: '2' }));

    // Then the form is Oats', with its name and its protein
    await waitFor(() => expect(screen.getByLabelText('Name')).toHaveDisplayValue('Oats'));
    expect(screen.getByLabelText(/^Protein per 100\sg$/)).toHaveDisplayValue('13.2');
  });

  it('shows no barcode line for a Food that carries none', async () => {
    // Given Oats, which carries no barcode
    const foods = await skyrAndOats();

    // When Edit food opens on Oats
    await openEditFood(foods, 2);

    // Then no barcode is shown
    expect(await screen.findByLabelText('Name')).toHaveDisplayValue('Oats');
    expect(screen.queryByText(/^Barcode/)).not.toBeOnTheScreen();
  });

  it('saves a new name and Macros to the same Food, and leaves its barcode', async () => {
    // Given Edit food open on Skyr
    const foods = await skyrAndOats();
    const user = userEvent.setup();
    await openEditFood(foods, 1);
    const name = await screen.findByLabelText('Name');

    // When the name is changed, fibre is given and Save changes is pressed
    await user.clear(name);
    await user.type(name, 'Skyr natural');
    await user.type(screen.getByLabelText(/^Fibre per 100\sg, optional$/), '1.5');
    await user.press(screen.getByRole('button', { name: 'Save changes' }));

    // Then it is the same Food, renamed, with its fibre and its barcode
    await waitFor(async () =>
      expect((await foods.list()).find(({ id }) => id === 1)).toEqual({
        id: 1,
        name: 'Skyr natural',
        macros: { protein: 11, carbohydrate: 4, fat: 0.2, fibre: 1.5, alcohol: undefined },
        barcode: '5711953068881',
        tags: [],
      }),
    );
  });

  it('shows a new name on an Entry of the Food, and keeps the figures it was logged with', async () => {
    // Given 80 g of Oats logged on an earlier day, and Edit food open on Oats
    const foods = await skyrAndOats();
    const kept = await foods.list();
    const entries = new InMemoryEntryStore(kept);
    const oats = kept.find(({ name }) => name === 'Oats');
    await entries.add(weighedEntry(oats as NonNullable<typeof oats>, 80, '2026-11-24'));
    const user = userEvent.setup();
    await renderRouter(
      { _layout: () => <Stack />, index: () => null, 'edit-food': EditFood },
      {
        initialUrl: '/edit-food?id=2',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} entries={entries}>
            {children}
          </TestProviders>
        ),
      },
    );
    const name = await screen.findByLabelText('Name');

    // When the name and the protein are changed and Save changes is pressed
    await user.clear(name);
    await user.type(name, 'Porridge oats');
    const protein = screen.getByLabelText(/^Protein per 100\sg$/);
    await user.clear(protein);
    await user.type(protein, '20');
    await user.press(screen.getByRole('button', { name: 'Save changes' }));

    // Then the earlier day's Entry reads the new name, with the protein it was logged with (10.56 g of 80 g, at 13.2 per 100 g)
    await waitFor(async () =>
      expect(
        (await entries.listOn('2026-11-24')).map(({ name: shown, protein: eaten }) => [
          shown,
          eaten,
        ]),
      ).toEqual([['Porridge oats', 10.56]]),
    );
  });

  it('keeps the figures it was not asked to change as they are stored, past the tenth the field shows', async () => {
    // Given a Food stored at 1.45 g protein, 3.04 g carbohydrate and 0.25 g fat, which its fields show as 1.4, 3 and 0.3
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Cake', macros: { protein: 1.45, carbohydrate: 3.04, fat: 0.25 } });
    const user = userEvent.setup();
    await openEditFood(foods, 1);
    const name = await screen.findByLabelText('Name');

    // When only the name is changed and Save changes is pressed
    await user.clear(name);
    await user.type(name, 'Sponge cake');
    await user.press(screen.getByRole('button', { name: 'Save changes' }));

    // Then the Macros are as they were stored
    await waitFor(async () =>
      expect((await foods.list())[0]).toMatchObject({
        name: 'Sponge cake',
        macros: { protein: 1.45, carbohydrate: 3.04, fat: 0.25 },
      }),
    );
  });

  it('says a save failed and keeps what was typed, saving nothing', async () => {
    // Given Edit food open on Skyr, in a database that cannot be written
    const foods = await skyrAndOats();
    foods.unwritable = true;
    const user = userEvent.setup();
    await openEditFood(foods, 1);
    const name = await screen.findByLabelText('Name');

    // When a new name is typed and Save changes is pressed
    await user.clear(name);
    await user.type(name, 'Skyr natural');
    await user.press(screen.getByRole('button', { name: 'Save changes' }));

    // Then it says so, the new name is still typed, and Skyr is as it was
    expect(
      await screen.findByText('Could not save food. What you typed is still here.'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Name')).toHaveDisplayValue('Skyr natural');
    foods.unwritable = false;
    expect((await foods.list()).find(({ id }) => id === 1)?.name).toBe('Skyr');
  });

  it('says logged food keeps its figures once a Macro differs, and not before', async () => {
    // Given Edit food open on Oats, nothing changed
    const foods = await skyrAndOats();
    const user = userEvent.setup();
    await openEditFood(foods, 2);
    const protein = await screen.findByLabelText(/^Protein per 100\sg$/);
    const note = 'Food you’ve already logged keeps the figures it was logged with.';
    expect(screen.queryByText(note)).not.toBeOnTheScreen();

    // When the protein is changed
    await user.clear(protein);
    await user.type(protein, '14');

    // Then the note is shown
    expect(await screen.findByText(note)).toBeOnTheScreen();
  });

  it('says nothing of logged food for a name changed alone', async () => {
    // Given Edit food open on Oats
    const foods = await skyrAndOats();
    const user = userEvent.setup();
    await openEditFood(foods, 2);
    const name = await screen.findByLabelText('Name');

    // When only the name is changed
    await user.clear(name);
    await user.type(name, 'Porridge oats');

    // Then no note about logged food is shown
    expect(screen.getByLabelText('Name')).toHaveDisplayValue('Porridge oats');
    expect(screen.queryByText(/already logged/)).not.toBeOnTheScreen();
  });

  it('says a blanked name’s fault as the field is left, as Add food does', async () => {
    // Given Edit food open on Oats
    const foods = await skyrAndOats();
    const user = userEvent.setup();
    await openEditFood(foods, 2);
    const name = await screen.findByLabelText('Name');

    // When the name is blanked and the field left
    await user.clear(name);
    fireEvent(name, 'blur');

    // Then the form says what it wants
    expect(await screen.findByText('Enter a name for this food')).toBeOnTheScreen();
  });
});

/** Opens Edit food on Oats over `recipes`. */
const openOnOats = (foods: InMemoryFoodStore, recipes: InMemoryRecipeStore) =>
  renderRouter(
    { _layout: () => <Stack />, index: () => null, 'edit-food': EditFood },
    {
      initialUrl: '/edit-food?id=2',
      wrapper: ({ children }: { children: ReactNode }) => (
        <TestProviders foods={foods} recipes={recipes}>
          {children}
        </TestProviders>
      ),
    },
  );

describe('Edit food, a Food in a Recipe', () => {
  it('says to a screen reader each Recipe’s kcal per 100 g before and after', async () => {
    // Given Oats (335.7 kcal per 100 g), and Chilli of 100 g of them weighed at 250 g (134 kcal per 100 g)
    const foods = await skyrAndOats();
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.weigh(await recipes.keep('Chilli', 2, 100), 250, []);
    const user = userEvent.setup();
    await openOnOats(foods, recipes);

    // When the oats' protein is corrected to 26.4 g (#395)
    const protein = await screen.findByLabelText('Protein per 100 g');
    await user.clear(protein);
    await user.type(protein, '26.4');

    // Then Chilli's row is heard with both figures
    expect(
      await screen.findByLabelText('Chilli, from 134 to 155 calories per 100 grams'),
    ).toBeOnTheScreen();
  });

  it('lists three Recipes whole, with no Show all', async () => {
    // Given Oats, and 3 Recipes of 100 g of oats, Pot 1 weighed at 100 g, Pot 2 at 200 g, Pot 3 at 300 g
    const foods = await skyrAndOats();
    const recipes = new InMemoryRecipeStore(foods);
    for (let n = 1; n <= 3; n++) {
      await recipes.weigh(await recipes.keep(`Pot ${n}`, 2, 100), n * 100, []);
    }
    const user = userEvent.setup();
    await openOnOats(foods, recipes);

    // When the oats' protein is corrected to 26.4 g (#395)
    const protein = await screen.findByLabelText('Protein per 100 g');
    await user.clear(protein);
    await user.type(protein, '26.4');

    // Then all three show, and there is no Show all
    expect(await screen.findByText('Also updates 3 recipes')).toBeOnTheScreen();
    expect(screen.getAllByText(/^Pot \d+$/)).toHaveLength(3);
    expect(screen.queryByRole('button', { name: /^Show all/ })).not.toBeOnTheScreen();
  });

  it('lists no Recipe when only the name changes', async () => {
    // Given Oats, and Chilli of 100 g of them weighed at 250 g
    const foods = await skyrAndOats();
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.weigh(await recipes.keep('Chilli', 2, 100), 250, []);
    const user = userEvent.setup();
    await openOnOats(foods, recipes);

    // When the name is changed to Rolled oats (#395)
    const name = await screen.findByLabelText('Name');
    await user.clear(name);
    await user.type(name, 'Rolled oats');

    // Then no Recipe is listed
    expect(screen.queryByText(/^Also updates/)).not.toBeOnTheScreen();
  });

  it('lists a Recipe Not weighed yet that holds the Food, with no figures', async () => {
    // Given Oats, and Porridge of 80 g of them, Not weighed yet
    const foods = await skyrAndOats();
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.keep('Porridge', 2, 80);
    const user = userEvent.setup();
    await openOnOats(foods, recipes);

    // When the oats' protein is corrected to 26.4 g (#395)
    const protein = await screen.findByLabelText('Protein per 100 g');
    await user.clear(protein);
    await user.type(protein, '26.4');

    // Then it counts Porridge, and shows no figure for it, nor says one to a screen reader
    expect(await screen.findByText('Also updates 1 recipe')).toBeOnTheScreen();
    expect(screen.getByText('Porridge')).toBeOnTheScreen();
    expect(screen.queryByText(/kcal/)).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Porridge')).toBeOnTheScreen();
  });

  it('says once a Macro moves that it also updates the one Recipe holding it, its kcal before and after', async () => {
    // Given Skyr and Oats (335.7 kcal per 100 g), and Chilli of 100 g of oats weighed at 250 g (134 kcal per 100 g)
    const foods = await skyrAndOats();
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.weigh(await recipes.keep('Chilli', 2, 100), 250, []);
    const user = userEvent.setup();
    await renderRouter(
      { _layout: () => <Stack />, index: () => null, 'edit-food': EditFood },
      {
        initialUrl: '/edit-food?id=2',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes}>
            {children}
          </TestProviders>
        ),
      },
    );

    // When the oats' protein is corrected to 26.4 g, so 388.5 kcal per 100 g (#395)
    const protein = await screen.findByLabelText('Protein per 100 g');
    await user.clear(protein);
    await user.type(protein, '26.4');

    // Then it says Also updates 1 recipe: Chilli, was 134 kcal per 100 g, now 155 kcal
    expect(await screen.findByText('Also updates 1 recipe')).toBeOnTheScreen();
    expect(screen.getByText('was 134 kcal per 100 g')).toBeOnTheScreen();
    expect(screen.getByText('155 kcal')).toBeOnTheScreen();
  });

  it('shows the three of 12 Recipes that move most, and the rest by Show all 12', async () => {
    // Given Oats, and 12 Recipes of 100 g of oats, Pot 1 weighed at 100 g, Pot 2 at 200 g, … Pot 12 at 1200 g
    const foods = await skyrAndOats();
    const recipes = new InMemoryRecipeStore(foods);
    for (let n = 1; n <= 12; n++) {
      await recipes.weigh(await recipes.keep(`Pot ${n}`, 2, 100), n * 100, []);
    }
    const user = userEvent.setup();
    await renderRouter(
      { _layout: () => <Stack />, index: () => null, 'edit-food': EditFood },
      {
        initialUrl: '/edit-food?id=2',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} recipes={recipes}>
            {children}
          </TestProviders>
        ),
      },
    );
    const protein = await screen.findByLabelText('Protein per 100 g');
    await user.clear(protein);
    await user.type(protein, '26.4');

    // When the list shows, and then Show all 12 is pressed (#395)
    await screen.findByText('Also updates 12 recipes');
    const before = ['Pot 1', 'Pot 2', 'Pot 3', 'Pot 4'].map((name) => !!screen.queryByText(name));
    await user.press(screen.getByRole('button', { name: 'Show all 12' }));

    // Then the three that move most showed, Pots 1, 2 and 3, not Pot 4, and then all 12 show, with Show less
    expect(before).toEqual([true, true, true, false]);
    expect(screen.getAllByText(/^Pot \d+$/)).toHaveLength(12);
    expect(screen.getByRole('button', { name: 'Show less' })).toBeOnTheScreen();
  });
});
