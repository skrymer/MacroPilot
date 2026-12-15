import { act, screen, userEvent, within } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { TestProviders } from '@/components/TestProviders';
import { estimatedEntry } from '@/domain/entry';
import type { Review } from '@/domain/review';
import { ScriptedClock } from '@/lifecycle/ScriptedClock';
import { BetterSqliteDatabase } from '@/storage/BetterSqliteDatabase';
import { InMemoryEntryStore } from '@/storage/InMemoryEntryStore';
import { InMemoryGoalStore } from '@/storage/InMemoryGoalStore';
import { InMemoryProfileStore } from '@/storage/InMemoryProfileStore';
import { InMemoryReviewStore } from '@/storage/InMemoryReviewStore';
import { InMemoryWeighInStore } from '@/storage/InMemoryWeighInStore';
import { ProfileStoreProvider } from '@/storage/ProfileStoreContext';
import { withSchema } from '@/storage/schema';
import { SqliteProfileStore } from '@/storage/SqliteProfileStore';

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

/** A Goal set on the 26th from 84 kg down to 75 kg at 0.7 kg a week: 83.8 kg planned on the 28th. */
const RUNNING_GOAL = { setOn: '2026-11-26', startKg: 84, targetKg: 75, rateKgPerWeek: 0.7 };

/** The no-break space a figure is joined to its unit by. */
const nbsp = String.fromCharCode(0xa0);

/** Opens the app on Progress, over the stores given. */
const openProgress = (
  stores: {
    profile?: InMemoryProfileStore;
    weighIns?: InMemoryWeighInStore;
    reviews?: InMemoryReviewStore;
    entries?: InMemoryEntryStore;
    goals?: InMemoryGoalStore;
    /** The phone's own store of the profile, in place of the fake's. */
    storedProfile?: SqliteProfileStore;
  } = {},
  clock = onTheDay(),
) =>
  renderRouter(
    {
      '(tabs)/_layout': TabsLayout,
      '(tabs)/(today)/index': () => null,
      '(tabs)/(progress)/_layout': ProgressStack,
      '(tabs)/(progress)/progress': Progress,
      '(tabs)/(progress)/history': () => null,
      '(tabs)/(foods)/foods': () => null,
      '(tabs)/(profile)/profile': () => null,
      '(tabs)/developer': () => null,
      details: () => null,
      'log-weight': () => null,
    },
    {
      initialUrl: '/progress',
      wrapper: ({ children }: { children: ReactNode }) => {
        const { storedProfile, ...fakes } = stores;
        return (
          <TestProviders {...fakes} clock={clock}>
            {storedProfile ? (
              <ProfileStoreProvider store={storedProfile}>{children}</ProfileStoreProvider>
            ) : (
              children
            )}
          </TestProviders>
        );
      },
    },
  );

/** The phone's own store, over a profile saved as weight only before every user counted calories. */
const storedAsWeightOnly = async () => {
  const db = await withSchema(new BetterSqliteDatabase());
  await db.runAsync(
    'INSERT INTO profile (id, sex, born, height_cm, counts_calories) VALUES (1, ?, ?, ?, 0)',
    ['male', '1984-03-14', 181],
  );
  return new SqliteProfileStore(db);
};

