import { act, screen, userEvent, waitFor } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { ScriptedAsk } from '@/components/ScriptedAsk';
import { TestProviders } from '@/components/TestProviders';
import { InMemoryFoodStore } from '@/storage/InMemoryFoodStore';

import RenameTag from './rename-tag';

const MACROS = { protein: 11, carbohydrate: 4, fat: 0.2 };

/** Breakfast on Skyr and oats; Dinner on oats, pasta and soup. */
const breakfastAndDinner = async () => {
  const foods = new InMemoryFoodStore();
  await foods.add({ name: 'skyr', macros: MACROS }, ['Breakfast']);
  await foods.add({ name: 'oats', macros: MACROS }, ['Breakfast', 'Dinner']);
  await foods.add({ name: 'pasta', macros: MACROS }, ['Dinner']);
  await foods.add({ name: 'soup', macros: MACROS }, ['Dinner']);
  return foods;
};

/** Opens Rename tag on the Tag `id`, over `foods`, a page of the root Stack as in the app. */
const openRenameTag = (foods: InMemoryFoodStore, id: number) =>
  renderRouter(
    { _layout: () => <Stack />, index: () => null, 'rename-tag': RenameTag },
    {
      initialUrl: `/rename-tag?id=${id}`,
      wrapper: ({ children }: { children: ReactNode }) => (
        <TestProviders foods={foods}>{children}</TestProviders>
      ),
    },
  );

describe('Rename tag', () => {
  it('opens on the Tag it was opened for, its name typed in', async () => {
    // Given Breakfast and Dinner
    const foods = await breakfastAndDinner();

    // When Rename tag opens on Dinner
    await openRenameTag(foods, foods.tagNamed('Dinner').id);

    // Then its field holds Dinner
    expect(await screen.findByLabelText('Name')).toHaveDisplayValue('Dinner');
  });

  it('opens the other Tag’s name, not the first’s, when a link puts another Tag on the page', async () => {
    // Given Rename tag open on Breakfast
    const foods = await breakfastAndDinner();
    await openRenameTag(foods, foods.tagNamed('Breakfast').id);
    expect(await screen.findByLabelText('Name')).toHaveDisplayValue('Breakfast');

    // When the page is pointed at Dinner
    await act(async () => router.setParams({ id: String(foods.tagNamed('Dinner').id) }));

    // Then the form is Dinner's
    await waitFor(() => expect(screen.getByLabelText('Name')).toHaveDisplayValue('Dinner'));
  });

  it('asks Discard changes? before a changed name is left, and keeps it when kept', async () => {
    // Given Rename tag open over the first page on Dinner, its name changed
    const foods = await breakfastAndDinner();
    const ask = new ScriptedAsk();
    const user = userEvent.setup();
    await renderRouter(
      { _layout: () => <Stack />, index: () => null, 'rename-tag': RenameTag },
      {
        initialUrl: '/',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} ask={ask}>
            {children}
          </TestProviders>
        ),
      },
    );
    await act(async () => router.push(`/rename-tag?id=${foods.tagNamed('Dinner').id}`));
    await user.type(await screen.findByLabelText('Name'), ' time');

    // When the user cancels, and then keeps the form
    await user.press(screen.getByRole('button', { name: 'Cancel' }));
    expect(ask.question).toEqual({ title: 'Discard changes?', loses: 'Discard' });
    await act(async () => ask.answer(false));

    // Then the form is there, with what was typed
    expect(screen.getByLabelText('Name')).toHaveDisplayValue('Dinner time');
  });

  it('says it could not load the Tags, with Retry, and opens the form on Retry', async () => {
    // Given Breakfast and Dinner in a database that cannot be read
    const foods = await breakfastAndDinner();
    foods.unreadable = true;
    const user = userEvent.setup();

    // When Rename tag opens on Breakfast, and Retry is pressed once it can be read
    await openRenameTag(foods, 1);
    expect(await screen.findByText('Couldn’t load your tags')).toBeOnTheScreen();
    foods.unreadable = false;
    await user.press(screen.getByRole('button', { name: 'Retry' }));

    // Then the form opens on Breakfast
    expect(await screen.findByLabelText('Name')).toHaveDisplayValue('Breakfast');
  });

  it('offers Merge, with what it will do, for another Tag’s name in any case', async () => {
    // Given Rename tag open on Breakfast
    const foods = await breakfastAndDinner();
    const user = userEvent.setup();
    await openRenameTag(foods, 1);
    const name = await screen.findByLabelText('Name');

    // When "dinner" is typed
    await user.clear(name);
    await user.type(name, 'dinner');

    // Then the button reads Merge, under the reference's words, and Save is gone
    expect(
      screen.getByText(
        '“Dinner” already exists — its 3 foods and this tag’s 2 foods become one tag.',
      ),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Merge' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeOnTheScreen();
  });

  it('says a rename that failed, the form still filled, and renames nothing', async () => {
    // Given Rename tag open on Breakfast, "Brunch" typed, in a database that cannot be written
    const foods = await breakfastAndDinner();
    const user = userEvent.setup();
    await openRenameTag(foods, 1);
    const name = await screen.findByLabelText('Name');
    await user.clear(name);
    await user.type(name, 'Brunch');
    foods.unwritable = true;

    // When Save is pressed
    await user.press(screen.getByRole('button', { name: 'Save' }));

    // Then it says so, Brunch still typed, and Breakfast still on Skyr
    expect(await screen.findByText('Could not rename tag')).toBeOnTheScreen();
    expect(screen.getByLabelText('Name')).toHaveDisplayValue('Brunch');
    foods.unwritable = false;
    expect((await foods.list()).find((food) => food.name === 'skyr')?.tags).toEqual([
      { id: 1, name: 'Breakfast' },
    ]);
  });

  it('merges into the other Tag, its spelling kept, each food carrying it once', async () => {
    // Given Rename tag open on Breakfast, "dinner" typed
    const foods = await breakfastAndDinner();
    const user = userEvent.setup();
    await openRenameTag(foods, 1);
    const name = await screen.findByLabelText('Name');
    await user.clear(name);
    await user.type(name, 'dinner');

    // When Merge is pressed
    await user.press(screen.getByRole('button', { name: 'Merge' }));

    // Then every food carries Dinner alone, once
    const carried = async () =>
      (await foods.list()).map(({ name: food, tags }) => [food, tags?.map((t) => t.name)]);
    await waitFor(async () =>
      expect(await carried()).toEqual([
        ['oats', ['Dinner']],
        ['pasta', ['Dinner']],
        ['skyr', ['Dinner']],
        ['soup', ['Dinner']],
      ]),
    );
  });
});
