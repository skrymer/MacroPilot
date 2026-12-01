import { screen, userEvent } from '@testing-library/react-native';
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

/** Today's review at maintenance, a weigh-in of 82.4 kg today, and a Goal ended by a switch. */
const aDay = async () => {
  const reviews = new InMemoryReviewStore();
  await reviews.save({
    day: '2026-12-12',
    trendKg: 82.4,
    maintenanceKcal: 2500,
    budgetKcal: 2500,
    proteinFloorG: 164.8,
    basis: 'seed',
  });
  const goals = new InMemoryGoalStore();
  await goals.save({
    setOn: '2026-11-01',
    startKg: 86,
    targetKg: 82.5,
    rateKgPerWeek: 0.5,
    reachedOn: '2026-12-10',
  });
  await goals.end();
  const weighIns = new InMemoryWeighInStore();
  await weighIns.save({ day: '2026-12-12', kg: 82.4 });
  return { reviews, goals, weighIns, entries: new InMemoryEntryStore() };
};

/** Opens the app on Today, over the stores given. */
const openToday = (stores: Awaited<ReturnType<typeof aDay>>) =>
  renderRouter(
    {
      '(tabs)/(today)/index': Today,
      log: () => null,
      '(tabs)/(progress)/progress': () => <Text>Progress, as the tab shows it</Text>,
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

describe('Today in Maintenance Mode', () => {
  it('ends the day card with the maintaining row: the trend, and its drift gathering data', async () => {
    // Given a Goal ended by a switch to maintenance, and today's first weigh-in, 82.4 kg
    const stores = await aDay();

    // When the user opens Today
    await openToday(stores);

    // Then the row says the trend, and that the drift waits for readings, heard so
    expect(
      await screen.findByRole('button', {
        name: 'Maintaining, 82.4 kilograms, gathering data. Gathering data — a couple more readings to read your trend.',
      }),
    ).toBeOnTheScreen();
    expect(screen.getByText(`Maintaining · 82.4${String.fromCharCode(0xa0)}kg`)).toBeOnTheScreen();
    expect(
      screen.getByText('Gathering data — a couple more readings to read your trend.'),
    ).toBeOnTheScreen();
  });

  it('has no maintaining row while a Goal runs, past ones or not', async () => {
    // Given the ended Goal, and a new one set since and running
    const stores = await aDay();
    await stores.goals.save({
      setOn: '2026-12-12',
      startKg: 82.4,
      targetKg: 80,
      rateKgPerWeek: 0.5,
    });

    // When the user opens Today
    await openToday(stores);

    // Then the day card ends with the goal row, and no maintaining row
    expect(await screen.findByRole('button', { name: /^Goal, / })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Maintaining, / })).not.toBeOnTheScreen();
  });

  it('opens Progress from the maintaining row, as the goal row does', async () => {
    // Given Maintenance Mode, and Today open
    await openToday(await aDay());
    const user = userEvent.setup();

    // When the user presses the maintaining row
    await user.press(await screen.findByRole('button', { name: /^Maintaining, / }));

    // Then Progress opens
    expect(await screen.findByText('Progress, as the tab shows it')).toBeOnTheScreen();
  });
});
