import { act, screen, userEvent, waitFor, within } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { ScriptedAsk } from '@/components/ScriptedAsk';
import { TestProviders } from '@/components/TestProviders';
import { estimatedEntry } from '@/domain/entry';
import { ScriptedClock } from '@/lifecycle/ScriptedClock';
import { InMemoryEntryStore } from '@/storage/InMemoryEntryStore';
import { InMemoryGoalStore } from '@/storage/InMemoryGoalStore';
import { InMemoryProfileStore } from '@/storage/InMemoryProfileStore';
import { InMemoryReviewStore } from '@/storage/InMemoryReviewStore';
import { InMemoryWeighInStore } from '@/storage/InMemoryWeighInStore';

import LogWeight from '../../log-weight';

// The layout's module whole, so the router reads its unstable_settings as the app's does.
import * as progressLayout from './_layout';
import History from './history';
import Progress from './progress';

/** Noon on 28 November 2026, on a phone in UTC. */
const onTheDay = () => {
  const clock = new ScriptedClock();
  clock.advance(Date.UTC(2026, 10, 28, 12));
  return clock;
};

/** The stores and ports a test hands History; each one left out is TestProviders' quiet default. */
type Given = {
  weighIns?: InMemoryWeighInStore;
  clock?: ScriptedClock;
  ask?: ScriptedAsk;
  entries?: InMemoryEntryStore;
  profile?: InMemoryProfileStore;
  reviews?: InMemoryReviewStore;
};

/** Opens the app on History, over what is given, at noon on the 28th unless another clock is. */
const openHistory = ({ clock = onTheDay(), ...given }: Given = {}) =>
  renderRouter(
    {
      '(progress)/_layout': progressLayout,
      '(progress)/progress': () => null,
      '(progress)/history': History,
      'log-weight': () => null,
    },
    {
      initialUrl: '/history',
      wrapper: ({ children }: { children: ReactNode }) => (
        <TestProviders clock={clock} {...given}>
          {children}
        </TestProviders>
      ),
    },
  );

/**
 * Opens History over 82.4 kg on the 27th and 83.0 kg today, picks the 27th and presses its Delete,
 * the system's question left up; weigh-ins that cannot be written, or slow to, when asked.
 */
const deleteThe27th = async ({ unwritable = false, held = false } = {}) => {
  const weighIns = new InMemoryWeighInStore();
  await weighIns.save({ day: '2026-11-27', kg: 82.4 });
  await weighIns.save({ day: '2026-11-28', kg: 83 });
  weighIns.unwritable = unwritable;
  const release = held ? weighIns.holdWrites() : () => {};
  const ask = new ScriptedAsk();
  await openHistory({ weighIns, ask });
  await userEvent.press(await screen.findByRole('button', { name: 'Fri 27 Nov, weighed' }));
  await userEvent.press(screen.getByRole('button', { name: 'Delete weight on Fri 27 Nov' }));
  return { weighIns, ask, release };
};

/**
 * Opens History over a Goal of 81.95 kg reached on the 28th, by 71.0 kg that day after 82.0 kg on
 * the 27th, and presses the 28th's Delete, the system's question left up; at noon on the 28th
 * unless another clock is given.
 */
const deleteTheReachingWeighIn = async (clock = onTheDay()) => {
  const goals = new InMemoryGoalStore();
  await goals.save({ setOn: '2026-11-01', startKg: 90, targetKg: 81.95, rateKgPerWeek: 0.5 });
  await goals.markReached('2026-11-28');
  const weighIns = new InMemoryWeighInStore();
  await weighIns.save({ day: '2026-11-27', kg: 82 });
  await weighIns.save({ day: '2026-11-28', kg: 71 });
  const ask = new ScriptedAsk();
  await openHistoryOverLogWeight(weighIns, { goals, ask, clock });
  await userEvent.press(await screen.findByRole('button', { name: 'Delete weight on Sat 28 Nov' }));
  return { goals, weighIns, ask };
};

/**
 * Opens the app on History in the Progress tab, the real Progress under it and the real Log weight
 * over it, with the weigh-ins and whatever else given.
 */
const openHistoryOverLogWeight = (
  weighIns = new InMemoryWeighInStore(),
  more: {
    goals?: InMemoryGoalStore;
    profile?: InMemoryProfileStore;
    reviews?: InMemoryReviewStore;
    ask?: ScriptedAsk;
    clock?: ScriptedClock;
  } = {},
) =>
  renderRouter(
    {
      _layout: () => <Stack />,
      '(tabs)/(progress)/_layout': progressLayout,
      '(tabs)/(progress)/progress': Progress,
      '(tabs)/(progress)/history': History,
      'log-weight': LogWeight,
    },
    {
      initialUrl: '/history',
      wrapper: ({ children }: { children: ReactNode }) => (
        <TestProviders weighIns={weighIns} clock={onTheDay()} {...more}>
          {children}
        </TestProviders>
      ),
    },
  );

