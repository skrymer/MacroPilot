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

/** Noon on 28 November 2026, on a phone in UTC. */
const atNoon = () => {
  const clock = new ScriptedClock();
  clock.advance(Date.UTC(2026, 10, 28, 12));
  return clock;
};

/**
 * Today's review, a Goal set on 1 November from 90 kg for 80 kg at 0.5 kg a week, and the weigh-ins
 * given.
 */
const aDay = async (weighed: readonly { day: string; kg: number }[]) => {
  const reviews = new InMemoryReviewStore();
  await reviews.save({
    day: '2026-11-28',
    trendKg: 84.5,
    maintenanceKcal: 2500,
    budgetKcal: 1950,
    proteinFloorG: 169,
    basis: 'seed',
  });
  const goals = new InMemoryGoalStore();
  await goals.save({ setOn: '2026-11-01', startKg: 90, targetKg: 80, rateKgPerWeek: 0.5 });
  const weighIns = new InMemoryWeighInStore();
  for (const weighIn of weighed) await weighIns.save(weighIn);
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

describe('Today’s goal row', () => {
  it('says the kg to go and the percent, heard as words, before there is a pace', async () => {
    // Given a trend of 84.5 kg from today's first weigh-in: 4.5 kg to go, 55% of the way
    const stores = await aDay([{ day: '2026-11-28', kg: 84.5 }]);

    // When the user opens Today
    await openToday(stores);

    // Then the day card's goal row says so, and a screen reader hears it in words
    expect(
      await screen.findByRole('button', { name: 'Goal, 4.5 kilograms to go, 55 percent' }),
    ).toBeOnTheScreen();
  });

  it('shows the kg to go and the percent as words on the row', async () => {
    // Given a trend of 84.5 kg from today's first weigh-in: 4.5 kg to go, 55% of the way
    const stores = await aDay([{ day: '2026-11-28', kg: 84.5 }]);

    // When the user opens Today
    await openToday(stores);

    // Then the row's two lines read so, the figure joined to its unit
    const nbsp = String.fromCharCode(0xa0);
    expect(
      await screen.findByText(`Goal · 4.5${nbsp}kg to go`, { normalizer: (text) => text }),
    ).toBeOnTheScreen();
    expect(screen.getByText('55%')).toBeOnTheScreen();
  });

  it('says the pace once the first weigh-in is a fortnight old', async () => {
    // Given a weigh-in every day from 31 October, 0.5 kg a week lighter: a trend of 88.61 kg today,
    // 8.6 kg to go, 14% of the way, at an Observed Rate of 0.5 kg a week, On pace
    const days = Array.from({ length: 29 }, (_, i) => ({
      day: new Date(Date.UTC(2026, 9, 31 + i)).toISOString().slice(0, 10),
      kg: 90 - (0.5 / 7) * i,
    }));
    const stores = await aDay(days);

    // When the user opens Today
    await openToday(stores);

    // Then the row says the pace after the percent, and is heard so
    expect(await screen.findByText('14% · On pace')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Goal, 8.6 kilograms to go, 14 percent, on pace' }),
    ).toBeOnTheScreen();
  });

  it('opens Progress when pressed', async () => {
    // Given a running Goal and today's first weigh-in, and Today open
    await openToday(await aDay([{ day: '2026-11-28', kg: 84.5 }]));
    const user = userEvent.setup();

    // When the user presses the goal row
    await user.press(await screen.findByRole('button', { name: /^Goal, / }));

    // Then Progress opens
    expect(await screen.findByText('Progress, as the tab shows it')).toBeOnTheScreen();
  });

  it('is not there without a Goal', async () => {
    // Given today's review and weigh-in, and no Goal
    const stores = {
      ...(await aDay([{ day: '2026-11-28', kg: 84.5 }])),
      goals: new InMemoryGoalStore(),
    };

    // When the user opens Today
    await openToday(stores);

    // Then the day card ends at the weight
    expect(await screen.findByLabelText('Weight today, 84.5 kilograms')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Goal, / })).not.toBeOnTheScreen();
  });
});
