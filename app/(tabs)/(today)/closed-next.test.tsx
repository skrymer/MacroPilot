import { screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { TestProviders } from '@/components/TestProviders';
import { Text } from '@/components/Text';
import { ScriptedClock } from '@/lifecycle/ScriptedClock';
import { InMemoryChangedCardStore } from '@/storage/InMemoryChangedCardStore';
import { InMemoryReviewStore } from '@/storage/InMemoryReviewStore';

import TodayStack from './_layout';
import Today from './index';

/** Noon on 24 November 2026, on a phone in UTC. */
const atNoon = () => {
  const clock = new ScriptedClock();
  clock.advance(Date.UTC(2026, 10, 24, 12));
  return clock;
};

// A file of its own, apart from closed.test.tsx, whose test opens the app twice and leaves the
// router's work for a test after it.
describe('Today’s changed card, after one closed', () => {
  it('shows again for the next review that changes the targets', async () => {
    // Given the 17th's card closed, and reviews of the 17th, the 10th before it, and the 24th
    const reviews = new InMemoryReviewStore();
    for (const [day, budgetKcal] of [
      ['2026-11-10', 1950],
      ['2026-11-17', 2000],
      ['2026-11-24', 2050],
    ] as const) {
      await reviews.save({
        day,
        basis: 'seed',
        trendKg: 82,
        maintenanceKcal: budgetKcal,
        budgetKcal,
        proteinFloorG: 164,
      });
    }
    const changedCards = new InMemoryChangedCardStore();
    await changedCards.close('2026-11-17');

    // When Today opens on the 24th
    await renderRouter(
      {
        '(tabs)/(today)/_layout': TodayStack,
        '(tabs)/(today)/index': Today,
        log: () => null,
        '(tabs)/(profile)/profile': () => <Text>Profile, as the tab shows it</Text>,
      },
      {
        initialUrl: '/',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders clock={atNoon()} reviews={reviews} changedCards={changedCards}>
            {children}
          </TestProviders>
        ),
      },
    );

    // Then the 24th's card stands
    expect(await screen.findByText('Calorie Budget: 2000 → 2050 kcal')).toBeOnTheScreen();
  });
});
