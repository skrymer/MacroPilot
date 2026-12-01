import { screen, userEvent } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { TestProviders } from '@/components/TestProviders';
import { ScriptedClock } from '@/lifecycle/ScriptedClock';
import { InMemoryGoalStore } from '@/storage/InMemoryGoalStore';
import { InMemoryProfileStore } from '@/storage/InMemoryProfileStore';
import { InMemoryReviewStore } from '@/storage/InMemoryReviewStore';
import { InMemoryWeighInStore } from '@/storage/InMemoryWeighInStore';

import Today from './(tabs)/(today)/index';
import LogWeight from './log-weight';

/** A clock on 28 November 2026, at noon in UTC. */
const onTheDay = () => {
  const clock = new ScriptedClock();
  clock.advance(Date.UTC(2026, 10, 28, 12));
  return clock;
};

/** Setup complete at 82 kg on the 27th, its review, and a Goal for 81.95 kg not yet reached. */
const aDay = async () => {
  const profile = new InMemoryProfileStore();
  await profile.save({ sex: 'male', born: '1984-03-14', heightCm: 181, countsCalories: true });
  const weighIns = new InMemoryWeighInStore();
  await weighIns.save({ day: '2026-11-27', kg: 82 });
  const reviews = new InMemoryReviewStore();
  await reviews.save({
    day: '2026-11-27',
    trendKg: 82,
    maintenanceKcal: 2500,
    budgetKcal: 2225,
    proteinFloorG: 164,
    basis: 'seed',
  });
  const goals = new InMemoryGoalStore();
  await goals.save({ setOn: '2026-11-27', startKg: 82, targetKg: 81.95, rateKgPerWeek: 0.25 });
  return { profile, weighIns, reviews, goals };
};

/** Opens the app at `initialUrl`, over the stores given. */
const openApp = (initialUrl: string, stores: Awaited<ReturnType<typeof aDay>>) =>
  renderRouter(
    {
      _layout: () => <Stack />,
      '(tabs)/(today)/index': Today,
      log: () => null,
      'log-weight': LogWeight,
    },
    {
      initialUrl,
      wrapper: ({ children }: { children: ReactNode }) => (
        <TestProviders {...stores} clock={onTheDay()}>
          {children}
        </TestProviders>
      ),
    },
  );

describe('Log weight, reaching the Goal', () => {
  it('reaches the Goal on the day the weight saved brings the trend to its target', async () => {
    // Given a Goal for 81.95 kg, the trend at 82 kg, and the form open
    const stores = await aDay();
    await openApp('/log-weight', stores);
    const user = userEvent.setup();

    // When the user saves 81 kg today: a trend of 81.9 kg
    await user.type(await screen.findByLabelText('Weight (kg)'), '81');
    await user.press(screen.getByRole('button', { name: 'Save weight' }));

    // Then the Goal is reached today, and Today asks how to go on
    expect(await screen.findByText('You reached your goal!')).toBeOnTheScreen();
    expect((await stores.goals.read())?.reachedOn).toBe('2026-11-28');
  });
});
