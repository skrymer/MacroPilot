import { screen, userEvent } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { TestProviders } from '@/components/TestProviders';
import { InMemoryFoodStore } from '@/storage/InMemoryFoodStore';

import Foods from './(tabs)/(foods)/foods';
import AddFood from './add-food';
import CommonFoods from './common-foods';

/** Opens the app at `initialUrl`, over `foods`. */
const openApp = (initialUrl: string, foods: InMemoryFoodStore) =>
  renderRouter(
    {
      _layout: () => <Stack />,
      '(tabs)/(foods)/foods': Foods,
      'add-food': AddFood,
      'common-foods': CommonFoods,
    },
    {
      initialUrl,
      wrapper: ({ children }: { children: ReactNode }) => (
        <TestProviders foods={foods}>{children}</TestProviders>
      ),
    },
  );

describe('Add food, filled from a common food', () => {
  it('offers Fill from a common food', async () => {
    // Given nothing

    // When Add food opens
    await openApp('/add-food', new InMemoryFoodStore());

    // Then it offers Fill from a common food
    expect(await screen.findByText('Fill from a common food')).toBeOnTheScreen();
  });

  it('opens the catalog on a page of its own, listing all common foods', async () => {
    // Given Add food open
    await openApp('/add-food', new InMemoryFoodStore());
    const user = userEvent.setup();

    // When Fill from a common food is pressed
    await user.press(await screen.findByRole('button', { name: 'Fill from a common food' }));

    // Then the catalog page lists all common foods, Carrot among them, and the form is gone
    expect(await screen.findByText('All common foods')).toBeOnTheScreen();
    expect(screen.getByText('Carrot')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Save food' })).not.toBeOnTheScreen();
  });
});
