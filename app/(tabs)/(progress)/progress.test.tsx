import { screen, userEvent } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { TestProviders } from '@/components/TestProviders';
import type { Review } from '@/domain/review';
import { ScriptedClock } from '@/lifecycle/ScriptedClock';
import { InMemoryProfileStore } from '@/storage/InMemoryProfileStore';
import { InMemoryReviewStore } from '@/storage/InMemoryReviewStore';
import { InMemoryWeighInStore } from '@/storage/InMemoryWeighInStore';

import TabsLayout from '../_layout';
import ProgressStack from './_layout';
import Progress from './progress';

/** Noon on 28 November 2026, on a phone in UTC. */
const onTheDay = () => {
  const clock = new ScriptedClock();
  clock.advance(Date.UTC(2026, 10, 28, 12));
  return clock;
};

const DETAILS = { sex: 'male', born: '1984-03-14', heightCm: 181, countsCalories: true } as const;

/** Opens the app on Progress, over the stores given. */
const openProgress = (
  stores: {
    profile?: InMemoryProfileStore;
    weighIns?: InMemoryWeighInStore;
    reviews?: InMemoryReviewStore;
  } = {},
  clock = onTheDay(),
) =>
  renderRouter(
    {
      '(tabs)/_layout': TabsLayout,
      '(tabs)/(today)/index': () => null,
      '(tabs)/(progress)/_layout': ProgressStack,
      '(tabs)/(progress)/progress': Progress,
      '(tabs)/(foods)/foods': () => null,
      '(tabs)/(profile)/profile': () => null,
      '(tabs)/developer': () => null,
      details: () => null,
      'log-weight': () => null,
    },
    {
      initialUrl: '/progress',
      wrapper: ({ children }: { children: ReactNode }) => (
        <TestProviders {...stores} clock={clock}>
          {children}
        </TestProviders>
      ),
    },
  );

describe('Progress before Setup', () => {
  it('says there are no reviews yet, and that details and a weight are missing', async () => {
    // Given nothing saved

    // When the user opens Progress
    await openProgress();

    // Then it says what is missing, and offers the details first
    expect(await screen.findByText('No weekly reviews yet')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Each week MacroPilot recalculates your calorie budget and protein floor from your trend weight. Add your details and log your weight, and your first review will appear here.',
      ),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Add your details' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Run review now' })).not.toBeOnTheScreen();
  });

  it('asks only for a weight once the details are saved, and leads to logging one', async () => {
    // Given details saved and no weight logged
    const profile = new InMemoryProfileStore();
    await profile.save(DETAILS);
    await openProgress({ profile });

    // When the user takes the way on
    await userEvent.press(await screen.findByRole('button', { name: 'Log weight' }));

    // Then the weight form opens, the page having named only the weight
    expect(screen).toHavePathname('/log-weight');
  });

  it('asks only for the details once a weight is logged', async () => {
    // Given a weight logged and no details saved
    const weighIns = new InMemoryWeighInStore();
    await weighIns.save({ day: '2026-11-28', kg: 82 });

    // When the user opens Progress
    await openProgress({ weighIns });

    // Then it names the details alone
    expect(
      await screen.findByText(
        'Each week MacroPilot recalculates your calorie budget and protein floor from your trend weight. Add your details, and your first review will appear here.',
      ),
    ).toBeOnTheScreen();
  });
});

/** Setup complete on the 28th: details, a weight of 82 kg, and the reviews given. */
const afterSetup = async (...reviews: Review[]) => {
  const profile = new InMemoryProfileStore();
  await profile.save(DETAILS);
  const weighIns = new InMemoryWeighInStore();
  await weighIns.save({ day: '2026-11-28', kg: 82 });
  const store = new InMemoryReviewStore();
  for (const review of reviews) await store.save(review);
  return { profile, weighIns, reviews: store };
};

/** A review of the 28th: 82 kg, 2529 kcal of maintenance and budget, a floor of 164 g. */
const REVIEW: Review = {
  day: '2026-11-28',
  basis: 'seed',
  trendKg: 82,
  maintenanceKcal: 2528.75,
  budgetKcal: 2528.75,
  proteinFloorG: 164,
};

describe('Progress’s ledger', () => {
  it('shows the newest review in full: its date, basis, budget, trend, maintenance and floor', async () => {
    // Given Setup complete, with its first review
    const stores = await afterSetup(REVIEW);

    // When the user opens Progress
    await openProgress(stores);

    // Then the review stands under the ledger's heading, the budget as a figure
    expect(await screen.findByRole('header', { name: 'Weekly reviews' })).toBeOnTheScreen();
    expect(screen.getByText('28 Nov 2026')).toBeOnTheScreen();
    expect(screen.getByText('Seed')).toBeOnTheScreen();
    expect(screen.getByText('2529')).toBeOnTheScreen();
    expect(screen.getByText('kcal budget')).toBeOnTheScreen();
    expect(screen.getByText('82.0 kg trend · 2529 kcal maint · 164 g protein')).toBeOnTheScreen();
  });
});