describe('Progress before Setup', () => {
  it('says there are no reviews yet, and that details and a weight are missing', async () => {
    // Given nothing saved

    // When the user opens Progress
    await openProgress();

    // Then it says what is missing, and offers the details first
    expect(await screen.findByText('No weekly reviews yet')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Each week MacroPilot reviews your calorie budget and protein floor from your trend weight. Add your details and log your weight, and your first review will appear here.',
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

    expect(
      await screen.findByText(
        'Each week MacroPilot reviews your calorie budget and protein floor from your trend weight. Log your weight, and your first review will appear here.',
      ),
    ).toBeOnTheScreen();

    // When the user takes the way on
    await userEvent.press(await screen.findByRole('button', { name: 'Log weight' }));

    // Then the weight form opens, the page having named only the weight
    expect(screen).toHavePathname('/log-weight');
  });

  it('offers no way on until the weigh-ins are read', async () => {
    // Given details saved, and weigh-ins still being read
    const profile = new InMemoryProfileStore();
    await profile.save(DETAILS);
    const weighIns = new InMemoryWeighInStore();
    const release = weighIns.holdReads();
    await openProgress({ profile, weighIns });
    const before = screen.queryByRole('button', { name: /Log weight|Add your details/ });

    // When the weigh-ins are read
    await act(async () => release());

    // Then the way on, missing until then, is the weight
    expect(before).not.toBeOnTheScreen();
    expect(await screen.findByRole('button', { name: 'Log weight' })).toBeOnTheScreen();
  });

  it('says the details could not be read, and reads them again on Retry', async () => {
    // Given details that cannot be read
    const profile = new InMemoryProfileStore();
    await profile.save(DETAILS);
    profile.unreadable = true;
    await openProgress({ profile });
    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t load your profile');

    // When the details can be read again, and the user retries
    profile.unreadable = false;
    await userEvent.press(screen.getByRole('button', { name: 'Retry' }));

    // Then the page asks for the weight alone
    expect(await screen.findByRole('button', { name: 'Log weight' })).toBeOnTheScreen();
  });

  it('says the weigh-ins could not be read, and reads them again on Retry', async () => {
    // Given details saved, and weigh-ins that cannot be read
    const profile = new InMemoryProfileStore();
    await profile.save(DETAILS);
    const weighIns = new InMemoryWeighInStore();
    weighIns.unreadable = true;
    await openProgress({ profile, weighIns });
    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t load your weight');

    // When the weigh-ins can be read again, and the user retries
    weighIns.unreadable = false;
    await userEvent.press(screen.getByRole('button', { name: 'Retry' }));

    // Then the page asks for the weight
    expect(await screen.findByRole('button', { name: 'Log weight' })).toBeOnTheScreen();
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
        'Each week MacroPilot reviews your calorie budget and protein floor from your trend weight. Add your details, and your first review will appear here.',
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

  it('names a held review’s basis with its reason, and an adaptive one’s alone', async () => {
    // Given an adaptive review of the 21st, then the 28th's held for a thin log
    const stores = await afterSetup(
      { ...REVIEW, day: '2026-11-21', basis: 'adaptive' },
      { ...REVIEW, basis: 'held', heldReason: 'thin log' },
    );

    // When the user opens Progress
    await openProgress(stores);

    // Then the newest's pill says why it was held, and the 21st's line that it learnt
    expect(await screen.findByText('Held · thin log')).toBeOnTheScreen();
    expect(screen.getByText('Adaptive')).toBeOnTheScreen();
  });

  it('gives the newest budget’s change from the review before, read out in words', async () => {
    // Given a review of the 21st at 2479 kcal, then the 28th's at 2529 kcal
    const stores = await afterSetup({ ...REVIEW, day: '2026-11-21', budgetKcal: 2478.75 }, REVIEW);

    // When the user opens Progress
    await openProgress(stores);

    // Then the newest shows ▲ +50, heard as words
    expect(await screen.findByText('▲ +50')).toBeOnTheScreen();
    expect(screen.getByLabelText('up by 50 calories from the review before')).toBeOnTheScreen();
  });

  it('gives a fall as ▼ and a minus, read out as down', async () => {
    // Given a review of the 21st at 2579 kcal, then the 28th's at 2529 kcal
    const stores = await afterSetup({ ...REVIEW, day: '2026-11-21', budgetKcal: 2578.75 }, REVIEW);

    // When the user opens Progress
    await openProgress(stores);

    // Then the newest shows ▼ −50, heard as down
    expect(await screen.findByText('▼ −50')).toBeOnTheScreen();
    expect(screen.getByLabelText('down by 50 calories from the review before')).toBeOnTheScreen();
  });

  it('gives no change on the first review, which has none before it', async () => {
    // Given Setup complete, with its first review
    const stores = await afterSetup(REVIEW);

    // When the user opens Progress
    await openProgress(stores);

    // Then the budget stands with no change beside it
    await screen.findByText('kcal budget');
    expect(screen.queryByLabelText(/from the review before/)).not.toBeOnTheScreen();
  });

  it('gives an earlier review one line, which opens in place to its trend, maintenance and floor', async () => {
    // Given reviews of the 14th, the 21st at 81.5 kg and 2479 kcal, and the 28th
    const stores = await afterSetup(
      { ...REVIEW, day: '2026-11-14', budgetKcal: 2458.75 },
      {
        ...REVIEW,
        day: '2026-11-21',
        trendKg: 81.5,
        maintenanceKcal: 2478.75,
        budgetKcal: 2478.75,
      },
      REVIEW,
    );
    await openProgress(stores);

    // When the user opens the 21st's line
    await userEvent.press(await screen.findByRole('button', { name: /21 Nov/ }));

    // Then it says its budget and change, and its trend, maintenance and floor in full
    expect(screen.getByText('2479 kcal')).toBeOnTheScreen();
    expect(screen.getByText('▲ +50')).toBeOnTheScreen();
    expect(
      screen.getByText('81.5 kg trend · 2479 kcal maintenance · 164 g protein floor'),
    ).toBeOnTheScreen();
  });

  it('gives an earlier line its own change, from the review before it', async () => {
    // Given budgets of 2459 kcal on the 14th, 2479 kcal on the 21st, and 2479 kcal on the 28th
    const stores = await afterSetup(
      { ...REVIEW, day: '2026-11-14', budgetKcal: 2458.75 },
      { ...REVIEW, day: '2026-11-21', budgetKcal: 2478.75 },
      { ...REVIEW, budgetKcal: 2478.75 },
    );

    // When the user opens Progress
    await openProgress(stores);

    // Then the 21st's line alone shows a change, of 20 kcal
    expect(await screen.findByText('▲ +20')).toBeOnTheScreen();
    expect(screen.getAllByLabelText(/from the review before/)).toHaveLength(1);
  });

  it('holds back reviews past the fifth until the user asks for all of them', async () => {
    // Given six weekly reviews, from 24 October to the 28th
    const days = ['10-24', '10-31', '11-07', '11-14', '11-21', '11-28'];
    const stores = await afterSetup(...days.map((day) => ({ ...REVIEW, day: `2026-${day}` })));
    await openProgress(stores);
    await screen.findByRole('button', { name: /31 Oct/ });
    const before = screen.queryByRole('button', { name: /24 Oct/ });

    // When the user asks for all of them
    await userEvent.press(screen.getByRole('button', { name: 'Show all 6' }));

    // Then the oldest, held back until then, stands last, and the card offers less
    expect(before).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /24 Oct/ })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Show less' })).toBeOnTheScreen();
  });

  it('says to a screen reader whether an earlier review’s line is open', async () => {
    // Given reviews of the 21st and the 28th
    const stores = await afterSetup({ ...REVIEW, day: '2026-11-21' }, REVIEW);
    await openProgress(stores);
    const line = await screen.findByRole('button', { name: /21 Nov/ });
    expect(line).toBeCollapsed();

    // When the user opens it
    await userEvent.press(line);

    // Then it is heard as open
    expect(screen.getByRole('button', { name: /21 Nov/ })).toBeExpanded();
  });

  it('shows five reviews whole, with no Show all', async () => {
    // Given five weekly reviews, from 31 October to the 28th
    const days = ['10-31', '11-07', '11-14', '11-21', '11-28'];
    const stores = await afterSetup(...days.map((day) => ({ ...REVIEW, day: `2026-${day}` })));

    // When the user opens Progress
    await openProgress(stores);

    // Then the oldest stands on its line, and nothing is held back
    expect(await screen.findByRole('button', { name: /31 Oct/ })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /Show all/ })).not.toBeOnTheScreen();
  });

  it('charts the budget across every review, heard as words, labelled at its ends', async () => {
    // Given budgets of 2459 kcal on the 14th, 2529 kcal on the 21st and 2479 kcal on the 28th
    const stores = await afterSetup(
      { ...REVIEW, day: '2026-11-14', budgetKcal: 2458.75 },
      { ...REVIEW, day: '2026-11-21', budgetKcal: 2528.75 },
      { ...REVIEW, budgetKcal: 2478.75 },
    );

    // When the user opens Progress
    await openProgress(stores);

    // Then the chart is heard from the first budget to the last, and labelled with the highest and
    // lowest budgets and the first and last dates
    const chart = await screen.findByLabelText('Budget over 3 reviews, from 2459 to 2479 calories');
    expect(within(chart).getByText('2529 kcal')).toBeOnTheScreen();
    expect(within(chart).getByText('2459 kcal')).toBeOnTheScreen();
    expect(within(chart).getByText('14 Nov')).toBeOnTheScreen();
    expect(within(chart).getByText('28 Nov')).toBeOnTheScreen();
  });

  it('charts a single review as one budget, heard as words', async () => {
    // Given Setup complete, with its first review
    const stores = await afterSetup(REVIEW);

    // When the user opens Progress
    await openProgress(stores);

    // Then the chart is heard as the one budget
    expect(
      await screen.findByLabelText('Budget of 2529 calories, from 1 review'),
    ).toBeOnTheScreen();
  });

  it('labels a single review’s chart with its one budget and one date', async () => {
    // Given Setup complete, with its first review
    const stores = await afterSetup(REVIEW);

    // When the user opens Progress
    await openProgress(stores);

    // Then the budget and the date each label it once
    const chart = await screen.findByLabelText('Budget of 2529 calories, from 1 review');
    expect(within(chart).getAllByText('2529 kcal')).toHaveLength(1);
    expect(within(chart).getAllByText('28 Nov')).toHaveLength(1);
  });

  it('says the reviews could not be read, and reads them again on Retry', async () => {
    // Given a review that cannot be read
    const stores = await afterSetup(REVIEW);
    stores.reviews.unreadable = true;
    await openProgress(stores);
    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t load your reviews');

    // When the reviews can be read again, and the user retries
    stores.reviews.unreadable = false;
    await userEvent.press(screen.getByRole('button', { name: 'Retry' }));

    // Then the ledger stands
    expect(await screen.findByText('28 Nov 2026')).toBeOnTheScreen();
  });
});

