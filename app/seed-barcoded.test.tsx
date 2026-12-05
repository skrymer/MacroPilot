import { screen, waitFor } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { TestProviders } from '@/components/TestProviders';
import { InMemoryFoodStore } from '@/storage/InMemoryFoodStore';

import TodayStack from './(tabs)/(today)/_layout';
import Today from './(tabs)/(today)/index';
import Seed from './seed';

// Its own file: in seed.test.tsx it and the Setup case each failed when run after the other (#355).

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

describe('Seed, a barcoded food', () => {
  it('keeps Skyr with the barcode a link names, then shows Today', async () => {
    // Given a phone with no foods
    const foods = new InMemoryFoodStore();

    // When a link asks for Skyr with its pot's barcode
    await openApp('/seed?barcoded=5711953068881', foods);

    // Then Skyr is kept with that barcode, 11 g protein, 4 g carbohydrate and no fat, and Today shows
    expect(await screen.findByRole('header', { name: 'Today' })).toBeOnTheScreen();
    await waitFor(async () =>
      expect(await foods.list()).toEqual([
        {
          id: 1,
          name: 'Skyr',
          macros: { protein: 11, carbohydrate: 4, fat: 0 },
          barcode: '5711953068881',
          tags: [],
        },
      ]),
    );
  });
});
