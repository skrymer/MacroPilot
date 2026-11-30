import { screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { TestProviders } from '@/components/TestProviders';
import { ScriptedClock } from '@/lifecycle/ScriptedClock';
import { InMemoryGoalStore } from '@/storage/InMemoryGoalStore';
import { InMemoryReviewStore } from '@/storage/InMemoryReviewStore';
import { InMemoryWeighInStore } from '@/storage/InMemoryWeighInStore';

import Progress from './progress';

/** The space DESIGN.md joins a figure to its unit with. */
const NBSP = String.fromCharCode(0xa0);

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
  return { reviews, goals, weighIns };
};

/** Opens the app on Progress, over the stores given. */
const openProgress = (stores: Awaited<ReturnType<typeof aDay>>) =>
  renderRouter(
    { '(tabs)/(progress)/progress': Progress },
    {
      initialUrl: '/progress',
      wrapper: ({ children }: { children: ReactNode }) => (
        <TestProviders {...stores} clock={atNoon()}>
          {children}
        </TestProviders>
      ),
    },
  );

/** Every text shown, in the order it is laid out. */
const shownInOrder = () =>
  screen
    .getAllByText(/.+/)
    .map((text) => text.children.filter((child) => typeof child === 'string').join(''));

describe('Progress’s Goal card', () => {
  it('shows the percent, start, now and target, and the planned finish, then waits for a pace', async () => {
    // Given a trend of 84.5 kg from today's first weigh-in: 4.5 kg to go, 55% of the way, and 63 days
    // at 0.5 kg a week
    await openProgress(await aDay([{ day: '2026-11-28', kg: 84.5 }]));

    // When Progress has read the Goal
    await screen.findByText('Tracked on your smoothed trend weight');

    // Then the card says it all, in this order, above the reviews
    const expected = [
      'Goal',
      '55%',
      'Start',
      `90.0${NBSP}kg`,
      'Now',
      `84.5${NBSP}kg`,
      'Target',
      `80.0${NBSP}kg`,
      'Tracked on your smoothed trend weight',
      'Planned finish',
      '30 Jan 2027',
      `0.5${NBSP}kg a week`,
      'Observed finish',
      'Pace available after 2 weeks of readings',
      'Weekly reviews',
    ];
    expect(shownInOrder().filter((text) => expected.includes(text))).toEqual(expected);
  });
});