describe('Progress’s Run review now', () => {
  it('runs a review dated today, which stands newest in the ledger', async () => {
    // Given Setup complete, with a review of the 21st, on the 28th
    const stores = await afterSetup({ ...REVIEW, day: '2026-11-21' });
    await openProgress(stores);

    // When the user runs a review
    await userEvent.press(await screen.findByRole('button', { name: 'Run review now' }));

    // Then the 28th's stands in full, the 21st's on a line under it
    expect(await screen.findByText('28 Nov 2026')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /21 Nov/ })).toBeOnTheScreen();
  });

  it('runs a review that learns from the fortnight’s log', async () => {
    // Given a review of the 21st, 83 kg on the 14th and 82 kg on the 28th, and ten days of 2000 kcal
    const stores = await afterSetup({ ...REVIEW, day: '2026-11-21' });
    await stores.weighIns.save({ day: '2026-11-14', kg: 83 });
    const entries = new InMemoryEntryStore();
    for (const day of [14, 15, 16, 17, 18, 19, 20, 21, 22, 23]) {
      await entries.add(estimatedEntry({ label: 'Lunch', calories: 2000 }, `2026-11-${day}`));
    }
    await openProgress({ ...stores, entries });

    // When the user runs a review on the 28th
    await userEvent.press(await screen.findByRole('button', { name: 'Run review now' }));

    // Then the 28th's learnt its maintenance
    expect(await screen.findByText('Adaptive')).toBeOnTheScreen();
  });

  it('says where it is pressed when the review cannot be kept', async () => {
    // Given a review of the 21st, and reviews that cannot be written
    const stores = await afterSetup({ ...REVIEW, day: '2026-11-21' });
    stores.reviews.unwritable = true;
    await openProgress(stores);

    // When the user runs a review
    await userEvent.press(await screen.findByRole('button', { name: 'Run review now' }));

    // Then it says the review could not be run
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not run the review');
  });

  it('says nothing failed before it is pressed', async () => {
    // Given Setup complete, with a review of the 21st
    const stores = await afterSetup({ ...REVIEW, day: '2026-11-21' });

    // When the user opens Progress
    await openProgress(stores);

    // Then no failure stands under the button
    await screen.findByRole('button', { name: 'Run review now' });
    expect(screen.queryByRole('alert')).not.toBeOnTheScreen();
  });

  it('takes back its failure when a press works', async () => {
    // Given a press that failed, and reviews that can be written again
    const stores = await afterSetup({ ...REVIEW, day: '2026-11-21' });
    stores.reviews.unwritable = true;
    await openProgress(stores);
    await userEvent.press(await screen.findByRole('button', { name: 'Run review now' }));
    await screen.findByRole('alert');
    stores.reviews.unwritable = false;

    // When the user runs a review again
    await userEvent.press(screen.getByRole('button', { name: 'Run review now' }));

    // Then the review stands, and the failure is gone
    expect(await screen.findByText('28 Nov 2026')).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).not.toBeOnTheScreen();
  });
});

