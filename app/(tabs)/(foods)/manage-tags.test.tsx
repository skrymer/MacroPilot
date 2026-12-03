import { screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { TestProviders } from '@/components/TestProviders';
import { InMemoryFoodStore } from '@/storage/InMemoryFoodStore';

import FoodsStack from './_layout';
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
