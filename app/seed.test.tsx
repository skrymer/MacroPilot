import { screen, waitFor } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { TestProviders } from '@/components/TestProviders';
import { InMemoryFoodStore } from '@/storage/InMemoryFoodStore';

import TodayStack from './(tabs)/(today)/_layout';
import Today from './(tabs)/(today)/index';
import Seed from './seed';

/** Opens the app at `initialUrl`, over `foods`. */
const openApp = (initialUrl: string, foods: InMemoryFoodStore) =>
  renderRouter(
    {
      _layout: () => <Stack />,
      '(tabs)/(today)/_layout': TodayStack,
      '(tabs)/(today)/index': Today,
      log: () => null,
      seed: Seed,
    },
    {
      initialUrl,
      wrapper: ({ children }: { children: ReactNode }) => (
        <TestProviders foods={foods}>{children}</TestProviders>
      ),
    },
  );

describe('Seed', () => {
  it('keeps the number of sample foods a link asks for, in order, then shows Today', async () => {
    // Given a phone with no foods
    const foods = new InMemoryFoodStore();

    // When a link asks for three
    await openApp('/seed?foods=3', foods);

    // Then three sample foods are kept, and Today is showing
    expect(await screen.findByRole('header', { name: 'Today' })).toBeOnTheScreen();
    await waitFor(async () =>
      expect((await foods.list()).map(({ name }) => name)).toEqual([
        'Sample 01',
        'Sample 02',
        'Sample 03',
      ]),
    );
  });
});