describe('Progress’s Your weight', () => {
  it('says the chart appears after the next weigh-in while there is only one', async () => {
    // Given Setup complete, with its one weigh-in
    const stores = await afterSetup(REVIEW);

    // When the user opens Progress
    await openProgress(stores);

    // Then Your weight says the chart comes with the next weigh-in, and offers no Days shown
    expect(
      await screen.findByText('Your weight over time appears here after your next weigh-in.'),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('radio', { name: '28 days' })).not.toBeOnTheScreen();
  });

  it('heads its card Your weight', async () => {
    // Given Setup complete, with its one weigh-in
    const stores = await afterSetup(REVIEW);

    // When the user opens Progress
    await openProgress(stores);

    // Then the card is headed Your weight
    expect(await screen.findByRole('header', { name: 'Your weight' })).toBeOnTheScreen();
  });

  it('offers Days shown, 28 days or 90, with 28 chosen, once there are two weigh-ins', async () => {
    // Given Setup's 82 kg on the 28th, and 83 kg two days before
    const stores = await afterSetup(REVIEW);
    await stores.weighIns.save({ day: '2026-11-26', kg: 83 });

    // When the user opens Progress
    await openProgress(stores);

    // Then Days shown offers 28 days, chosen, and 90 days, and the wait for a weigh-in is gone
    expect(await screen.findByRole('radio', { name: '28 days' })).toBeChecked();
    expect(screen.getByRole('radio', { name: '90 days' })).not.toBeChecked();
    expect(
      screen.queryByText('Your weight over time appears here after your next weigh-in.'),
    ).not.toBeOnTheScreen();
  });

  it('reads today under the chart before it is tapped', async () => {
    // Given 83 kg on the 26th and 82 kg today, the 28th
    const stores = await afterSetup(REVIEW);
    await stores.weighIns.save({ day: '2026-11-26', kg: 83 });

    // When the user opens Progress
    await openProgress(stores);

    // Then the readout is today's weigh-in and the trend, 83 − (1 − 0.9²) × 1 = 82.81 kg, and today not
    // logged
    expect(
      await screen.findByText(`Sat 28 Nov · 82.0${nbsp}kg · trend 82.8${nbsp}kg · not logged`, {
        normalizer: (text) => text,
      }),
    ).toBeOnTheScreen();
  });

  it('reads a today without a weigh-in as no weigh-in, never 0 kg, with the trend carried', async () => {
    // Given 83 kg on the 26th and 82 kg on the 27th, and none today, the 28th
    const stores = await afterSetup(REVIEW);
    stores.weighIns = new InMemoryWeighInStore();
    await stores.weighIns.save({ day: '2026-11-26', kg: 83 });
    await stores.weighIns.save({ day: '2026-11-27', kg: 82 });

    // When the user opens Progress
    await openProgress(stores);

    // Then today reads no weigh-in, and the trend carried from the 27th, 83 − 0.1 × 1 = 82.9 kg
    expect(
      await screen.findByText(`Sat 28 Nov · no weigh-in · trend 82.9${nbsp}kg · not logged`, {
        normalizer: (text) => text,
      }),
    ).toBeOnTheScreen();
  });

  it('reads the day a press on the chart lands on', async () => {
    // Given 83 kg on the 26th and 82 kg today, the 28th
    const stores = await afterSetup(REVIEW);
    await stores.weighIns.save({ day: '2026-11-26', kg: 83 });
    const user = userEvent.setup();
    await openProgress(stores);

    // When the user presses the chart
    await user.press(await screen.findByLabelText(/^Your weight over 3 days\./));

    // Then it reads the 27th, with no weigh-in and the 26th's trend carried, 83.0 kg: Jest lays
    // nothing out, so the press lands at x 0 of a box 0 wide, (0 − 4) ÷ ((0 − 8) ÷ 2) = day 1
    expect(
      await screen.findByText(`Fri 27 Nov · no weigh-in · trend 83.0${nbsp}kg · not logged`, {
        normalizer: (text) => text,
      }),
    ).toBeOnTheScreen();
  });

  it('is heard as its window and the day it reads', async () => {
    // Given 83 kg on the 26th and 82 kg today, the 28th
    const stores = await afterSetup(REVIEW);
    await stores.weighIns.save({ day: '2026-11-26', kg: 83 });

    // When the user opens Progress
    await openProgress(stores);

    // Then the chart is heard over its 3 days, from the first weigh-in, with today's readout
    expect(
      await screen.findByLabelText(
        `Your weight over 3 days. Sat 28 Nov · 82.0${nbsp}kg · trend 82.8${nbsp}kg · not logged`,
        { normalizer: (text) => text },
      ),
    ).toBeOnTheScreen();
  });

  it('draws the last 90 days once 90 days is chosen', async () => {
    // Given a first weigh-in on 1 July, long before both windows, and today's 82 kg
    const stores = await afterSetup(REVIEW);
    await stores.weighIns.save({ day: '2026-07-01', kg: 90 });
    const user = userEvent.setup();
    await openProgress(stores);
    expect(await screen.findByLabelText(/^Your weight over 28 days\./)).toBeOnTheScreen();

    // When the user chooses 90 days
    await user.press(screen.getByRole('radio', { name: '90 days' }));

    // Then the chart is heard over 90 days, and 28 is no longer chosen
    expect(await screen.findByLabelText(/^Your weight over 90 days\./)).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Your weight over 28 days\./)).not.toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: '28 days' })).not.toBeChecked();
  });

  it('reads today again once another window is chosen after a press', async () => {
    // Given a first weigh-in on 1 July and 82 kg today, the 28th, and the chart pressed off today
    const stores = await afterSetup(REVIEW);
    await stores.weighIns.save({ day: '2026-07-01', kg: 90 });
    const user = userEvent.setup();
    await openProgress(stores);
    const today = `Sat 28 Nov · 82.0${nbsp}kg · trend 82.0${nbsp}kg · not logged`;
    await user.press(await screen.findByLabelText(/^Your weight over 28 days\./));
    expect(screen.queryByText(today, { normalizer: (text) => text })).not.toBeOnTheScreen();

    // When the user chooses 90 days
    await user.press(screen.getByRole('radio', { name: '90 days' }));

    // Then today is read again: its 82 kg, and a trend 150 days on from 90 kg, 90 − (1 − 0.9¹⁵⁰) × 8,
    // which reads 82.0 kg
    expect(await screen.findByText(today, { normalizer: (text) => text })).toBeOnTheScreen();
  });

  it('keeps reading the pressed day when midnight passes with Progress open', async () => {
    // Given a first weigh-in of 90 kg on 1 July and 82 kg today, the 28th, and the chart pressed on
    // 15 November: Jest lays nothing out, so the press lands at x 0 of a box 0 wide,
    // (0 − 4) ÷ ((0 − 8) ÷ 27) = 13.5, day 14 of the 28 from 1 November
    const stores = await afterSetup(REVIEW);
    await stores.weighIns.save({ day: '2026-07-01', kg: 90 });
    const clock = onTheDay();
    const user = userEvent.setup();
    await openProgress(stores, clock);
    await user.press(await screen.findByLabelText(/^Your weight over 28 days\./));
    const pressed = `Sun 15 Nov · no weigh-in · trend 90.0${nbsp}kg · not logged`;
    expect(await screen.findByText(pressed, { normalizer: (text) => text })).toBeOnTheScreen();

    // When midnight passes, and the window moves on a day
    await act(async () => clock.advance(12 * 60 * 60_000));

    // Then it still reads 15 November, with no weigh-in and July's 90 kg as its trend
    expect(await screen.findByText('29 Nov')).toBeOnTheScreen();
    expect(screen.getByText(pressed, { normalizer: (text) => text })).toBeOnTheScreen();
  });

  it('keys its line as Trend and its points as Weigh-ins', async () => {
    // Given 83 kg on the 26th and 82 kg today, the 28th
    const stores = await afterSetup(REVIEW);
    await stores.weighIns.save({ day: '2026-11-26', kg: 83 });

    // When the user opens Progress
    await openProgress(stores);

    // Then the key names both
    expect(await screen.findByText('Trend')).toBeOnTheScreen();
    expect(screen.getByText('Weigh-ins')).toBeOnTheScreen();
  });

  it('labels the top of the chart with the heaviest weight it draws', async () => {
    // Given 83.4 kg on the 26th and 82 kg today, the 28th: the trend starts at 83.4 kg and falls, so
    // nothing drawn is heavier than 83.4 kg
    const stores = await afterSetup(REVIEW);
    await stores.weighIns.save({ day: '2026-11-26', kg: 83.4 });

    // When the user opens Progress
    await openProgress(stores);

    // Then the chart's top reads 83.4 kg
    expect(
      await screen.findByText(`83.4${nbsp}kg`, { normalizer: (text) => text }),
    ).toBeOnTheScreen();
  });

  it('dates the chart from its first day', async () => {
    // Given a first Weigh-in on the 25th and 82 kg today, the 28th
    const stores = await afterSetup(REVIEW);
    await stores.weighIns.save({ day: '2026-11-25', kg: 83 });

    // When the user opens Progress
    await openProgress(stores);

    // Then the chart starts on 25 Nov
    expect(await screen.findByText('25 Nov')).toBeOnTheScreen();
  });

  it('dates the chart to today', async () => {
    // Given a first Weigh-in on the 25th and 82 kg today, the 28th
    const stores = await afterSetup(REVIEW);
    await stores.weighIns.save({ day: '2026-11-25', kg: 83 });

    // When the user opens Progress
    await openProgress(stores);

    // Then the chart ends on 28 Nov, beside Weekly reviews' chart, which ends on the review of the 28th
    expect(await screen.findAllByText('28 Nov')).toHaveLength(2);
  });

  it('reads today’s Calories against the budget that holds it, after the trend', async () => {
    // Given 83 kg on the 26th and 82 kg today, the 28th, held to the 28th's review, and a curry of
    // 600 kcal estimated today
    const stores = await afterSetup(REVIEW);
    await stores.weighIns.save({ day: '2026-11-26', kg: 83 });
    const entries = new InMemoryEntryStore();
    await entries.add(estimatedEntry({ label: 'Curry', calories: 600 }, '2026-11-28'));

    // When the user opens Progress
    await openProgress({ ...stores, entries });

    // Then the readout ends about 600 kcal, an estimate, of the review's 2,528.75 kcal, which reads
    // 2,529 kcal
    expect(
      await screen.findByText(
        `Sat 28 Nov · 82.0${nbsp}kg · trend 82.8${nbsp}kg · about 600${nbsp}kcal of 2,529${nbsp}kcal`,
        { normalizer: (text) => text },
      ),
    ).toBeOnTheScreen();
  });

  it('reads a day just past its budget as past it', async () => {
    // Given 83 kg on the 26th and 82 kg today, the 28th, held to the review's 2,528.75 kcal, and a
    // feast of 2,529 kcal estimated today, a quarter of a kcal past it
    const stores = await afterSetup(REVIEW);
    await stores.weighIns.save({ day: '2026-11-26', kg: 83 });
    const entries = new InMemoryEntryStore();
    await entries.add(estimatedEntry({ label: 'Feast', calories: 2529 }, '2026-11-28'));

    // When the user opens Progress
    await openProgress({ ...stores, entries });

    // Then the calories read up and the budget down, about 2,529 kcal of 2,528 kcal, as History reads
    // them
    expect(
      await screen.findByText(
        `Sat 28 Nov · 82.0${nbsp}kg · trend 82.8${nbsp}kg · about 2,529${nbsp}kcal of 2,528${nbsp}kcal`,
        { normalizer: (text) => text },
      ),
    ).toBeOnTheScreen();
  });

  it('reads a day before the first review as its Calories alone, held to no budget', async () => {
    // Given 83 kg on the 26th and 82 kg today, the 28th, the day of the first review, and toast of
    // 1,200 kcal estimated on the 27th
    const stores = await afterSetup(REVIEW);
    await stores.weighIns.save({ day: '2026-11-26', kg: 83 });
    const entries = new InMemoryEntryStore();
    await entries.add(estimatedEntry({ label: 'Toast', calories: 1200 }, '2026-11-27'));
    const user = userEvent.setup();
    await openProgress({ ...stores, entries });

    // When the user presses the chart: Jest lays nothing out, so the press lands at x 0 of a box 0
    // wide, (0 − 4) ÷ ((0 − 8) ÷ 2) = day 1, the 27th
    await user.press(await screen.findByLabelText(/^Your weight over 3 days\./));

    // Then the 27th reads its about 1,200 kcal, an estimate, of no budget
    expect(
      await screen.findByText(
        `Fri 27 Nov · no weigh-in · trend 83.0${nbsp}kg · about 1,200${nbsp}kcal`,
        { normalizer: (text) => text },
      ),
    ).toBeOnTheScreen();
  });

  it('reads a weighed day’s Calories against its budget', async () => {
    // Given 83 kg on the 26th and 82 kg today, the 28th, held to the review's 2,528.75 kcal, and
    // 600 kcal of oats weighed today
    const stores = await afterSetup(REVIEW);
    await stores.weighIns.save({ day: '2026-11-26', kg: 83 });
    const entries = new InMemoryEntryStore([
      { id: 1, name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 7 } },
    ]);
    await entries.add({ day: '2026-11-28', foodId: 1, grams: 160, calories: 600, protein: 21 });

    // When the user opens Progress
    await openProgress({ ...stores, entries });

    // Then the readout ends 600 kcal of 2,529 kcal, as weighed
    expect(
      await screen.findByText(
        `Sat 28 Nov · 82.0${nbsp}kg · trend 82.8${nbsp}kg · 600${nbsp}kcal of 2,529${nbsp}kcal`,
        { normalizer: (text) => text },
      ),
    ).toBeOnTheScreen();
  });

  it('reads a day without entries as not logged, never 0 kcal', async () => {
    // Given 83 kg on the 26th and 82 kg today, the 28th, held to the 28th's review, and nothing
    // logged today
    const stores = await afterSetup(REVIEW);
    await stores.weighIns.save({ day: '2026-11-26', kg: 83 });

    // When the user opens Progress
    await openProgress(stores);

    // Then today's readout ends not logged
    expect(
      await screen.findByText(`Sat 28 Nov · 82.0${nbsp}kg · trend 82.8${nbsp}kg · not logged`, {
        normalizer: (text) => text,
      }),
    ).toBeOnTheScreen();
  });

  it('reads the Calories to a profile stored as weight only, as every user counts calories', async () => {
    // Given 83 kg on the 26th and 82 kg today, the 28th, with a curry of 600 kcal logged today, and
    // a profile the phone's store holds as weight only
    const stores = await afterSetup(REVIEW);
    await stores.weighIns.save({ day: '2026-11-26', kg: 83 });
    const entries = new InMemoryEntryStore();
    await entries.add(estimatedEntry({ label: 'Curry', calories: 600 }, '2026-11-28'));
    const storedProfile = await storedAsWeightOnly();

    // When the user opens Progress
    await openProgress({ ...stores, entries, storedProfile });

    // Then the readout ends at the day's estimated 600 kcal of its 2,529 kcal budget, never at the
    // trend (CONTEXT.md, *Profile*)
    expect(
      await screen.findByText(
        `Sat 28 Nov · 82.0${nbsp}kg · trend 82.8${nbsp}kg · about 600${nbsp}kcal of 2,529${nbsp}kcal`,
        { normalizer: (text) => text },
      ),
    ).toBeOnTheScreen();
    expect(
      screen.queryByText(`Sat 28 Nov · 82.0${nbsp}kg · trend 82.8${nbsp}kg`, {
        normalizer: (text) => text,
      }),
    ).not.toBeOnTheScreen();
  });

  it('says how many of the window’s days are logged, under the chart', async () => {
    // Given a chart of 3 days from 83 kg on the 26th to 82 kg today, the 28th, with toast logged on
    // the 26th and a curry twice today
    const stores = await afterSetup(REVIEW);
    await stores.weighIns.save({ day: '2026-11-26', kg: 83 });
    const entries = new InMemoryEntryStore();
    await entries.add(estimatedEntry({ label: 'Toast', calories: 200 }, '2026-11-26'));
    await entries.add(estimatedEntry({ label: 'Curry', calories: 600 }, '2026-11-28'));
    await entries.add(estimatedEntry({ label: 'Curry', calories: 300 }, '2026-11-28'));

    // When the user opens Progress
    await openProgress({ ...stores, entries });

    // Then two of its three days are logged
    expect(await screen.findByText('2 of 3 days logged')).toBeOnTheScreen();
  });

  it('keys its bars as Calories and its dashed line as Budget, to a user who counts calories', async () => {
    // Given 83 kg on the 26th and 82 kg today, the 28th, for a user who counts calories
    const stores = await afterSetup(REVIEW);
    await stores.weighIns.save({ day: '2026-11-26', kg: 83 });

    // When the user opens Progress
    await openProgress(stores);

    // Then the key names both beside Trend
    expect(await screen.findByText('Calories')).toBeOnTheScreen();
    expect(screen.getByText('Budget')).toBeOnTheScreen();
  });

  it('claims no day not logged when the entries cannot be read', async () => {
    // Given 83 kg on the 26th and 82 kg today, the 28th, for a user who counts calories, and entries
    // that cannot be read
    const stores = await afterSetup(REVIEW);
    await stores.weighIns.save({ day: '2026-11-26', kg: 83 });
    const entries = new InMemoryEntryStore();
    entries.unreadable = true;

    // When the user opens Progress
    await openProgress({ ...stores, entries });

    // Then the readout ends at the trend, claiming nothing of today's Calories, and no days logged
    expect(
      await screen.findByText(`Sat 28 Nov · 82.0${nbsp}kg · trend 82.8${nbsp}kg`, {
        normalizer: (text) => text,
      }),
    ).toBeOnTheScreen();
    expect(screen.queryByText(/of 3 days logged$/)).not.toBeOnTheScreen();
  });

  it('reads today’s Planned Weight last, with a Goal running', async () => {
    // Given 83 kg on the 26th and 82 kg today, the 28th, and a Goal set on the 26th from 84 kg down to
    // 75 kg at 0.7 kg a week
    const stores = await afterSetup(REVIEW);
    await stores.weighIns.save({ day: '2026-11-26', kg: 83 });
    const goals = new InMemoryGoalStore();
    await goals.save(RUNNING_GOAL);

    // When the user opens Progress
    await openProgress({ ...stores, goals });

    // Then the readout ends with the plan two days on, 84 − 0.7 × 2 ÷ 7 = 83.8 kg
    expect(
      await screen.findByText(
        `Sat 28 Nov · 82.0${nbsp}kg · trend 82.8${nbsp}kg · not logged · plan 83.8${nbsp}kg`,
        { normalizer: (text) => text },
      ),
    ).toBeOnTheScreen();
  });

  it('keys its dashed plan as Plan, with a Goal running', async () => {
    // Given 83 kg on the 26th and 82 kg today, the 28th, and a Goal set on the 26th
    const stores = await afterSetup(REVIEW);
    await stores.weighIns.save({ day: '2026-11-26', kg: 83 });
    const goals = new InMemoryGoalStore();
    await goals.save(RUNNING_GOAL);

    // When the user opens Progress
    await openProgress({ ...stores, goals });

    // Then the key names the plan beside Trend
    expect(await screen.findByText('Plan')).toBeOnTheScreen();
  });

  it('reads no plan and keys none in Maintenance Mode', async () => {
    // Given 83 kg on the 26th and 82 kg today, the 28th, and a Goal set on the 26th, reached today and
    // ended: Maintenance Mode
    const stores = await afterSetup(REVIEW);
    await stores.weighIns.save({ day: '2026-11-26', kg: 83 });
    const goals = new InMemoryGoalStore();
    await goals.save({ ...RUNNING_GOAL, targetKg: 82 });
    await goals.markReached('2026-11-28');
    await goals.end();

    // When the user opens Progress
    await openProgress({ ...stores, goals });

    // Then the readout ends at today's Calories, with no plan, and the key has no Plan
    expect(
      await screen.findByText(`Sat 28 Nov · 82.0${nbsp}kg · trend 82.8${nbsp}kg · not logged`, {
        normalizer: (text) => text,
      }),
    ).toBeOnTheScreen();
    expect(screen.queryByText('Plan')).not.toBeOnTheScreen();
  });

  it('claims no plan when the Goal cannot be read', async () => {
    // Given 83 kg on the 26th and 82 kg today, the 28th, and a Goal store that cannot be read
    const stores = await afterSetup(REVIEW);
    await stores.weighIns.save({ day: '2026-11-26', kg: 83 });
    const goals = new InMemoryGoalStore();
    goals.unreadable = true;

    // When the user opens Progress
    await openProgress({ ...stores, goals });

    // Then the readout ends at today's Calories, with no plan, and the key has no Plan
    expect(
      await screen.findByText(`Sat 28 Nov · 82.0${nbsp}kg · trend 82.8${nbsp}kg · not logged`, {
        normalizer: (text) => text,
      }),
    ).toBeOnTheScreen();
    expect(screen.queryByText('Plan')).not.toBeOnTheScreen();
  });

  it('reads the start weight as today’s plan, with a Goal set today', async () => {
    // Given 83 kg on the 26th and 82 kg today, the 28th, and a Goal set today from the trend, 82.8 kg,
    // down to 75 kg at 0.7 kg a week
    const stores = await afterSetup(REVIEW);
    await stores.weighIns.save({ day: '2026-11-26', kg: 83 });
    const goals = new InMemoryGoalStore();
    await goals.save({ ...RUNNING_GOAL, setOn: '2026-11-28', startKg: 82.8 });

    // When the user opens Progress
    await openProgress({ ...stores, goals });

    // Then the readout ends with the plan on the day it was set, its start: 82.8 kg
    expect(
      await screen.findByText(
        `Sat 28 Nov · 82.0${nbsp}kg · trend 82.8${nbsp}kg · not logged · plan 82.8${nbsp}kg`,
        { normalizer: (text) => text },
      ),
    ).toBeOnTheScreen();
  });

  it('keys no Plan for a Goal set today, whose one day draws no line', async () => {
    // Given 83 kg on the 26th and 82 kg today, the 28th, and a Goal set today from the trend, 82.8 kg
    const stores = await afterSetup(REVIEW);
    await stores.weighIns.save({ day: '2026-11-26', kg: 83 });
    const goals = new InMemoryGoalStore();
    await goals.save({ ...RUNNING_GOAL, setOn: '2026-11-28', startKg: 82.8 });

    // When the user opens Progress
    await openProgress({ ...stores, goals });

    // Then the key names Trend and no Plan, as the chart draws no plan line
    expect(await screen.findByText('Trend')).toBeOnTheScreen();
    expect(screen.queryByText('Plan')).not.toBeOnTheScreen();
  });

  it('keys Plan for a Goal set yesterday, whose two days are a line', async () => {
    // Given 83 kg on the 26th and 82 kg today, the 28th, and a Goal set yesterday, the 27th
    const stores = await afterSetup(REVIEW);
    await stores.weighIns.save({ day: '2026-11-26', kg: 83 });
    const goals = new InMemoryGoalStore();
    await goals.save({ ...RUNNING_GOAL, setOn: '2026-11-27' });

    // When the user opens Progress
    await openProgress({ ...stores, goals });

    // Then the key names the plan, its two days being a line
    expect(await screen.findByText('Plan')).toBeOnTheScreen();
  });
});

