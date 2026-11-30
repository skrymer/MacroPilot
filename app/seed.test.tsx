import { screen, waitFor } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { TestProviders } from '@/components/TestProviders';
import { ScriptedClock } from '@/lifecycle/ScriptedClock';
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

  it('completes Setup a week ago and weighs in today, so Today catches up and tells the change', async () => {
    // Given a phone with nothing kept, on 24 November 2026
    const clock = new ScriptedClock();
    clock.advance(Date.UTC(2026, 10, 24, 12));

    // When a link asks for Setup a week ago at 82 kg, and 90 kg today
    await renderRouter(
      {
        _layout: () => <Stack />,
        '(tabs)/(today)/_layout': TodayStack,
        '(tabs)/(today)/index': Today,
        log: () => null,
        seed: Seed,
      },
      {
        initialUrl: '/seed?setupWeekAgo=82&weighToday=90',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders clock={clock}>{children}</TestProviders>
        ),
      },
    );

    // Then Today tells the review that the catch-up ran
    expect(await screen.findByText('Your weekly review changed your targets')).toBeOnTheScreen();
  });

  it('weighs in only a week ago when a link asks for no weight today', async () => {
    // Given a phone with nothing kept, on 24 November 2026
    const clock = new ScriptedClock();
    clock.advance(Date.UTC(2026, 10, 24, 12));

    // When a link asks for Setup a week ago alone
    await renderRouter(
      {
        _layout: () => <Stack />,
        '(tabs)/(today)/_layout': TodayStack,
        '(tabs)/(today)/index': Today,
        log: () => null,
        seed: Seed,
      },
      {
        initialUrl: '/seed?setupWeekAgo=82',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders clock={clock}>{children}</TestProviders>
        ),
      },
    );

    // Then today has no weigh-in
    expect(await screen.findByText('No weight logged today')).toBeOnTheScreen();
  });

  it('keeps no details or weight when a link asks only for foods', async () => {
    // Given a phone with nothing kept
    const foods = new InMemoryFoodStore();

    // When a link asks for one food
    await openApp('/seed?foods=1', foods);

    // Then Today still asks for the details and a weight
    expect(
      await screen.findByText('Add your details and log your weight to see your calorie budget'),
    ).toBeOnTheScreen();
  });
});
