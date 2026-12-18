import { screen } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { TestProviders } from '@/components/TestProviders';
import { InMemoryFoodStore } from '@/storage/InMemoryFoodStore';

import Foods from './(tabs)/(foods)/foods';
import AddFood from './add-food';

/** Opens the app at `initialUrl`, over `foods`. */
const openApp = (initialUrl: string, foods: InMemoryFoodStore) =>
  renderRouter(
    { _layout: () => <Stack />, '(tabs)/(foods)/foods': Foods, 'add-food': AddFood },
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
});