describe('Progress’s History row', () => {
  it('shows History once there is a review', async () => {
    // Given Setup complete, with its first review
    const stores = await afterSetup(REVIEW);

    // When the user opens Progress
    await openProgress(stores);

    // Then a History row stands on the page
    expect(await screen.findByText('History')).toBeOnTheScreen();
  });

  it('opens the History page when its row is pressed', async () => {
    // Given Progress after Setup, with its first review
    await openProgress(await afterSetup(REVIEW));

    // When the user presses the History row
    await userEvent.press(await screen.findByRole('button', { name: /^History/ }));

    // Then the History page opens
    expect(screen).toHavePathname('/history');
  });
});

/** *Food 1* at 100 kcal up to *Food <count>* at <count> × 100, all estimated on the day. */
const foodsEstimatedToday = async (count: number) => {
  const entries = new InMemoryEntryStore();
  for (let n = 1; n <= count; n++) {
    await entries.add(estimatedEntry({ label: `Food ${n}`, calories: n * 100 }, '2026-11-28'));
  }
  return entries;
};

describe('Progress’s What you’re eating', () => {
  it('shows What you’re eating to a user who counts calories', async () => {
    // Given Setup complete for a user who counts calories, with its first review
    const stores = await afterSetup(REVIEW);

    // When the user opens Progress
    await openProgress(stores);

    // Then What you're eating stands on the page
    expect(await screen.findByRole('header', { name: 'What you’re eating' })).toBeOnTheScreen();
  });

  it('shows What you’re eating to a profile stored as weight only, as every user counts calories', async () => {
    // Given Setup complete with its first review, and a profile the phone's store holds as weight
    // only
    const stores = await afterSetup(REVIEW);
    const storedProfile = await storedAsWeightOnly();

    // When the user opens Progress
    await openProgress({ ...stores, storedProfile });

    // Then What you're eating stands above the ledger, where a weight-only user once had the
    // ledger alone (CONTEXT.md, *Profile*)
    expect(await screen.findByRole('header', { name: 'What you’re eating' })).toBeOnTheScreen();
    expect(screen.getByText('28 Nov 2026')).toBeOnTheScreen();
  });

  it('opens on Last 7 days', async () => {
    // Given Setup complete for a user who counts calories
    // When the user opens Progress
    await openProgress(await afterSetup(REVIEW));

    // Then Last 7 days is the window chosen
    expect(
      await screen.findByRole('radio', { name: 'Last 7 days', checked: true }),
    ).toBeOnTheScreen();
  });

  it('names what was eaten', async () => {
    // Given Setup complete, and a curry estimated today
    const entries = new InMemoryEntryStore();
    await entries.add(estimatedEntry({ label: 'Curry', calories: 600 }, '2026-11-28'));

    // When the user opens Progress
    await openProgress({ ...(await afterSetup(REVIEW)), entries });

    // Then the curry is named under What you're eating, and Nothing logged yet is not
    expect(await screen.findByText('Curry')).toBeOnTheScreen();
    expect(screen.queryByText('Nothing logged yet')).not.toBeOnTheScreen();
  });

  it('is heard as one row a share, its protein in grams of protein as every row says it', async () => {
    // Given a curry estimated today at 600 kcal with 30 g of protein
    const entries = new InMemoryEntryStore();
    await entries.add(estimatedEntry({ label: 'Curry', calories: 600, protein: 30 }, '2026-11-28'));

    // When the user opens Progress
    await openProgress({ ...(await afterSetup(REVIEW)), entries });

    // Then the row is heard as its name, the whole of what was eaten, its kcal and its protein
    expect(
      await screen.findByLabelText(
        'Curry, 100 percent, 600 calories, 30 grams of protein, estimate',
      ),
    ).toBeOnTheScreen();
  });

  it('names a share in sentence case, as every row names it', async () => {
    // Given an estimate typed *rolled OATS* today
    const entries = new InMemoryEntryStore();
    await entries.add(estimatedEntry({ label: 'rolled OATS', calories: 300 }, '2026-11-28'));

    // When the user opens Progress
    await openProgress({ ...(await afterSetup(REVIEW)), entries });

    // Then it is shown and heard as *Rolled oats*, as Today's row names it
    expect(await screen.findByText('Rolled oats')).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Rolled oats, 100 percent/)).toBeOnTheScreen();
  });

  it('hears a share whose protein is not stated without its protein', async () => {
    // Given toast estimated today at 200 kcal, stating no protein
    const entries = new InMemoryEntryStore();
    await entries.add(estimatedEntry({ label: 'Toast', calories: 200 }, '2026-11-28'));

    // When the user opens Progress
    await openProgress({ ...(await afterSetup(REVIEW)), entries });

    // Then the toast is heard as its share and kcal, its protein left out as it is shown
    expect(
      await screen.findByLabelText('Toast, 100 percent, 200 calories, estimate'),
    ).toBeOnTheScreen();
  });

  it('gives each share its percent of the Calories eaten, its kcal, and its protein only where stated', async () => {
    // Given a curry estimated today at 600 kcal with 30 g of protein, and toast at 200 kcal with none
    const entries = new InMemoryEntryStore();
    await entries.add(estimatedEntry({ label: 'Curry', calories: 600, protein: 30 }, '2026-11-28'));
    await entries.add(estimatedEntry({ label: 'Toast', calories: 200 }, '2026-11-28'));
    const nbsp = String.fromCharCode(0xa0);

    // When the user opens Progress
    await openProgress({ ...(await afterSetup(REVIEW)), entries });

    // Then the curry is 600 ÷ 800 = 75%, with its protein, and the toast 25%, with none
    const curry = within(await screen.findByLabelText(/^Curry,/));
    expect(curry.getByText('75%')).toBeOnTheScreen();
    expect(
      curry.getByText(`600${nbsp}kcal · 30${nbsp}g protein · estimate`, {
        normalizer: (text) => text,
      }),
    ).toBeOnTheScreen();
    const toast = within(screen.getByLabelText(/^Toast,/));
    expect(toast.getByText('25%')).toBeOnTheScreen();
    expect(
      toast.getByText(`200${nbsp}kcal · estimate`, { normalizer: (text) => text }),
    ).toBeOnTheScreen();
  });

  it('says how many of the last 7 days are logged', async () => {
    // Given toast estimated on the 22nd, the window's first day, and a curry twice today
    const entries = new InMemoryEntryStore();
    await entries.add(estimatedEntry({ label: 'Toast', calories: 200 }, '2026-11-22'));
    await entries.add(estimatedEntry({ label: 'Curry', calories: 600 }, '2026-11-28'));
    await entries.add(estimatedEntry({ label: 'Curry', calories: 300 }, '2026-11-28'));

    // When the user opens Progress
    await openProgress({ ...(await afterSetup(REVIEW)), entries });

    // Then two of the seven days are logged
    expect(await screen.findByText('2 of 7 days logged')).toBeOnTheScreen();
  });

  it('covers today alone once Today is chosen', async () => {
    // Given toast estimated yesterday and a curry today, both shown over the last 7 days
    const entries = new InMemoryEntryStore();
    await entries.add(estimatedEntry({ label: 'Toast', calories: 200 }, '2026-11-27'));
    await entries.add(estimatedEntry({ label: 'Curry', calories: 600 }, '2026-11-28'));
    await openProgress({ ...(await afterSetup(REVIEW)), entries });
    expect(await screen.findByText('Toast')).toBeOnTheScreen();

    // When the user chooses Today
    await userEvent.press(screen.getByRole('radio', { name: 'Today' }));

    // Then the curry is there, and yesterday's toast is not
    expect(await screen.findByText('Curry')).toBeOnTheScreen();
    expect(screen.queryByText('Toast')).not.toBeOnTheScreen();
  });

  it('says no days logged over Today', async () => {
    // Given a curry estimated today, and the last 7 days' line shown
    const entries = new InMemoryEntryStore();
    await entries.add(estimatedEntry({ label: 'Curry', calories: 600 }, '2026-11-28'));
    await openProgress({ ...(await afterSetup(REVIEW)), entries });
    expect(await screen.findByText('1 of 7 days logged')).toBeOnTheScreen();

    // When the user chooses Today
    await userEvent.press(screen.getByRole('radio', { name: 'Today' }));

    // Then the curry is there, with no line of days logged
    expect(await screen.findByText('Curry')).toBeOnTheScreen();
    expect(screen.queryByText(/days? logged$/)).not.toBeOnTheScreen();
  });

  it('shows the eight biggest shares and offers the rest', async () => {
    // Given nine things estimated today, *Food 1* at 100 kcal up to *Food 9* at 900
    const entries = await foodsEstimatedToday(9);

    // When the user opens Progress
    await openProgress({ ...(await afterSetup(REVIEW)), entries });

    // Then Food 9 to Food 2 show, Food 1 does not, and Show all 9 is offered
    expect(await screen.findByText('Food 2')).toBeOnTheScreen();
    expect(screen.queryByText('Food 1')).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Show all 9' })).toBeOnTheScreen();
  });

  it('shows eight shares whole, with nothing more to offer', async () => {
    // Given eight things estimated today, *Food 1* at 100 kcal up to *Food 8* at 800
    const entries = await foodsEstimatedToday(8);

    // When the user opens Progress
    await openProgress({ ...(await afterSetup(REVIEW)), entries });

    // Then all eight show, and no Show all is offered
    expect(await screen.findByText('Food 1')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /Show all/ })).not.toBeOnTheScreen();
  });

  it('draws each share’s bar as long as its share of the largest', async () => {
    // Given a curry estimated today at 600 kcal and toast at 200
    const entries = new InMemoryEntryStore();
    await entries.add(estimatedEntry({ label: 'Curry', calories: 600 }, '2026-11-28'));
    await entries.add(estimatedEntry({ label: 'Toast', calories: 200 }, '2026-11-28'));

    // When the user opens Progress
    await openProgress({ ...(await afterSetup(REVIEW)), entries });

    // Then the curry's bar is full, and the toast's a third of it (200 of 600)
    const curry = within(await screen.findByLabelText(/^Curry,/));
    expect(curry.getByRole('progressbar')).toHaveAccessibilityValue({ min: 0, max: 100, now: 100 });
    const toast = within(screen.getByLabelText(/^Toast,/));
    expect(toast.getByRole('progressbar')).toHaveAccessibilityValue({ min: 0, max: 100, now: 33 });
  });

  it('shows every share on Show all, and offers fewer', async () => {
    // Given nine things estimated today, *Food 1* at 100 kcal up to *Food 9* at 900
    const entries = await foodsEstimatedToday(9);
    await openProgress({ ...(await afterSetup(REVIEW)), entries });

    // When the user presses Show all 9
    await userEvent.press(await screen.findByRole('button', { name: 'Show all 9' }));

    // Then Food 1 shows, and Show fewer is offered in its place
    expect(await screen.findByText('Food 1')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Show fewer' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Show all 9' })).not.toBeOnTheScreen();
  });

  it('shows the eight biggest again once the window changes', async () => {
    // Given nine things estimated today, *Food 1* at 100 kcal up to *Food 9* at 900, all shown
    const entries = await foodsEstimatedToday(9);
    await openProgress({ ...(await afterSetup(REVIEW)), entries });
    await userEvent.press(await screen.findByRole('button', { name: 'Show all 9' }));
    expect(await screen.findByText('Food 1')).toBeOnTheScreen();

    // When the user chooses Today
    await userEvent.press(screen.getByRole('radio', { name: 'Today' }));

    // Then Food 1 is folded away again, and Show all 9 is offered
    expect(await screen.findByRole('button', { name: 'Show all 9' })).toBeOnTheScreen();
    expect(screen.queryByText('Food 1')).not.toBeOnTheScreen();
  });

  it('reads Nothing logged yet over a window with no Entries', async () => {
    // Given Setup complete, and nothing logged
    // When the user opens Progress
    await openProgress(await afterSetup(REVIEW));

    // Then What you're eating says nothing is logged
    expect(await screen.findByText('Nothing logged yet')).toBeOnTheScreen();
  });

  it('says what was eaten could not be read, claiming no figure, and reads it again on Retry', async () => {
    // Given a curry estimated today, in entries that cannot be read
    const entries = new InMemoryEntryStore();
    await entries.add(estimatedEntry({ label: 'Curry', calories: 600 }, '2026-11-28'));
    entries.unreadable = true;
    await openProgress({ ...(await afterSetup(REVIEW)), entries });
    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t load what you’ve eaten');
    const nothing = `0${String.fromCharCode(0xa0)}kcal`;
    expect(screen.queryByText(nothing, { normalizer: (text) => text })).not.toBeOnTheScreen();

    // When the entries can be read again, and the user retries
    entries.unreadable = false;
    await userEvent.press(screen.getByRole('button', { name: 'Retry' }));

    // Then the curry is there
    expect(await screen.findByText('Curry')).toBeOnTheScreen();
  });

  it('gives the window’s Calories as its figure, a share’s and the whole in thousands', async () => {
    // Given a curry estimated today at 1200 kcal and toast at 800.4
    const entries = new InMemoryEntryStore();
    await entries.add(estimatedEntry({ label: 'Curry', calories: 1200 }, '2026-11-28'));
    await entries.add(estimatedEntry({ label: 'Toast', calories: 800.4 }, '2026-11-28'));
    const nbsp = String.fromCharCode(0xa0);

    // When the user opens Progress
    await openProgress({ ...(await afterSetup(REVIEW)), entries });

    // Then the card's figure is 2000.4 kcal to the whole, and the curry's 1,200 kcal
    const figure = `2,000${nbsp}kcal`;
    expect(await screen.findByText(figure, { normalizer: (text) => text })).toBeOnTheScreen();
    const curry = within(screen.getByLabelText(/^Curry,/));
    expect(
      curry.getByText(`1,200${nbsp}kcal · estimate`, { normalizer: (text) => text }),
    ).toBeOnTheScreen();
  });
});

