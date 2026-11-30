import { screen, userEvent, waitFor } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { TestProviders } from '@/components/TestProviders';
import { Text } from '@/components/Text';
import { ScriptedClock } from '@/lifecycle/ScriptedClock';
import { InMemoryEntryStore } from '@/storage/InMemoryEntryStore';
import { InMemoryGoalStore } from '@/storage/InMemoryGoalStore';
import { InMemoryReviewStore } from '@/storage/InMemoryReviewStore';

import Today from './index';

/** The space DESIGN.md joins a figure to its unit with. */
const NBSP = String.fromCharCode(0xa0);

/** Noon on 28 November 2026, on a phone in UTC. */
const atNoon = () => {
  const clock = new ScriptedClock();
  clock.advance(Date.UTC(2026, 10, 28, 12));
  return clock;
};

/**
 * Today's review of a maintenance of 1535 kcal, and a Goal of `rate` kg a week: at 1.4 (1540 kcal a
 * day) the deficit is reduced and the budget is the 1000 kcal floor; at 0.4 (440) it is taken whole.
 */
const aDay = async (rate: number) => {
  const reviews = new InMemoryReviewStore();
  await reviews.save({
    day: '2026-11-28',
    trendKg: 47,
    maintenanceKcal: 1535,
    budgetKcal: Math.max(1535 - rate * 1100, 1000),
    proteinFloorG: 94,
    basis: 'seed',
  });
  const goals = new InMemoryGoalStore();
  await goals.save({ setOn: '2026-11-20', startKg: 50, targetKg: 45, rateKgPerWeek: rate });
  return { reviews, goals, entries: new InMemoryEntryStore() };
};

/** Opens the app on Today, over the stores given. */
const openToday = (stores: Awaited<ReturnType<typeof aDay>>) =>
  renderRouter(
    {
      '(tabs)/(today)/index': Today,
      log: () => null,
      '(tabs)/(profile)/profile': () => <Text>Profile, as the tab shows it</Text>,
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

describe('Today, while the Goal’s deficit is reduced', () => {
  it('says the deficit is reduced, above the ring', async () => {
    // Given a Goal of 1.4 kg a week, a deficit today's maintenance of 1535 kcal cannot carry whole
    const stores = await aDay(1.4);

    // When the user opens Today
    await openToday(stores);

    // Then a card says so, in the reference app's words
    await waitFor(() => expect(screen.queryByText('Your deficit is reduced')).toBeOnTheScreen());
    expect(
      screen.getByText(
        'Your goal’s rate needs more of a deficit than your maintenance can give without taking your budget under 1000 kcal a day, so MacroPilot applies only what fits. You’ll lose more slowly than your goal asks, or not at all.',
      ),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Ease your goal' })).toBeOnTheScreen();
  });

  it('shows the card only once the targets are read, the goal read first', async () => {
    // Given the Goal readable at once, and today's review slow to be read
    const stores = await aDay(1.4);
    const release = stores.reviews.holdReads();
    await openToday(stores);

    // When the review comes in
    await screen.findByText('Log a weighed food, or an estimate.');
    release();

    // Then the card is shown, and nothing broke before it
    expect(await screen.findByText('Your deficit is reduced')).toBeOnTheScreen();
  });

  it('says nothing of the budget below when there is no ring, the day unread', async () => {
    // Given the Goal's deficit reduced, and today's entries that cannot be read
    const stores = await aDay(1.4);
    stores.entries.unreadable = true;

    // When the user opens Today
    await openToday(stores);

    // Then the day's failure is said, and no card speaks of a budget below
    await screen.findByText('Couldn’t load today’s summary');
    expect(screen.queryByText('Your deficit is reduced')).not.toBeOnTheScreen();
  });

  it('opens Profile from Ease your goal', async () => {
    // Given the card on Today, the Goal's deficit reduced
    await openToday(await aDay(1.4));
    const user = userEvent.setup();

    // When the user asks to ease the goal
    await user.press(await screen.findByRole('button', { name: 'Ease your goal' }));

    // Then Profile is showing
    expect(await screen.findByText('Profile, as the tab shows it')).toBeOnTheScreen();
  });

  it('joins the floor’s figure to its unit, so the line never parts them', async () => {
    // Given a Goal of 1.4 kg a week, a deficit today's maintenance of 1535 kcal cannot carry whole
    const stores = await aDay(1.4);

    // When the user opens Today
    await openToday(stores);

    // Then the card's words carry 1000 and kcal joined by a no-break space, matched exactly
    expect(
      await screen.findByText(new RegExp(`under 1000${NBSP}kcal a day`), {
        normalizer: (text) => text,
      }),
    ).toBeOnTheScreen();
  });

  it('shows no card while the whole deficit is taken', async () => {
    // Given a Goal of 0.4 kg a week, 440 kcal a day, which leaves 1095 kcal above the floor
    const stores = await aDay(0.4);

    // When the user opens Today
    await openToday(stores);

    // Then the ring shows, and no card speaks of a reduced deficit
    expect(await screen.findByText('kcal left')).toBeOnTheScreen();
    expect(screen.queryByText('Your deficit is reduced')).not.toBeOnTheScreen();
  });
});
