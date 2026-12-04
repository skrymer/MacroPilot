import { screen, userEvent } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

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

/** Opens Rename tag on the Tag `id`, over `foods`. */
const openRenameTag = (foods: InMemoryFoodStore, id: number) =>
  renderRouter(
    { index: () => null, 'rename-tag': RenameTag },
    {
      initialUrl: `/rename-tag?id=${id}`,
      wrapper: ({ children }: { children: ReactNode }) => (
        <TestProviders foods={foods}>{children}</TestProviders>
      ),
    },
  );

describe('Rename tag', () => {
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
});
