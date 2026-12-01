import { screen } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { TestProviders } from '@/components/TestProviders';
import { ScriptedClock } from '@/lifecycle/ScriptedClock';

import TodayStack from './(tabs)/(today)/_layout';
import Today from './(tabs)/(today)/index';
import Seed from './seed';

// A file of its own: beside seed.test.tsx's tests, an act() they leave open swallowed Today's updates.
describe('Seed, a budget held for a weigh-in', () => {
  it('completes Setup three weeks ago and logs the last fortnight, so Today waits for a weigh-in', async () => {
    // Given a phone with nothing kept, on 24 November 2026
    const clock = new ScriptedClock();
    clock.advance(Date.UTC(2026, 10, 24, 12));

    // When a link asks for a budget held for want of a weigh-in, Setup at 82 kg
    await renderRouter(
      {
        _layout: () => <Stack />,
        '(tabs)/(today)/_layout': TodayStack,
        '(tabs)/(today)/index': Today,
        log: () => null,
        seed: Seed,
      },
      {
        initialUrl: '/seed?heldForWeighIn=82',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders clock={clock}>{children}</TestProviders>
        ),
      },
    );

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
