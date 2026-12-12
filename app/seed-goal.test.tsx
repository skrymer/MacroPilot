import { waitFor } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { TestProviders } from '@/components/TestProviders';
import { ScriptedClock } from '@/lifecycle/ScriptedClock';
import { InMemoryGoalStore } from '@/storage/InMemoryGoalStore';

import TodayStack from './(tabs)/(today)/_layout';
import Today from './(tabs)/(today)/index';
import Seed from './seed';

// A file of its own: the seed completes Setup, so Today's catch-up keeps writing after the test.
describe('Seed’s Goal', () => {
  it('sets a Goal on Setup’s day, from its weigh-in down to the kg asked at 0.5 kg a week', async () => {
    // Given a phone with nothing kept, on 24 November 2026
    const clock = new ScriptedClock();
    clock.advance(Date.UTC(2026, 10, 24, 12));
    const goals = new InMemoryGoalStore();

    // When a link asks for Setup a week ago at 82 kg, and a Goal of 78 kg
    await renderRouter(
      {
        _layout: () => <Stack />,
        '(tabs)/(today)/_layout': TodayStack,
        '(tabs)/(today)/index': Today,
        log: () => null,
        seed: Seed,
      },
      {
        initialUrl: '/seed?setupWeekAgo=82&goal=78',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders clock={clock} goals={goals}>
            {children}
          </TestProviders>
        ),
      },
    );

    // Then a Goal set on the 17th runs from 82 kg to 78 kg at 0.5 kg a week
    await waitFor(async () =>
      expect(await goals.read()).toEqual({
        setOn: '2026-11-17',
        startKg: 82,
        targetKg: 78,
        rateKgPerWeek: 0.5,
      }),
    );
  });
});