describe('History', () => {
  it('opens on today’s month', async () => {
    // Given 28 November 2026

    // When the user opens History
    await openHistory();

    // Then the calendar shows November 2026
    expect(await screen.findByText('November 2026')).toBeOnTheScreen();
  });

  it('is titled History', async () => {
    // Given 28 November 2026

    // When the user opens History
    await openHistory();

    // Then its bar says History
    expect(await screen.findByRole('header', { name: 'History' })).toBeOnTheScreen();
  });

  it('opens with today picked', async () => {
    // Given 28 November 2026

    // When the user opens History
    await openHistory();

    // Then Saturday 28 November is the picked day
    expect(await screen.findByRole('button', { name: 'Sat 28 Nov' })).toBeSelected();
  });

  it('lays the month out in weeks that start on Monday', async () => {
    // Given 28 November 2026, a month whose 1st is a Sunday

    // When the user opens History
    await openHistory();

    // Then its first day stands at the week's end, after Monday 26 October, which is not picked
    const days = await screen.findAllByRole('button', { name: /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun) / });
    expect(days[0]).toHaveAccessibleName('Mon 26 Oct');
    expect(days[6]).toHaveAccessibleName('Sun 1 Nov');
    expect(days[0]).not.toBeSelected();
  });

  it('shows each day by its date in the month', async () => {
    // Given 28 November 2026, whose calendar runs from Monday 26 October to Sunday 6 December

    // When the user opens History
    await openHistory();
    await screen.findByText('November 2026');

    // Then 28 stands twice, for 28 October and 28 November, and 1 twice, for 1 November and 1 December
    expect(screen.getAllByText('28')).toHaveLength(2);
    expect(screen.getAllByText('1')).toHaveLength(2);
  });

  it('heads the columns with the weekdays’ letters, Monday first, unread', async () => {
    // Given 28 November 2026

    // When the user opens History
    await openHistory();
    await screen.findByText('November 2026');

    // Then M T W T F S S stand over the columns, hidden from a screen reader, which hears each date
    expect(screen.queryByText('M')).not.toBeOnTheScreen();
    const letters = screen.getAllByText(/^[MTWFS]$/, { includeHiddenElements: true });
    ['M', 'T', 'W', 'T', 'F', 'S', 'S'].forEach((letter, n) =>
      expect(letters[n]).toHaveTextContent(letter, { exact: true }),
    );
  });

  it('marks each weighed day, heard as weighed', async () => {
    // Given a weigh-in on 27 November and none on the 26th
    const weighIns = new InMemoryWeighInStore();
    await weighIns.save({ day: '2026-11-27', kg: 82.4 });

    // When the user opens History
    await openHistory({ weighIns });

    // Then the 27th is heard as weighed, and the 26th as its date alone
    expect(await screen.findByRole('button', { name: 'Fri 27 Nov, weighed' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Thu 26 Nov' })).toBeOnTheScreen();
  });

  it('marks each day with an entry, heard as logged', async () => {
    // Given an estimate on 26 November, and none on the 25th
    const entries = new InMemoryEntryStore();
    await entries.add(estimatedEntry({ label: 'Lunch', calories: 600 }, '2026-11-26'));

    // When the user opens History
    await openHistory({ entries });

    // Then the 26th is heard as logged, and the 25th as its date alone
    expect(await screen.findByRole('button', { name: 'Thu 26 Nov, logged' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Wed 25 Nov' })).toBeOnTheScreen();
  });

  it('lists the picked day’s entries', async () => {
    // Given an estimate, Lunch, on 26 November
    const entries = new InMemoryEntryStore();
    await entries.add(estimatedEntry({ label: 'Lunch', calories: 600 }, '2026-11-26'));

    // When the user picks the 26th on History
    await openHistory({ entries });
    await userEvent.press(await screen.findByRole('button', { name: 'Thu 26 Nov, logged' }));

    // Then its entry is listed
    expect(await screen.findByText('Lunch')).toBeOnTheScreen();
  });

  it('shows each entry as Today does: how it was logged, its protein and its kcal', async () => {
    // Given an estimate, Lunch, 600 kcal with its protein not stated, on 26 November
    const entries = new InMemoryEntryStore();
    await entries.add(estimatedEntry({ label: 'Lunch', calories: 600 }, '2026-11-26'));

    // When the user picks the 26th on History
    await openHistory({ entries });
    await userEvent.press(await screen.findByRole('button', { name: 'Thu 26 Nov, logged' }));

    // Then it reads as an estimate, its protein not stated (never 0 g), about 600 kcal
    expect(await screen.findByText('Estimate, protein not stated')).toBeOnTheScreen();
    expect(screen.getByText('about 600 kcal')).toBeOnTheScreen();
  });

  it('reads a past day short of protein as Protein short, against the review that held it', async () => {
    // Given a review on 23 November, 1840 kcal and a floor of 164 g, and on the 26th Lunch, 1520 kcal
    // and 40 g of protein
    const reviews = new InMemoryReviewStore();
    await reviews.save({
      day: '2026-11-23',
      trendKg: 82,
      maintenanceKcal: 2390,
      budgetKcal: 1840,
      proteinFloorG: 164,
      basis: 'seed',
    });
    const entries = new InMemoryEntryStore();
    await entries.add({ day: '2026-11-26', label: 'Lunch', calories: 1520, protein: 40 });

    // When the user picks the 26th on History, on the 28th
    await openHistory({ entries, reviews });
    await userEvent.press(await screen.findByRole('button', { name: 'Thu 26 Nov, logged' }));

    // Then the day is over, within its budget and short of its floor (CONTEXT.md, *Day's verdict*)
    expect(await screen.findByText('Protein short')).toBeOnTheScreen();
  });

  it('totals a past day against the budget and floor of the review that held it', async () => {
    // Given a review on 23 November, 1840 kcal and a floor of 164 g, and on the 26th Lunch, 1520 kcal
    // and 40 g of protein
    const reviews = new InMemoryReviewStore();
    await reviews.save({
      day: '2026-11-23',
      trendKg: 82,
      maintenanceKcal: 2390,
      budgetKcal: 1840,
      proteinFloorG: 164,
      basis: 'seed',
    });
    const entries = new InMemoryEntryStore();
    await entries.add({ day: '2026-11-26', label: 'Lunch', calories: 1520, protein: 40 });

    // When the user picks the 26th on History
    await openHistory({ entries, reviews });
    await userEvent.press(await screen.findByRole('button', { name: 'Thu 26 Nov, logged' }));

    // Then its calories read of the budget, and its protein of the floor
    expect(
      await screen.findByText('about 1,520 kcal of 1,840 kcal · 40 g protein of 164 g'),
    ).toBeOnTheScreen();
  });

  it('reads the picked day as over once midnight passes with History open', async () => {
    // Given a review on 23 November, 1840 kcal and a floor of 164 g, Lunch on the 28th, 1520 kcal and
    // 40 g of protein, and History open on the 28th at 23:59:50, reading In progress
    const reviews = new InMemoryReviewStore();
    await reviews.save({
      day: '2026-11-23',
      trendKg: 82,
      maintenanceKcal: 2390,
      budgetKcal: 1840,
      proteinFloorG: 164,
      basis: 'seed',
    });
    const entries = new InMemoryEntryStore();
    await entries.add({ day: '2026-11-28', label: 'Lunch', calories: 1520, protein: 40 });
    const clock = new ScriptedClock();
    clock.advance(Date.UTC(2026, 10, 28, 23, 59, 50));
    await openHistory({ clock, entries, reviews });
    await screen.findByText('In progress');

    // When midnight passes, and History looks at the clock again
    await act(async () => clock.advance(20_000));

    // Then the 28th, still picked, is over and short of its floor
    expect(await screen.findByText('Protein short')).toBeOnTheScreen();
  });

  it('heads the picked day’s entries Entries', async () => {
    // Given nothing logged
    // When the user opens History
    await openHistory();

    // Then the day's entries have their heading
    expect(await screen.findByRole('header', { name: 'Entries' })).toBeOnTheScreen();
  });

  it('lists the picked day’s entries oldest first', async () => {
    // Given on 26 November Breakfast logged, then Dinner
    const entries = new InMemoryEntryStore();
    await entries.add(estimatedEntry({ label: 'Breakfast', calories: 450 }, '2026-11-26'));
    await entries.add(estimatedEntry({ label: 'Dinner', calories: 800 }, '2026-11-26'));

    // When the user picks the 26th on History
    await openHistory({ entries });
    await userEvent.press(await screen.findByRole('button', { name: 'Thu 26 Nov, logged' }));

    // Then Breakfast stands above Dinner
    await screen.findByText('Dinner');
    expect(
      screen.getAllByText(/^(Breakfast|Dinner)$/).map((name) => name.children.join('')),
    ).toEqual(['Breakfast', 'Dinner']);
  });

  it('says the picked day’s entries could not be read, claiming none', async () => {
    // Given entries that cannot be read
    const entries = new InMemoryEntryStore();
    entries.unreadable = true;

    // When the user opens History
    await openHistory({ entries });

    // Then it says so, and no total stands in for them
    expect(await screen.findByText('Couldn’t load your entries')).toBeOnTheScreen();
    expect(screen.queryByText(/kcal/)).not.toBeOnTheScreen();
  });

  it('says the targets could not be read, never a day before the first review', async () => {
    // Given Lunch on 26 November, 1520 kcal, and reviews that cannot be read
    const reviews = new InMemoryReviewStore();
    reviews.unreadable = true;
    const entries = new InMemoryEntryStore();
    await entries.add({ day: '2026-11-26', label: 'Lunch', calories: 1520, protein: 40 });

    // When the user picks the 26th on History
    await openHistory({ entries, reviews });
    await userEvent.press(await screen.findByRole('button', { name: 'Thu 26 Nov, logged' }));

    // Then it says so, and no total stands as if the day were held to nothing
    expect(await screen.findByText('Couldn’t load your targets')).toBeOnTheScreen();
    expect(screen.queryByText(/1,520/)).not.toBeOnTheScreen();
  });

  it('reads the targets again on Retry, and totals the day against them', async () => {
    // Given a review on 23 November, 1840 kcal and a floor of 164 g, in reviews that cannot be read,
    // and on the 26th Lunch, 1520 kcal and 40 g, picked on History
    const reviews = new InMemoryReviewStore();
    await reviews.save({
      day: '2026-11-23',
      trendKg: 82,
      maintenanceKcal: 2390,
      budgetKcal: 1840,
      proteinFloorG: 164,
      basis: 'seed',
    });
    reviews.unreadable = true;
    const entries = new InMemoryEntryStore();
    await entries.add({ day: '2026-11-26', label: 'Lunch', calories: 1520, protein: 40 });
    await openHistory({ entries, reviews });
    await userEvent.press(await screen.findByRole('button', { name: 'Thu 26 Nov, logged' }));
    await screen.findByText('Couldn’t load your targets');

    // When the reviews can be read again, and the user retries
    reviews.unreadable = false;
    await userEvent.press(screen.getByRole('button', { name: 'Retry' }));

    // Then the day reads of its budget and floor
    expect(
      await screen.findByText('about 1,520 kcal of 1,840 kcal · 40 g protein of 164 g'),
    ).toBeOnTheScreen();
  });

  it('shows the picked day’s entries only once the targets are read, never first as held to none', async () => {
    // Given a review on 23 November, 1840 kcal and a floor of 164 g, whose read is slow, and on the
    // 26th Lunch, 1520 kcal and 40 g
    const reviews = new InMemoryReviewStore();
    await reviews.save({
      day: '2026-11-23',
      trendKg: 82,
      maintenanceKcal: 2390,
      budgetKcal: 1840,
      proteinFloorG: 164,
      basis: 'seed',
    });
    const release = reviews.holdReads();
    const entries = new InMemoryEntryStore();
    await entries.add({ day: '2026-11-26', label: 'Lunch', calories: 1520, protein: 40 });

    // When the user picks the 26th on History before the reviews are read
    await openHistory({ entries, reviews });
    await userEvent.press(await screen.findByRole('button', { name: 'Thu 26 Nov, logged' }));
    await act(async () => {});

    // Then nothing of the day shows; once they are read, it reads of its budget and floor
    expect(screen.queryByText('Lunch')).not.toBeOnTheScreen();
    release();
    expect(
      await screen.findByText('about 1,520 kcal of 1,840 kcal · 40 g protein of 164 g'),
    ).toBeOnTheScreen();
  });

  it('reads the entries again on Retry, and lists the day’s entry', async () => {
    // Given Lunch today, in entries that cannot be read, on History
    const entries = new InMemoryEntryStore();
    await entries.add(estimatedEntry({ label: 'Lunch', calories: 600 }, '2026-11-28'));
    entries.unreadable = true;
    await openHistory({ entries });
    await screen.findByText('Couldn’t load your entries');

    // When the entries can be read again, and the user retries
    entries.unreadable = false;
    await userEvent.press(screen.getByRole('button', { name: 'Retry' }));

    // Then today's Lunch is listed
    expect(await screen.findByText('Lunch')).toBeOnTheScreen();
  });

  it('lists tomorrow’s planned entries', async () => {
    // Given Breakfast planned for tomorrow, 29 November
    const entries = new InMemoryEntryStore();
    await entries.add(estimatedEntry({ label: 'Breakfast', calories: 450 }, '2026-11-29'));

    // When the user picks tomorrow on History, on the 28th
    await openHistory({ entries });
    await userEvent.press(await screen.findByRole('button', { name: 'Sun 29 Nov, logged' }));

    // Then it is listed
    expect(await screen.findByText('Breakfast')).toBeOnTheScreen();
  });

  it('reads today short of protein as In progress, as Today does', async () => {
    // Given a review on 23 November, 1840 kcal and a floor of 164 g, and today, the 28th, Lunch,
    // 1520 kcal and 40 g of protein
    const reviews = new InMemoryReviewStore();
    await reviews.save({
      day: '2026-11-23',
      trendKg: 82,
      maintenanceKcal: 2390,
      budgetKcal: 1840,
      proteinFloorG: 164,
      basis: 'seed',
    });
    const entries = new InMemoryEntryStore();
    await entries.add({ day: '2026-11-28', label: 'Lunch', calories: 1520, protein: 40 });

    // When the user opens History, on today
    await openHistory({ entries, reviews });

    // Then the day is still going (CONTEXT.md, *Day's verdict*)
    expect(await screen.findByText('In progress')).toBeOnTheScreen();
    expect(screen.queryByText('Protein short')).not.toBeOnTheScreen();
  });

  it('reads a past day with no entries as Nothing logged', async () => {
    // Given a review on 23 November, and nothing logged on the 26th
    const reviews = new InMemoryReviewStore();
    await reviews.save({
      day: '2026-11-23',
      trendKg: 82,
      maintenanceKcal: 2390,
      budgetKcal: 1840,
      proteinFloorG: 164,
      basis: 'seed',
    });

    // When the user picks the 26th on History, on the 28th
    await openHistory({ reviews });
    await userEvent.press(await screen.findByRole('button', { name: 'Thu 26 Nov' }));

    // Then the day is over with nothing in it (CONTEXT.md, *Day's verdict*)
    expect(await screen.findByText('Nothing logged')).toBeOnTheScreen();
    expect(screen.queryByText('Nothing logged yet')).not.toBeOnTheScreen();
  });

  it('totals a day before the first review with no budget, floor or verdict', async () => {
    // Given no review yet, and on the 26th Lunch, 1520 kcal and 40 g of protein
    const entries = new InMemoryEntryStore();
    await entries.add({ day: '2026-11-26', label: 'Lunch', calories: 1520, protein: 40 });

    // When the user picks the 26th on History
    await openHistory({ entries });
    await userEvent.press(await screen.findByRole('button', { name: 'Thu 26 Nov, logged' }));

    // Then its totals stand alone, and no verdict is given (CONTEXT.md: none before Setup)
    expect(await screen.findByText('about 1,520 kcal · 40 g protein')).toBeOnTheScreen();
    expect(screen.queryByText('Protein short')).not.toBeOnTheScreen();
  });

  it('totals protein nobody stated as not stated, never 0 g', async () => {
    // Given a review on 23 November, 1840 kcal and a floor of 164 g, and on the 26th a Snack, 210 kcal,
    // its protein not stated
    const reviews = new InMemoryReviewStore();
    await reviews.save({
      day: '2026-11-23',
      trendKg: 82,
      maintenanceKcal: 2390,
      budgetKcal: 1840,
      proteinFloorG: 164,
      basis: 'seed',
    });
    const entries = new InMemoryEntryStore();
    await entries.add({ day: '2026-11-26', label: 'Snack', calories: 210 });

    // When the user picks the 26th on History
    await openHistory({ entries, reviews });
    await userEvent.press(await screen.findByRole('button', { name: 'Thu 26 Nov, logged' }));

    // Then its protein is not stated
    expect(
      await screen.findByText('about 210 kcal of 1,840 kcal · protein not stated'),
    ).toBeOnTheScreen();
  });

  it('totals protein as at least what is stated when an entry left it out', async () => {
    // Given a review on 23 November, 1840 kcal and a floor of 164 g, and on the 26th Lunch, 1520 kcal
    // and 40 g, and a Snack, 210 kcal, its protein not stated
    const reviews = new InMemoryReviewStore();
    await reviews.save({
      day: '2026-11-23',
      trendKg: 82,
      maintenanceKcal: 2390,
      budgetKcal: 1840,
      proteinFloorG: 164,
      basis: 'seed',
    });
    const entries = new InMemoryEntryStore();
    await entries.add({ day: '2026-11-26', label: 'Lunch', calories: 1520, protein: 40 });
    await entries.add({ day: '2026-11-26', label: 'Snack', calories: 210 });

    // When the user picks the 26th on History
    await openHistory({ entries, reviews });
    await userEvent.press(await screen.findByRole('button', { name: 'Thu 26 Nov, logged' }));

    // Then its protein is at least the 40 g stated
    expect(
      await screen.findByText('about 1,730 kcal of 1,840 kcal · at least 40 g protein of 164 g'),
    ).toBeOnTheScreen();
  });

  it('offers no action on a listed entry, which is changed on Today alone', async () => {
    // Given an estimate, Lunch, on 26 November
    const entries = new InMemoryEntryStore();
    await entries.add(estimatedEntry({ label: 'Lunch', calories: 600 }, '2026-11-26'));

    // When the user picks the 26th on History
    await openHistory({ entries });
    await userEvent.press(await screen.findByRole('button', { name: 'Thu 26 Nov, logged' }));
    await screen.findByText('Lunch');

    // Then the entry is no button: nothing on History corrects or deletes it (CONTEXT.md, *Entry*)
    expect(screen.queryByRole('button', { name: /^Lunch/ })).not.toBeOnTheScreen();
  });

  it('goes back a month on Previous month', async () => {
    // Given History open on November 2026
    await openHistory();
    await screen.findByText('November 2026');

    // When the user presses Previous month
    await userEvent.press(screen.getByRole('button', { name: 'Previous month' }));

    // Then the calendar shows October 2026, from Monday 28 September
    expect(await screen.findByText('October 2026')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Mon 28 Sept' })).toBeOnTheScreen();
  });

  it('marks the days logged in a month paged back to', async () => {
    // Given an estimate on 20 October, on History in November
    const entries = new InMemoryEntryStore();
    await entries.add(estimatedEntry({ label: 'Lunch', calories: 600 }, '2026-10-20'));
    await openHistory({ entries });
    await screen.findByText('November 2026');

    // When the user presses Previous month
    await userEvent.press(screen.getByRole('button', { name: 'Previous month' }));

    // Then October's 20th is heard as logged
    expect(await screen.findByRole('button', { name: 'Tue 20 Oct, logged' })).toBeOnTheScreen();
  });

  it('goes forward a month on Next month, back to today’s', async () => {
    // Given History moved back to October 2026
    await openHistory();
    await userEvent.press(await screen.findByRole('button', { name: 'Previous month' }));
    await screen.findByText('October 2026');

    // When the user presses Next month
    await userEvent.press(screen.getByRole('button', { name: 'Next month' }));

    // Then the calendar shows November 2026 again
    expect(await screen.findByText('November 2026')).toBeOnTheScreen();
  });

  it('offers no Next month past tomorrow’s month', async () => {
    // Given 28 November 2026, whose tomorrow is in November too

    // When the user opens History
    await openHistory();
    await screen.findByText('November 2026');

    // Then there is no month ahead to go to
    expect(screen.queryByRole('button', { name: 'Next month' })).not.toBeOnTheScreen();
  });

  it('offers the month heading as a button to choose a month', async () => {
    // Given 28 November 2026

    // When the user opens History
    await openHistory();

    // Then the heading is a button heard as November 2026, choose a month
    expect(
      await screen.findByRole('button', { name: 'November 2026, choose a month' }),
    ).toBeOnTheScreen();
  });

  it('shows the months in the calendar’s place when the heading is pressed', async () => {
    // Given History open on November 2026
    await openHistory();

    // When the user presses the month heading
    await userEvent.press(
      await screen.findByRole('button', { name: 'November 2026, choose a month' }),
    );

    // Then January 2026 can be chosen, and the days are gone
    expect(screen.getByRole('button', { name: 'January 2026' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Sat 28 Nov' })).not.toBeOnTheScreen();
  });

  it('shows the month chosen, its day picked kept', async () => {
    // Given History open on November 2026, today the 28th picked, the months shown
    await openHistory();
    await userEvent.press(
      await screen.findByRole('button', { name: 'November 2026, choose a month' }),
    );

    // When the user chooses October 2026
    await userEvent.press(screen.getByRole('button', { name: 'October 2026' }));

    // Then October's calendar shows, from Monday 28 September, and today is still the day shown
    expect(await screen.findByRole('button', { name: 'Mon 28 Sept' })).toBeOnTheScreen();
    expect(screen.getByText('October 2026')).toBeOnTheScreen();
    expect(screen.getByText('Today')).toBeOnTheScreen();
  });

  it('shows a month chosen in the year before, its day picked kept', async () => {
    // Given History open on November 2026, today the 28th picked, the months shown at 2025
    await openHistory();
    await userEvent.press(
      await screen.findByRole('button', { name: 'November 2026, choose a month' }),
    );
    await userEvent.press(screen.getByRole('button', { name: 'Previous year' }));

    // When the user chooses January 2025
    await userEvent.press(screen.getByRole('button', { name: 'January 2025' }));

    // Then January 2025's calendar shows, from Monday 30 December 2024 (1 January 2025 is a
    // Wednesday), and today is still the day shown
    expect(await screen.findByRole('button', { name: 'Mon 30 Dec' })).toBeOnTheScreen();
    expect(screen.getByText('January 2025')).toBeOnTheScreen();
    expect(screen.getByText('Today')).toBeOnTheScreen();
  });

  it('closes the months on the heading pressed again, the calendar unchanged', async () => {
    // Given History open on November 2026, the months shown
    await openHistory();
    const heading = await screen.findByRole('button', { name: 'November 2026, choose a month' });
    await userEvent.press(heading);

    // When the user presses the heading again
    await userEvent.press(screen.getByRole('button', { name: 'November 2026, choose a month' }));

    // Then November's days are back, and the months are gone
    expect(await screen.findByRole('button', { name: 'Sat 28 Nov' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'January 2026' })).not.toBeOnTheScreen();
  });

  it('shows the year before’s months on Previous year', async () => {
    // Given History open on November 2026, the months shown
    await openHistory();
    await userEvent.press(
      await screen.findByRole('button', { name: 'November 2026, choose a month' }),
    );

    // When the user presses Previous year
    await userEvent.press(screen.getByRole('button', { name: 'Previous year' }));

    // Then the months are 2025's
    expect(screen.getByRole('button', { name: 'January 2025' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'January 2026' })).not.toBeOnTheScreen();
  });

  it('offers every month of the year before, its December included', async () => {
    // Given History open on November 2026, tomorrow the 29th, the months shown
    await openHistory();
    await userEvent.press(
      await screen.findByRole('button', { name: 'November 2026, choose a month' }),
    );

    // When the user presses Previous year
    await userEvent.press(screen.getByRole('button', { name: 'Previous year' }));

    // Then December 2025, before tomorrow's month though later in its year, can be chosen
    expect(screen.getByRole('button', { name: 'December 2025' })).toBeEnabled();
  });

  it('comes back a year on Next year', async () => {
    // Given History open on November 2026, the months shown at 2025
    await openHistory();
    await userEvent.press(
      await screen.findByRole('button', { name: 'November 2026, choose a month' }),
    );
    await userEvent.press(screen.getByRole('button', { name: 'Previous year' }));

    // When the user presses Next year
    await userEvent.press(screen.getByRole('button', { name: 'Next year' }));

    // Then the months are 2026's again
    expect(screen.getByRole('button', { name: 'January 2026' })).toBeOnTheScreen();
  });

  it('offers no Next year in the year holding tomorrow', async () => {
    // Given 28 November 2026, whose tomorrow is in 2026

    // When the user opens the months
    await openHistory();
    await userEvent.press(
      await screen.findByRole('button', { name: 'November 2026, choose a month' }),
    );

    // Then there is no year ahead to go to
    expect(screen.queryByRole('button', { name: 'Next year' })).not.toBeOnTheScreen();
  });

  it('holds the months after tomorrow’s out of reach', async () => {
    // Given 28 November 2026, whose tomorrow is in November

    // When the user opens the months
    await openHistory();
    await userEvent.press(
      await screen.findByRole('button', { name: 'November 2026, choose a month' }),
    );

    // Then November can be chosen, and December cannot
    expect(screen.getByRole('button', { name: 'November 2026' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'December 2026' })).toBeDisabled();
  });

  it('marks the month shown among the months', async () => {
    // Given History open on November 2026

    // When the user opens the months
    await openHistory();
    await userEvent.press(
      await screen.findByRole('button', { name: 'November 2026, choose a month' }),
    );

    // Then November is the one selected, and October is not
    expect(screen.getByRole('button', { name: 'November 2026' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'October 2026' })).not.toBeSelected();
  });

  it('shows each month by its short name, and says it in full', async () => {
    // Given History open on November 2026

    // When the user opens the months
    await openHistory();
    await userEvent.press(
      await screen.findByRole('button', { name: 'November 2026, choose a month' }),
    );

    // Then September reads Sept, heard as September 2026
    const september = screen.getByRole('button', { name: 'September 2026' });
    expect(within(september).getByText('Sept')).toBeOnTheScreen();
  });

  it('leads on to January on the last day of the year', async () => {
    // Given 31 December 2026, whose tomorrow is 1 January 2027
    const clock = new ScriptedClock();
    clock.advance(Date.UTC(2026, 11, 31, 12));
    await openHistory({ clock });
    await userEvent.press(
      await screen.findByRole('button', { name: 'December 2026, choose a month' }),
    );

    // When the user presses Next year
    await userEvent.press(screen.getByRole('button', { name: 'Next year' }));

    // Then January 2027 can be chosen, and February 2027 cannot
    expect(screen.getByRole('button', { name: 'January 2027' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'February 2027' })).toBeDisabled();
  });

  it('points the heading’s arrow up while the months are open', async () => {
    // Given History open on November 2026, its heading pointing down
    await openHistory();
    const heading = await screen.findByRole('button', { name: 'November 2026, choose a month' });
    expect(within(heading).getByText('▼')).toBeOnTheScreen();

    // When the user opens the months
    await userEvent.press(heading);

    // Then the heading points up
    const open = screen.getByRole('button', { name: 'November 2026, choose a month' });
    expect(within(open).getByText('▲')).toBeOnTheScreen();
  });

  it('holds the days after tomorrow out of reach', async () => {
    // Given 28 November 2026

    // When the user opens History
    await openHistory();

    // Then tomorrow, the 29th, can be picked, and the 30th cannot
    expect(await screen.findByRole('button', { name: 'Sun 29 Nov' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Mon 30 Nov' })).toBeDisabled();
  });

  it('moves tomorrow on at midnight with History open', async () => {
    // Given History open at 23:59:50 on 28 November 2026, with the 30th out of reach
    const clock = new ScriptedClock();
    clock.advance(Date.UTC(2026, 10, 28, 23, 59, 50));
    await openHistory({ clock });
    expect(await screen.findByRole('button', { name: 'Mon 30 Nov' })).toBeDisabled();

    // When midnight passes, and History looks at the clock again
    await act(async () => clock.advance(20_000));

    // Then the 30th, now tomorrow, can be picked
    await waitFor(() => expect(screen.getByRole('button', { name: 'Mon 30 Nov' })).toBeEnabled());
  });

  it('picks a day pressed', async () => {
    // Given History open on 28 November 2026
    await openHistory();

    // When the user presses the 20th
    await userEvent.press(await screen.findByRole('button', { name: 'Fri 20 Nov' }));

    // Then the 20th is picked, and today no longer is
    expect(screen.getByRole('button', { name: 'Fri 20 Nov' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Sat 28 Nov' })).not.toBeSelected();
  });

  it('heads the picked day’s weight with its name', async () => {
    // Given History open on 28 November 2026, today picked
    await openHistory();
    expect(await screen.findByRole('header', { name: 'Today' })).toBeOnTheScreen();

    // When the user picks the 20th, then tomorrow
    await userEvent.press(screen.getByRole('button', { name: 'Fri 20 Nov' }));
    expect(screen.getByRole('header', { name: 'Fri 20 Nov' })).toBeOnTheScreen();
    await userEvent.press(screen.getByRole('button', { name: 'Sun 29 Nov' }));

    // Then each is headed by its name: Today, its date, Tomorrow
    expect(screen.getByRole('header', { name: 'Tomorrow' })).toBeOnTheScreen();
  });

  it('shows the picked day’s weight', async () => {
    // Given a weigh-in of 82.4 kg on 27 November
    const weighIns = new InMemoryWeighInStore();
    await weighIns.save({ day: '2026-11-27', kg: 82.4 });
    await openHistory({ weighIns });

    // When the user picks the 27th
    await userEvent.press(await screen.findByRole('button', { name: 'Fri 27 Nov, weighed' }));

    // Then its weight reads 82.4 kg
    expect(screen.getByText(/^82\.4\skg$/)).toBeOnTheScreen();
  });

  it('speaks the picked day’s weight in kilograms', async () => {
    // Given a weigh-in of 82.4 kg on 27 November
    const weighIns = new InMemoryWeighInStore();
    await weighIns.save({ day: '2026-11-27', kg: 82.4 });
    await openHistory({ weighIns });

    // When the user picks the 27th
    await userEvent.press(await screen.findByRole('button', { name: 'Fri 27 Nov, weighed' }));

    // Then a screen reader hears 82.4 kilograms, as Today's weight is heard
    expect(screen.getByLabelText('82.4 kilograms')).toBeOnTheScreen();
  });

  it('says the weigh-ins could not be read, never No weight, when they cannot be', async () => {
    // Given weigh-ins that cannot be read
    const weighIns = new InMemoryWeighInStore();
    weighIns.unreadable = true;

    // When the user opens History
    await openHistory({ weighIns });

    // Then it says so, and claims no day unweighed
    expect(await screen.findByText('Couldn’t load your weight')).toBeOnTheScreen();
    expect(screen.queryByText('No weight')).not.toBeOnTheScreen();
  });

  it('reads the weigh-ins again on Retry, and shows the day’s weight', async () => {
    // Given 84 kg today, in weigh-ins that cannot be read, on History
    const weighIns = new InMemoryWeighInStore();
    await weighIns.save({ day: '2026-11-28', kg: 84 });
    weighIns.unreadable = true;
    await openHistory({ weighIns });
    await screen.findByText('Couldn’t load your weight');

    // When the weigh-ins can be read again, and the user retries
    weighIns.unreadable = false;
    await userEvent.press(screen.getByRole('button', { name: 'Retry' }));

    // Then today's 84.0 kg shows
    expect(await screen.findByText(/^84\.0\skg$/)).toBeOnTheScreen();
  });

  it('claims no day unweighed before the weigh-ins are read', async () => {
    // Given weigh-ins slow to read
    const weighIns = new InMemoryWeighInStore();
    weighIns.holdReads();

    // When the user opens History
    await openHistory({ weighIns });
    await screen.findByRole('header', { name: 'History' });

    // Then neither No weight nor Add weight shows while they are read
    expect(screen.queryByText('No weight')).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Add weight' })).not.toBeOnTheScreen();
  });

  it('says No weight on a day not weighed', async () => {
    // Given no weigh-in on 20 November
    await openHistory();

    // When the user picks the 20th
    await userEvent.press(await screen.findByRole('button', { name: 'Fri 20 Nov' }));

    // Then it says No weight
    expect(screen.getByText('No weight')).toBeOnTheScreen();
  });

  it('asks for tomorrow’s weight on the day itself', async () => {
    // Given 28 November 2026
    await openHistory();

    // When the user picks tomorrow, the 29th
    await userEvent.press(await screen.findByRole('button', { name: 'Sun 29 Nov' }));

    // Then it says to weigh in on the day, and offers no weight to add
    expect(screen.getByText('Weigh in on the day itself.')).toBeOnTheScreen();
    expect(screen.queryByText('No weight')).not.toBeOnTheScreen();
  });

  it('opens Log weight for the picked day on Add weight', async () => {
    // Given the 20th picked, with no weigh-in
    await openHistory();
    await userEvent.press(await screen.findByRole('button', { name: 'Fri 20 Nov' }));

    // When the user presses Add weight
    await userEvent.press(screen.getByRole('button', { name: 'Add weight' }));

    // Then Log weight opens for 20 November
    expect(screen).toHavePathname('/log-weight');
    expect(screen).toHaveSearchParams({ day: '2026-11-20' });
  });

  it('opens Log weight for the picked day on Edit', async () => {
    // Given the 27th picked, weighed at 82.4 kg
    const weighIns = new InMemoryWeighInStore();
    await weighIns.save({ day: '2026-11-27', kg: 82.4 });
    await openHistory({ weighIns });
    await userEvent.press(await screen.findByRole('button', { name: 'Fri 27 Nov, weighed' }));

    // When the user presses Edit
    await userEvent.press(screen.getByRole('button', { name: 'Edit weight on Fri 27 Nov' }));

    // Then Log weight opens for 27 November
    expect(screen).toHavePathname('/log-weight');
    expect(screen).toHaveSearchParams({ day: '2026-11-27' });
  });

  it('offers to delete the picked day’s weigh-in while another remains', async () => {
    // Given 82.4 kg on the 27th and 83.0 kg today
    const weighIns = new InMemoryWeighInStore();
    await weighIns.save({ day: '2026-11-27', kg: 82.4 });
    await weighIns.save({ day: '2026-11-28', kg: 83 });
    await openHistory({ weighIns });

    // When the user picks the 27th
    await userEvent.press(await screen.findByRole('button', { name: 'Fri 27 Nov, weighed' }));

    // Then a screen reader hears Delete weight on Fri 27 Nov
    expect(screen.getByRole('button', { name: 'Delete weight on Fri 27 Nov' })).toBeOnTheScreen();
  });

  it('offers no Delete on the only weigh-in, which is only edited', async () => {
    // Given one weigh-in, 83.0 kg today
    const weighIns = new InMemoryWeighInStore();
    await weighIns.save({ day: '2026-11-28', kg: 83 });

    // When the user opens History, today picked
    await openHistory({ weighIns });

    // Then Edit is offered, and Delete is not (CONTEXT.md, *Weigh-in*)
    expect(
      await screen.findByRole('button', { name: 'Edit weight on Sat 28 Nov' }),
    ).toBeOnTheScreen();
    expect(
      screen.queryByRole('button', { name: 'Delete weight on Sat 28 Nov' }),
    ).not.toBeOnTheScreen();
  });

  it('asks the system’s question, naming the weight and its day, on Delete', async () => {
    // Given 82.4 kg on the 27th, picked, and 83.0 kg today
    const weighIns = new InMemoryWeighInStore();
    await weighIns.save({ day: '2026-11-27', kg: 82.4 });
    await weighIns.save({ day: '2026-11-28', kg: 83 });
    const ask = new ScriptedAsk();
    await openHistory({ weighIns, ask });
    await userEvent.press(await screen.findByRole('button', { name: 'Fri 27 Nov, weighed' }));

    // When the user presses Delete
    await userEvent.press(screen.getByRole('button', { name: 'Delete weight on Fri 27 Nov' }));

    // Then the system asks whether to delete it, naming 82.4 kg on Fri 27 Nov
    expect(ask.question).toEqual({
      title: 'Delete this weigh-in?',
      message: `82.4${String.fromCharCode(0xa0)}kg on Fri 27 Nov will be removed, and your trend re-derives without it.`,
      loses: 'Delete',
    });
  });

  it('deletes the picked day’s weigh-in once Delete is answered, leaving No weight', async () => {
    // Given 82.4 kg on the 27th, picked, and 83.0 kg today, with Delete pressed
    const { ask } = await deleteThe27th();

    // When the user answers Delete
    await act(async () => ask.answer(true));

    // Then the 27th reads No weight, its 82.4 kg gone, and is heard unweighed
    expect(await screen.findByText('No weight')).toBeOnTheScreen();
    expect(screen.queryByText(/^82\.4\skg$/)).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Fri 27 Nov' })).toBeSelected();
  });

  it('keeps the picked day’s weigh-in when Delete is cancelled', async () => {
    // Given 82.4 kg on the 27th, picked, and 83.0 kg today, with Delete pressed
    const { weighIns, ask } = await deleteThe27th();

    // When the user cancels
    await act(async () => ask.answer(false));

    // Then the 27th still reads 82.4 kg, kept
    expect(await screen.findByText(/^82\.4\skg$/)).toBeOnTheScreen();
    expect(await weighIns.list()).toHaveLength(2);
  });

  it('says the weigh-in could not be deleted, and keeps it, when the delete fails', async () => {
    // Given 82.4 kg on the 27th, picked, and 83.0 kg today, in weigh-ins that cannot be written
    const { ask } = await deleteThe27th({ unwritable: true });

    // When the user answers Delete
    await act(async () => ask.answer(true));

    // Then it says so, and the 27th still reads 82.4 kg
    expect(await screen.findByText('Could not delete weigh-in')).toBeOnTheScreen();
    expect(screen.getByText(/^82\.4\skg$/)).toBeOnTheScreen();
  });

  it('says a failed delete only on its own day', async () => {
    // Given a delete of the 27th's 82.4 kg that failed, beside 83.0 kg today
    const { ask } = await deleteThe27th({ unwritable: true });
    await act(async () => ask.answer(true));
    await screen.findByText('Could not delete weigh-in');

    // When the user picks today
    await userEvent.press(screen.getByRole('button', { name: 'Sat 28 Nov, weighed' }));

    // Then today's 83.0 kg stands without it
    expect(screen.getByText(/^83\.0\skg$/)).toBeOnTheScreen();
    expect(screen.queryByText('Could not delete weigh-in')).not.toBeOnTheScreen();
  });

  it('deletes on a second try after a delete that failed, saying no fault', async () => {
    // Given a delete of the 27th's 82.4 kg that failed, beside 83.0 kg today
    const { weighIns, ask } = await deleteThe27th({ unwritable: true });
    await act(async () => ask.answer(true));
    await screen.findByText('Could not delete weigh-in');

    // When the weigh-ins can be written again, and the user deletes once more
    weighIns.unwritable = false;
    await userEvent.press(screen.getByRole('button', { name: 'Delete weight on Fri 27 Nov' }));
    await act(async () => ask.answer(true));

    // Then the 27th reads No weight, and no fault is said
    expect(await screen.findByText('No weight')).toBeOnTheScreen();
    expect(screen.queryByText('Could not delete weigh-in')).not.toBeOnTheScreen();
  });

  it('moves Goal Progress to the trend left once a deleted weigh-in lands after the user went back', async () => {
    // Given a Goal of 80 kg, today's review, 86.0 kg on the 27th and 83.2 kg today, over weigh-ins
    // slow to write, and the 27th's Delete pressed on History
    const goals = new InMemoryGoalStore();
    await goals.save({ setOn: '2026-11-01', startKg: 90, targetKg: 80, rateKgPerWeek: 0.5 });
    const reviews = new InMemoryReviewStore();
    await reviews.save({
      day: '2026-11-28',
      trendKg: 84.5,
      maintenanceKcal: 2500,
      budgetKcal: 1950,
      proteinFloorG: 169,
      basis: 'seed',
    });
    const weighIns = new InMemoryWeighInStore();
    await weighIns.save({ day: '2026-11-27', kg: 86 });
    await weighIns.save({ day: '2026-11-28', kg: 83.2 });
    const release = weighIns.holdWrites();
    const ask = new ScriptedAsk();
    await openHistoryOverLogWeight(weighIns, { goals, reviews, ask });
    await userEvent.press(await screen.findByRole('button', { name: 'Fri 27 Nov, weighed' }));
    await userEvent.press(screen.getByRole('button', { name: 'Delete weight on Fri 27 Nov' }));

    // When the user answers Delete, goes back to Progress at once, and then the delete lands
    await act(async () => ask.answer(true));
    await act(() => router.back());
    await act(async () => release());

    // Then the Goal card's Now reads today's 83.2 kg, the trend of the one weigh-in left
    expect(await screen.findByText(/^83\.2\skg$/)).toBeOnTheScreen();
  });

  it('shows today’s review run again on the trend left once a deleted weigh-in lands after the user went back', async () => {
    // Given details, today's review on a trend of 84.5 kg, 86.0 kg on the 27th and 83.2 kg today,
    // over weigh-ins slow to write, and the 27th's Delete pressed on History
    const profile = new InMemoryProfileStore();
    await profile.save({ sex: 'male', born: '1996-11-28', heightCm: 181 });
    const reviews = new InMemoryReviewStore();
    await reviews.save({
      day: '2026-11-28',
      trendKg: 84.5,
      maintenanceKcal: 2500,
      budgetKcal: 2500,
      proteinFloorG: 169,
      basis: 'seed',
    });
    const weighIns = new InMemoryWeighInStore();
    await weighIns.save({ day: '2026-11-27', kg: 86 });
    await weighIns.save({ day: '2026-11-28', kg: 83.2 });
    const release = weighIns.holdWrites();
    const ask = new ScriptedAsk();
    await openHistoryOverLogWeight(weighIns, { profile, reviews, ask });
    await userEvent.press(await screen.findByRole('button', { name: 'Fri 27 Nov, weighed' }));
    await userEvent.press(screen.getByRole('button', { name: 'Delete weight on Fri 27 Nov' }));

    // When the user answers Delete, goes back to Progress at once, and then the delete lands
    await act(async () => ask.answer(true));
    await act(() => router.back());
    await act(async () => release());

    // Then the Weekly Review ledger reads today's review on 83.2 kg, the one weigh-in left
    expect(await screen.findByText(/^83\.2\skg trend/)).toBeOnTheScreen();
  });

  it('shows today’s review run again on a fresh weight for today saved after today’s was deleted', async () => {
    // Given details, 82.0 kg on the 21st with its review, and 81.0 kg today with today's review on
    // their trend, today's picked on History and its Delete answered
    const profile = new InMemoryProfileStore();
    await profile.save({ sex: 'male', born: '1996-11-28', heightCm: 181 });
    const reviews = new InMemoryReviewStore();
    const review = { maintenanceKcal: 2500, budgetKcal: 2500, basis: 'seed' } as const;
    await reviews.save({ ...review, day: '2026-11-21', trendKg: 82, proteinFloorG: 164 });
    await reviews.save({ ...review, day: '2026-11-28', trendKg: 81.48, proteinFloorG: 162.96 });
    const weighIns = new InMemoryWeighInStore();
    await weighIns.save({ day: '2026-11-21', kg: 82 });
    await weighIns.save({ day: '2026-11-28', kg: 81 });
    const ask = new ScriptedAsk();
    await openHistoryOverLogWeight(weighIns, { profile, reviews, ask });
    await userEvent.press(
      await screen.findByRole('button', { name: 'Delete weight on Sat 28 Nov' }),
    );
    await act(async () => ask.answer(true));
    await screen.findByText('No weight');

    // When the user adds 75.0 kg for today, saves, and goes back to Progress
    await userEvent.press(screen.getByRole('button', { name: 'Add weight' }));
    await userEvent.type(await screen.findByLabelText('Weight (kg)'), '75');
    await userEvent.press(screen.getByRole('button', { name: 'Save weight' }));
    await screen.findByText(/^75\.0\skg$/);
    await act(() => router.back());

    // Then the ledger reads today's review on the trend with 75.0 kg: 82 moved 1 − 0.9⁷ of the way
    // to 75 over the seven days, 78.3 kg, and a floor of twice that, 157 g
    expect(await screen.findByText(/^78\.3\skg trend · .* · 157\sg protein$/)).toBeOnTheScreen();
  });

  it('keeps the Goal ended and shows today’s review on the trend left when the typo that reached it is deleted in Maintenance Mode', async () => {
    // Given details, a Goal of 81.95 kg reached today by a typo of 71.0 kg after 82.0 kg on the 27th
    // and since ended for Maintenance Mode, and today's review on their trend of 80.9 kg
    const profile = new InMemoryProfileStore();
    await profile.save({ sex: 'male', born: '1996-11-28', heightCm: 181 });
    const goals = new InMemoryGoalStore();
    await goals.save({ setOn: '2026-11-01', startKg: 90, targetKg: 81.95, rateKgPerWeek: 0.5 });
    await goals.markReached('2026-11-28');
    await goals.end();
    const reviews = new InMemoryReviewStore();
    await reviews.save({
      day: '2026-11-28',
      trendKg: 80.9,
      maintenanceKcal: 2490,
      budgetKcal: 2490,
      proteinFloorG: 161.8,
      basis: 'seed',
    });
    const weighIns = new InMemoryWeighInStore();
    await weighIns.save({ day: '2026-11-27', kg: 82 });
    await weighIns.save({ day: '2026-11-28', kg: 71 });
    const ask = new ScriptedAsk();
    await openHistoryOverLogWeight(weighIns, { profile, goals, reviews, ask });
    await userEvent.press(
      await screen.findByRole('button', { name: 'Delete weight on Sat 28 Nov' }),
    );

    // When the user answers Delete and goes back to Progress
    await act(async () => ask.answer(true));
    await screen.findByText('No weight');
    await act(() => router.back());

    // Then the ledger reads today's review on 82.0 kg, the weigh-in left, and the Goal stays ended
    // among the past Goals
    expect(await screen.findByText(/^82\.0\skg trend/)).toBeOnTheScreen();
    expect(await goals.read()).toBeUndefined();
    expect(await goals.listPast()).toHaveLength(1);
  });

  it('clears a Goal reached today once the weigh-in that reached it is deleted', async () => {
    // Given a Goal of 81.95 kg reached today, by 71.0 kg today after 82.0 kg on the 27th, with
    // Delete pressed on today's
    const { goals, ask } = await deleteTheReachingWeighIn();

    // When the user answers Delete: a trend of 82.0 kg again, above the target
    await act(async () => ask.answer(true));
    await screen.findByText('No weight');

    // Then the Goal is no longer reached
    expect((await goals.read())?.reachedOn).toBeUndefined();
  });

  it('keeps yesterday’s Reached when Delete is answered after midnight', async () => {
    // Given a Goal of 81.95 kg reached on the 28th, by 71.0 kg that day after 82.0 kg on the 27th,
    // and ten seconds to midnight, with Delete pressed on the 28th's
    const clock = new ScriptedClock();
    clock.advance(Date.UTC(2026, 10, 28, 23, 59, 50));
    const { goals, weighIns, ask } = await deleteTheReachingWeighIn(clock);

    // When midnight passes with the question up, and the user then answers Delete
    await act(async () => clock.advance(20_000));
    await act(async () => ask.answer(true));
    await waitFor(async () => expect(await weighIns.list()).toHaveLength(1));

    // Then the delete is judged on the 29th, so the Goal stays reached on the 28th
    expect((await goals.read())?.reachedOn).toBe('2026-11-28');
  });

  it('asks nothing more on Delete while a delete is landing', async () => {
    // Given 82.4 kg on the 27th, picked, and 83.0 kg today, over weigh-ins slow to write, with Delete
    // pressed and answered
    const { ask, release } = await deleteThe27th({ held: true });
    await act(async () => ask.answer(true));

    // When the user presses Delete again before it lands
    await userEvent.press(screen.getByRole('button', { name: 'Delete weight on Fri 27 Nov' }));

    // Then no second question is asked, and once it lands the 27th reads No weight
    expect(ask.question).toBeUndefined();
    await act(async () => release());
    expect(await screen.findByText('No weight')).toBeOnTheScreen();
  });

  it('goes back from History to Progress when opened straight on History', async () => {
    // Given History opened by its link in the Progress tab, with nothing under it
    await openHistoryOverLogWeight();
    await screen.findByText('November 2026');

    // When the user goes back
    await act(() => router.back());

    // Then Progress is under it, the tab's first page
    expect(screen).toHavePathname('/progress');
  });

  it('comes back to History with an entry logged while away, listed and its day marked', async () => {
    // Given History open on the 28th, with no entries, and a page opened over it
    const entries = new InMemoryEntryStore();
    await renderRouter(
      {
        _layout: () => <Stack />,
        '(tabs)/(progress)/_layout': progressLayout,
        '(tabs)/(progress)/progress': () => null,
        '(tabs)/(progress)/history': History,
        'log-weight': () => null,
      },
      {
        initialUrl: '/history',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders clock={onTheDay()} entries={entries}>
            {children}
          </TestProviders>
        ),
      },
    );
    await screen.findByRole('button', { name: 'Sat 28 Nov' });
    await act(() => router.push('/log-weight'));

    // When Lunch is logged on the 28th meanwhile, and the user comes back
    await entries.add(estimatedEntry({ label: 'Lunch', calories: 600 }, '2026-11-28'));
    await act(() => router.back());

    // Then the 28th lists Lunch, and is heard as logged
    expect(await screen.findByText('Lunch')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Sat 28 Nov, logged' })).toBeOnTheScreen();
  });

  it('comes back to History with the weight saved on the picked day', async () => {
    // Given the 20th picked, with no weigh-in, and Log weight opened on it
    await openHistoryOverLogWeight();
    await userEvent.press(await screen.findByRole('button', { name: 'Fri 20 Nov' }));
    await userEvent.press(screen.getByRole('button', { name: 'Add weight' }));

    // When the user saves 81.5 kg
    await userEvent.type(await screen.findByLabelText('Weight (kg)'), '81.5');
    await userEvent.press(screen.getByRole('button', { name: 'Save weight' }));

    // Then History shows the 20th weighed at 81.5 kg
    expect(await screen.findByText(/^81\.5\skg$/)).toBeOnTheScreen();
    expect(screen).toHavePathname('/history');
    expect(screen.getByRole('button', { name: 'Fri 20 Nov, weighed' })).toBeSelected();
  });

  it('comes back to History with an edited weight replacing the picked day’s', async () => {
    // Given 82.4 kg on the 27th, picked, and Log weight opened on it by Edit
    const weighIns = new InMemoryWeighInStore();
    await weighIns.save({ day: '2026-11-27', kg: 82.4 });
    await openHistoryOverLogWeight(weighIns);
    await userEvent.press(await screen.findByRole('button', { name: 'Fri 27 Nov, weighed' }));
    await userEvent.press(screen.getByRole('button', { name: 'Edit weight on Fri 27 Nov' }));

    // When the user replaces it with 81.5 kg and saves
    const field = await screen.findByLabelText('Weight (kg)');
    await userEvent.clear(field);
    await userEvent.type(field, '81.5');
    await userEvent.press(screen.getByRole('button', { name: 'Save weight' }));

    // Then History shows the 27th at 81.5 kg, the 82.4 gone
    expect(await screen.findByText(/^81\.5\skg$/)).toBeOnTheScreen();
    expect(screen).toHavePathname('/history');
    expect(screen.queryByText(/^82\.4\skg$/)).not.toBeOnTheScreen();
  });

  it('fills Log weight with the picked day’s weigh-in on Edit', async () => {
    // Given 82.4 kg on the 27th, and 83.0 kg today
    const weighIns = new InMemoryWeighInStore();
    await weighIns.save({ day: '2026-11-27', kg: 82.4 });
    await weighIns.save({ day: '2026-11-28', kg: 83 });
    await openHistoryOverLogWeight(weighIns);
    await userEvent.press(await screen.findByRole('button', { name: 'Fri 27 Nov, weighed' }));

    // When the user presses Edit
    await userEvent.press(screen.getByRole('button', { name: 'Edit weight on Fri 27 Nov' }));

    // Then the form holds the 27th's 82.4
    expect(await screen.findByLabelText('Weight (kg)')).toHaveDisplayValue('82.4');
  });

  it('shows a weight on History though the user went back before it landed', async () => {
    // Given Log weight opened from History on the 20th, over weigh-ins slow to write
    const weighIns = new InMemoryWeighInStore();
    const release = weighIns.holdWrites();
    await openHistoryOverLogWeight(weighIns);
    await userEvent.press(await screen.findByRole('button', { name: 'Fri 20 Nov' }));
    await userEvent.press(screen.getByRole('button', { name: 'Add weight' }));
    await userEvent.type(await screen.findByLabelText('Weight (kg)'), '81.5');
    await userEvent.press(screen.getByRole('button', { name: 'Save weight' }));

    // When the user goes back to History at once, picks the 20th, and then the weight lands
    await act(() => router.back());
    await userEvent.press(await screen.findByRole('button', { name: 'Fri 20 Nov' }));
    await act(async () => release());

    // Then History shows the 20th weighed at 81.5 kg
    expect(await screen.findByText(/^81\.5\skg$/)).toBeOnTheScreen();
  });
});
