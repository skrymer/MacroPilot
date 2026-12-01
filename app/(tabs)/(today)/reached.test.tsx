import { screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { TestProviders } from '@/components/TestProviders';
import { Text } from '@/components/Text';
import { ScriptedClock } from '@/lifecycle/ScriptedClock';
import { InMemoryEntryStore } from '@/storage/InMemoryEntryStore';
import { InMemoryGoalStore } from '@/storage/InMemoryGoalStore';
import { InMemoryReviewStore } from '@/storage/InMemoryReviewStore';
import { InMemoryWeighInStore } from '@/storage/InMemoryWeighInStore';

import Today from './index';

/** Noon on 12 December 2026, on a phone in UTC. */
const atNoon = () => {
  const clock = new ScriptedClock();
  clock.advance(Date.UTC(2026, 11, 12, 12));
  return clock;
};

/** Today's review, a weigh-in of 81.8 kg today, and a Goal for 82 kg reached today. */
const aDay = async () => {
  const reviews = new InMemoryReviewStore();
  await reviews.save({
    day: '2026-12-12',
    trendKg: 81.8,
    maintenanceKcal: 2500,
    budgetKcal: 1950,
    proteinFloorG: 164,
    basis: 'seed',
  });
  const goals = new InMemoryGoalStore();
  await goals.save({
    setOn: '2026-11-01',
    startKg: 86,
    targetKg: 82,
    rateKgPerWeek: 0.5,
    reachedOn: '2026-12-12',
  });
  const weighIns = new InMemoryWeighInStore();
  await weighIns.save({ day: '2026-12-12', kg: 81.8 });
  return { reviews, goals, weighIns, entries: new InMemoryEntryStore() };
};

/** Opens the app on Today, over the stores given. */
const openToday = (stores: Awaited<ReturnType<typeof aDay>>) =>
  renderRouter(
    {
      '(tabs)/(today)/index': Today,
      log: () => null,
      goal: () => <Text>The goal form</Text>,
    },
    {
      initialUrl: '/',
      wrapper: ({ children }: { children: ReactNode }) => (
        <TestProviders {...stores} clock={atNoon()}>
          {children}
        </TestProviders>
      ),
    },
  );

describe('Today, once the Goal is reached', () => {
  it('says so in a card, in the reference’s words, with its two ways on', async () => {
    // Given a Goal for 82 kg reached today
    const stores = await aDay();

    // When the user opens Today
    await openToday(stores);

    // Then a card says the Goal is reached and asks how to go on
    expect(await screen.findByText('You reached your goal!')).toBeOnTheScreen();
    expect(
      screen.getByText(
        `Your trend weight has reached your target of 82.0${String.fromCharCode(0xa0)}kg. Choose how to continue.`,
      ),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Switch to maintenance' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Set a lower goal' })).toBeOnTheScreen();
  });
});
