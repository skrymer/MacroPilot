import { act, screen, userEvent, within } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { TestProviders } from '@/components/TestProviders';
import { estimatedEntry } from '@/domain/entry';
import type { Review } from '@/domain/review';
import { ScriptedClock } from '@/lifecycle/ScriptedClock';
import { InMemoryEntryStore } from '@/storage/InMemoryEntryStore';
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

/** The no-break space a figure is joined to its unit by. */
const nbsp = String.fromCharCode(0xa0);

/** Opens the app on Progress, over the stores given. */
const openProgress = (
  stores: {
    profile?: InMemoryProfileStore;
    weighIns?: InMemoryWeighInStore;
    reviews?: InMemoryReviewStore;
    entries?: InMemoryEntryStore;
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

    // Then the readout is today's weigh-in and the trend, 83 − (1 − 0.9²) × 1 = 82.81 kg
    expect(
      await screen.findByText(`Sat 28 Nov · 82.0${nbsp}kg · trend 82.8${nbsp}kg`, {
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
      await screen.findByText(`Sat 28 Nov · no weigh-in · trend 82.9${nbsp}kg`, {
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
      await screen.findByText(`Fri 27 Nov · no weigh-in · trend 83.0${nbsp}kg`, {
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
        `Your weight over 3 days. Sat 28 Nov · 82.0${nbsp}kg · trend 82.8${nbsp}kg`,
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
    const today = `Sat 28 Nov · 82.0${nbsp}kg · trend 82.0${nbsp}kg`;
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
    const pressed = `Sun 15 Nov · no weigh-in · trend 90.0${nbsp}kg`;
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
