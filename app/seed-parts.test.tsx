import { screen } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { TestProviders } from '@/components/TestProviders';
import { ScriptedClock } from '@/lifecycle/ScriptedClock';
import { InMemoryFoodStore } from '@/storage/InMemoryFoodStore';

import TodayStack from './(tabs)/(today)/_layout';
import Today from './(tabs)/(today)/index';
import Seed from './seed';

/** Opens the app at `initialUrl`, at noon on 24 November 2026, over `foods`. */
const openApp = (initialUrl: string, foods = new InMemoryFoodStore()) => {
  const clock = new ScriptedClock();
  clock.advance(Date.UTC(2026, 10, 24, 12));
  return renderRouter(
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
        <TestProviders foods={foods} clock={clock}>
          {children}
        </TestProviders>
      ),
    },
  );
};

// A file of its own, apart from seed.test.tsx: a seeded Setup leaves the catch-up's reads running
// for the tests after it in a file, so the ones that seed a Setup stand last here (#259).
describe('Seed, its parts', () => {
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

  it('weighs in only a week ago when a link asks for no weight today', async () => {
    // Given a phone with nothing kept, on 24 November 2026

    // When a link asks for Setup a week ago alone
    await openApp('/seed?setupWeekAgo=82');

    // Then today has no weigh-in
    expect(await screen.findByText('No weight logged today')).toBeOnTheScreen();
  });

  it('completes Setup three weeks ago and logs the last fortnight, so Today waits for a weigh-in', async () => {
    // Given a phone with nothing kept, on 24 November 2026

    // When a link asks for a budget held for want of a weigh-in, Setup at 82 kg
    await openApp('/seed?heldForWeighIn=82');

    // Then Today's catch-up holds the budget, and asks for a weigh-in
    // A fortnight of entries is kept one by one before Today has a budget.
    expect(await screen.findByText('kcal left', {}, { timeout: 4000 })).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Your calorie budget is being held steady. Weigh in once and MacroPilot can adapt it again.',
      ),
    ).toBeOnTheScreen();
  });
});
