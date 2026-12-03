import { screen, userEvent } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { TestProviders } from '@/components/TestProviders';
import { InMemoryFoodStore } from '@/storage/InMemoryFoodStore';

import FoodsStack from './_layout';
import Foods from './foods';
import ManageTags from './manage-tags';

const MACROS = { protein: 11, carbohydrate: 4, fat: 0.2 };

/** Opens Manage tags in Foods' stack, over `foods`. */
const openManageTags = (foods: InMemoryFoodStore) =>
  renderRouter(
    { '(tabs)/(foods)/_layout': FoodsStack, '(tabs)/(foods)/manage-tags': ManageTags },
    {
      initialUrl: '/manage-tags',
      wrapper: ({ children }: { children: ReactNode }) => (
        <TestProviders foods={foods}>{children}</TestProviders>
      ),
    },
  );

describe('Manage tags', () => {
  it('opens from Foods’ bar, under its own title', async () => {
    // Given Foods open, with a food carrying Breakfast
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'skyr', macros: MACROS }, ['Breakfast']);
    const user = userEvent.setup();
    await renderRouter(
      {
        '(tabs)/(foods)/_layout': FoodsStack,
        '(tabs)/(foods)/foods': Foods,
        '(tabs)/(foods)/manage-tags': ManageTags,
      },
      {
        initialUrl: '/foods',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods}>{children}</TestProviders>
        ),
      },
    );

    // When Manage tags is pressed in the bar
    await user.press(await screen.findByRole('button', { name: 'Manage tags' }));

    // Then the page is Manage tags, listing Breakfast
    expect(await screen.findByRole('header', { name: 'Manage tags' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Breakfast, 1 food' })).toBeOnTheScreen();
  });

  it('lists each Tag with how many foods carry it, alphabetically', async () => {
    // Given Breakfast on Skyr and oats, and Snack on oats
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'skyr', macros: MACROS }, ['Breakfast']);
    await foods.add({ name: 'oats', macros: MACROS }, ['Snack', 'Breakfast']);

    // When Manage tags opens
    await openManageTags(foods);

    // Then Breakfast on 2 foods, then Snack on 1
    const rows = await screen.findAllByRole('button', { name: /^(Breakfast|Snack), / });
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveAccessibleName('Breakfast, 2 foods');
    expect(rows[1]).toHaveAccessibleName('Snack, 1 food');
  });
});