describe('Progress’s What you’re eating past midnight', () => {
  it('covers the new day once midnight passes with Progress open', async () => {
    // Given Today chosen ten seconds before midnight on the 28th, and a curry already logged for the 29th
    const entries = new InMemoryEntryStore();
    await entries.add(estimatedEntry({ label: 'Curry', calories: 600 }, '2026-11-29'));
    const clock = new ScriptedClock();
    clock.advance(Date.UTC(2026, 10, 28, 23, 59, 50));
    await openProgress({ ...(await afterSetup(REVIEW)), entries }, clock);
    await userEvent.press(await screen.findByRole('radio', { name: 'Today' }));
    expect(await screen.findByText('Nothing logged yet')).toBeOnTheScreen();

    // When twenty seconds pass, into the 29th
    await act(async () => clock.advance(20_000));

    // Then Today is the 29th, and the curry is there
    expect(await screen.findByText('Curry')).toBeOnTheScreen();
  });
});

describe('Progress’s What you’re eating come back to', () => {
  it('shows what was logged while Progress was left, once it is come back to', async () => {
    // Given Progress open with nothing logged, and the user gone to Today
    const entries = new InMemoryEntryStore();
    await openProgress({ ...(await afterSetup(REVIEW)), entries });
    expect(await screen.findByText('Nothing logged yet')).toBeOnTheScreen();
    await act(() => router.navigate('/'));

    // When a curry is logged today, and the user comes back to Progress
    await entries.add(estimatedEntry({ label: 'Curry', calories: 600 }, '2026-11-28'));
    await act(() => router.navigate('/progress'));

    // Then the curry is there
    expect(await screen.findByText('Curry')).toBeOnTheScreen();
  });
});

