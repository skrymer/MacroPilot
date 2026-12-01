import { screen, userEvent, waitFor } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { TestProviders } from '@/components/TestProviders';
import { Text } from '@/components/Text';
import { ScriptedClock } from '@/lifecycle/ScriptedClock';
import { InMemoryEntryStore } from '@/storage/InMemoryEntryStore';
import { InMemoryGoalStore } from '@/storage/InMemoryGoalStore';
import { InMemoryProfileStore } from '@/storage/InMemoryProfileStore';
import { InMemoryReviewStore } from '@/storage/InMemoryReviewStore';
import { InMemoryWeighInStore } from '@/storage/InMemoryWeighInStore';

import Today from './index';

/** Noon on 12 December 2026, on a phone in UTC. */
const atNoon = () => {
  const clock = new ScriptedClock();
  clock.advance(Date.UTC(2026, 11, 12, 12));
  return clock;
};

/**
 * A man's details, a review of the 5th at 2500 kcal and today's holding it under a Goal at 1950, a
 * weigh-in of 81.8 kg today, and a Goal for 82 kg reached today.
 */
const aDay = async () => {
  const profile = new InMemoryProfileStore();
  await profile.save({ sex: 'male', born: '1984-03-14', heightCm: 181, countsCalories: true });
  const reviews = new InMemoryReviewStore();
  for (const review of [
    { day: '2026-12-05', budgetKcal: 2500, basis: 'seed' as const },
    {
      day: '2026-12-12',
      budgetKcal: 1950,
      basis: 'held' as const,
      heldReason: 'thin log' as const,
    },
  ]) {
    await reviews.save({ ...review, trendKg: 81.8, maintenanceKcal: 2500, proteinFloorG: 164 });
  }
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
  return { profile, reviews, goals, weighIns, entries: new InMemoryEntryStore() };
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

  it('ends the Goal on Switch to maintenance, the card gone and today’s budget maintenance', async () => {
    // Given a Goal for 82 kg reached today, and today's budget 550 kcal under 2500 kcal maintenance
    const stores = await aDay();
    await openToday(stores);
    const user = userEvent.setup();

    // When the user presses Switch to maintenance
    await user.press(await screen.findByRole('button', { name: 'Switch to maintenance' }));

    // Then no Goal runs, the card goes, and the ring stands on 2500 kcal
    await waitFor(() => expect(screen.queryByText('You reached your goal!')).not.toBeOnTheScreen());
    expect(await stores.goals.read()).toBeUndefined();
    expect(await screen.findByLabelText(/^Nothing logged yet, 2500 kcal left/)).toBeOnTheScreen();
  });

  it('says on the goal row that the Goal is reached, and its target, heard as words', async () => {
    // Given a Goal for 82 kg reached today
    await openToday(await aDay());

    // When Today has read it
    const row = await screen.findByRole('button', { name: 'Goal reached, 82.0 kilograms' });

    // Then the row says so, and that a choice waits
    expect(row).toBeOnTheScreen();
    expect(screen.getByText(`Goal reached · 82.0${String.fromCharCode(0xa0)}kg`)).toBeOnTheScreen();
    expect(screen.getByText('Choose how to continue')).toBeOnTheScreen();
  });

  it('opens the goal form on Set a lower goal', async () => {
    // Given a Goal reached today, and Today open
    await openToday(await aDay());
    const user = userEvent.setup();

    // When the user presses Set a lower goal
    await user.press(await screen.findByRole('button', { name: 'Set a lower goal' }));

    // Then the goal form opens
    expect(await screen.findByText('The goal form')).toBeOnTheScreen();
  });

  it('says no fault on the card before any switch', async () => {
    // Given a Goal reached today
    await openToday(await aDay());

    // When Today has read it
    await screen.findByText('You reached your goal!');

    // Then nothing says the switch failed
    expect(screen.queryByRole('alert')).not.toBeOnTheScreen();
  });

  it('says on the card when the switch fails, the Goal still running', async () => {
    // Given a Goal reached today, and a goal store that refuses to write
    const stores = await aDay();
    stores.goals.unwritable = true;
    await openToday(stores);
    const user = userEvent.setup();

    // When the user presses Switch to maintenance
    await user.press(await screen.findByRole('button', { name: 'Switch to maintenance' }));

    // Then the card says it could not, and stays
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not switch to maintenance');
    expect(screen.getByText('You reached your goal!')).toBeOnTheScreen();
  });
});