describe('Progress’s Your weight come back to', () => {
  it('counts a day logged while Progress was left, once it is come back to', async () => {
    // Given a chart of 3 days from 83 kg on the 26th to 82 kg today, the 28th, nothing logged, and
    // the user gone to Today
    const stores = await afterSetup(REVIEW);
    await stores.weighIns.save({ day: '2026-11-26', kg: 83 });
    const entries = new InMemoryEntryStore();
    await openProgress({ ...stores, entries });
    expect(await screen.findByText('0 of 3 days logged')).toBeOnTheScreen();
    await act(() => router.navigate('/'));

    // When a curry is logged today, and the user comes back to Progress
    await entries.add(estimatedEntry({ label: 'Curry', calories: 600 }, '2026-11-28'));
    await act(() => router.navigate('/progress'));

    // Then today is counted logged, one of the three days
    expect(await screen.findByText('1 of 3 days logged')).toBeOnTheScreen();
  });

  it('draws a Goal set while Progress was left, once it is come back to', async () => {
    // Given 83 kg on the 26th and 82 kg today, the 28th, no Goal, Progress open, and the user gone to
    // Today
    const stores = await afterSetup(REVIEW);
    await stores.weighIns.save({ day: '2026-11-26', kg: 83 });
    const goals = new InMemoryGoalStore();
    await openProgress({ ...stores, goals });
    expect(await screen.findByText('0 of 3 days logged')).toBeOnTheScreen();
    await act(() => router.navigate('/'));

    // When a Goal is set on the 26th from 84 kg down to 75 kg at 0.7 kg a week, and the user comes
    // back to Progress
    await goals.save(RUNNING_GOAL);
    await act(() => router.navigate('/progress'));

    // Then the key names the plan
    expect(await screen.findByText('Plan')).toBeOnTheScreen();
  });
});

describe('Progress’s What you’re eating at 0 kcal', () => {
  it('lists the shares of a window at 0 kcal, with no percent and no bar', async () => {
    // Given water weighed today at 0 kcal, its one Entry
    const entries = new InMemoryEntryStore([
      { id: 1, name: 'Water', macros: { protein: 0, carbohydrate: 0, fat: 0 } },
    ]);
    await entries.add({ day: '2026-11-28', foodId: 1, grams: 250, calories: 0, protein: 0 });

    // When the user opens Progress
    await openProgress({ ...(await afterSetup(REVIEW)), entries });

    // Then water is listed, with no percent of nothing, and no bar
    const water = within(await screen.findByLabelText(/^Water,/));
    expect(water.queryByText(/%$/)).not.toBeOnTheScreen();
    expect(water.queryByRole('progressbar')).not.toBeOnTheScreen();
  });

  it('hears a share of a window at 0 kcal with no percent', async () => {
    // Given water weighed today at 0 kcal, its one Entry
    const entries = new InMemoryEntryStore([
      { id: 1, name: 'Water', macros: { protein: 0, carbohydrate: 0, fat: 0 } },
    ]);
    await entries.add({ day: '2026-11-28', foodId: 1, grams: 250, calories: 0, protein: 0 });

    // When the user opens Progress
    await openProgress({ ...(await afterSetup(REVIEW)), entries });

    // Then water is heard as its kcal and its protein, with no percent of nothing
    expect(await screen.findByLabelText('Water, 0 calories, 0 grams of protein')).toBeOnTheScreen();
  });
});
