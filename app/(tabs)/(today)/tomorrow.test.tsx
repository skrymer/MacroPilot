import { act, fireEvent, screen, userEvent } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { ScriptedAsk } from '@/components/ScriptedAsk';
import { TestProviders } from '@/components/TestProviders';
import { estimatedEntry } from '@/domain/entry';
import { ScriptedClock } from '@/lifecycle/ScriptedClock';
import { InMemoryEntryStore } from '@/storage/InMemoryEntryStore';

import TodayStack from './_layout';
import Today from './index';

/** Noon on Tuesday 24 November 2026, on a phone in UTC. */
const atNoon = () => {
  const clock = new ScriptedClock();
  clock.advance(Date.UTC(2026, 10, 24, 12));
  return clock;
};

/** Estimates of 100 kcal each on `day`, under those labels. */
const lunchesOn = async (entries: InMemoryEntryStore, day: string, ...labels: string[]) => {
  for (const label of labels) await entries.add(estimatedEntry({ label, calories: 100 }, day));
  return entries;
};

/** Opens the app on Today, over `entries`. */
const openToday = (entries: InMemoryEntryStore, clock = atNoon(), ask?: ScriptedAsk) =>
  renderRouter(
    {
      '(tabs)/(today)/_layout': TodayStack,
      '(tabs)/(today)/index': Today,
      log: () => null,
    },
    {
      initialUrl: '/',
      wrapper: ({ children }: { children: ReactNode }) => (
        <TestProviders clock={clock} entries={entries} ask={ask}>
          {children}
        </TestProviders>
      ),
    },
  );

/** Deletes an entry the way a screen reader does, in place of the swipe: the row's Delete action. */
const deleteFrom = async (row: string | RegExp) => {
  const found = await screen.findByLabelText(row);
  await act(async () => {
    fireEvent(found, 'accessibilityAction', { nativeEvent: { actionName: 'delete' } });
  });
};

describe('Tomorrow on Today', () => {
  it('heads tomorrow’s entries with tomorrow’s date', async () => {
    // Given an entry logged for Wednesday 25 November
    const entries = await lunchesOn(new InMemoryEntryStore(), '2026-11-25', 'packed lunch');

    // When Today opens on Tuesday the 24th
    await openToday(entries);

    // Then tomorrow has its heading
    expect(await screen.findByRole('header', { name: 'Tomorrow · Wed 25 Nov' })).toBeOnTheScreen();
  });

  it('tallies tomorrow’s entries beside its heading, to the eye and the ear', async () => {
    // Given two estimates of 100 kcal logged for tomorrow, and one today
    const entries = await lunchesOn(new InMemoryEntryStore(), '2026-11-25', 'packed', 'snack');
    await lunchesOn(entries, '2026-11-24', 'breakfast');

    // When Today opens
    await openToday(entries);

    // Then tomorrow's tally counts its two alone
    expect(await screen.findByText('2 entries · about 200 kcal')).toBeOnTheScreen();
    expect(screen.getByLabelText('2 entries, about 200 calories')).toBeOnTheScreen();
  });

  it('lists tomorrow’s entries under its heading', async () => {
    // Given an estimate logged for tomorrow
    const entries = await lunchesOn(new InMemoryEntryStore(), '2026-11-25', 'packed lunch');

    // When Today opens
    await openToday(entries);

    // Then it is listed, with its figures
    expect(await screen.findByText('Packed lunch')).toBeOnTheScreen();
    expect(screen.getByText('Estimate, protein not stated')).toBeOnTheScreen();
  });

  it('has no tomorrow when nothing is logged for it', async () => {
    // Given an entry today and none tomorrow
    const entries = await lunchesOn(new InMemoryEntryStore(), '2026-11-24', 'breakfast');

    // When Today opens
    await openToday(entries);

    // Then today is shown, and tomorrow is not
    expect(await screen.findByText('Breakfast')).toBeOnTheScreen();
    expect(screen.queryByText(/^Tomorrow/)).not.toBeOnTheScreen();
  });

  it('shows the last three of a longer tomorrow, and asks to show all of it', async () => {
    // Given four entries logged for tomorrow
    const entries = await lunchesOn(
      new InMemoryEntryStore(),
      '2026-11-25',
      'one',
      'two',
      'three',
      'four',
    );

    // When Today opens
    await openToday(entries);

    // Then the last three are shown, the first is not, and all four are asked for
    expect(await screen.findByText('Four')).toBeOnTheScreen();
    expect(screen.getByText('Two')).toBeOnTheScreen();
    expect(screen.queryByText('One')).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Show all 4' })).toBeOnTheScreen();
  });

  it('shows a tomorrow of three whole, with nothing to ask for', async () => {
    // Given three entries logged for tomorrow
    const entries = await lunchesOn(new InMemoryEntryStore(), '2026-11-25', 'one', 'two', 'three');

    // When Today opens
    await openToday(entries);

    // Then all three are shown, and no Show all
    expect(await screen.findByText('One')).toBeOnTheScreen();
    expect(screen.getByText('Three')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Show all/ })).not.toBeOnTheScreen();
  });

  it('shows all of tomorrow when asked, and the last three again', async () => {
    // Given four entries logged for tomorrow, all of them shown
    const entries = await lunchesOn(
      new InMemoryEntryStore(),
      '2026-11-25',
      'one',
      'two',
      'three',
      'four',
    );
    await openToday(entries);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Show all 4' }));
    expect(screen.getByText('One')).toBeOnTheScreen();

    // When the user asks for less
    await user.press(screen.getByRole('button', { name: 'Show less' }));

    // Then the first is gone again
    expect(screen.queryByText('One')).not.toBeOnTheScreen();
  });

  it('deletes a tomorrow entry asked about, and its tally follows', async () => {
    // Given two entries logged for tomorrow, and the first asked to be deleted
    const entries = await lunchesOn(new InMemoryEntryStore(), '2026-11-25', 'packed', 'snack');
    const ask = new ScriptedAsk();
    await openToday(entries, atNoon(), ask);
    await deleteFrom(/^Packed, /);
    expect(ask.question?.title).toBe('Delete this entry?');

    // When the user says to
    await act(async () => ask.answer(true));

    // Then it alone is gone, and tomorrow tallies what is left
    expect(await screen.findByText('1 entry · about 100 kcal')).toBeOnTheScreen();
    expect(screen.queryByText('Packed')).not.toBeOnTheScreen();
    expect(await entries.listOn('2026-11-25')).toMatchObject([{ label: 'snack' }]);
  });

  it('says tomorrow could not be read, rather than show it empty', async () => {
    // Given entries that cannot be read
    const entries = await lunchesOn(new InMemoryEntryStore(), '2026-11-25', 'packed lunch');
    entries.unreadable = true;

    // When Today opens
    await openToday(entries);

    // Then tomorrow says so, under no heading and with no tally
    expect(await screen.findByText('Couldn’t load tomorrow’s entries')).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'Tomorrow · Wed 25 Nov' })).not.toBeOnTheScreen();
  });

  it('reads tomorrow again on its Retry', async () => {
    // Given tomorrow said to be unreadable, and the entries readable now
    const entries = await lunchesOn(new InMemoryEntryStore(), '2026-11-25', 'packed lunch');
    entries.unreadable = true;
    await openToday(entries);
    await screen.findByText('Couldn’t load tomorrow’s entries');
    entries.unreadable = false;
    const user = userEvent.setup();

    // When tomorrow's Retry is pressed, the last of the page's two
    await user.press(screen.getAllByRole('button', { name: 'Retry' }).at(-1)!);

    // Then tomorrow is shown
    expect(await screen.findByRole('header', { name: 'Tomorrow · Wed 25 Nov' })).toBeOnTheScreen();
    expect(screen.queryByText('Couldn’t load tomorrow’s entries')).not.toBeOnTheScreen();
  });

  it('leaves a tomorrow entry whose delete fails, and says so over its name', async () => {
    // Given an entry for tomorrow, and a store that cannot be written
    const entries = await lunchesOn(new InMemoryEntryStore(), '2026-11-25', 'packed lunch');
    entries.unwritable = true;
    const ask = new ScriptedAsk();
    await openToday(entries, atNoon(), ask);
    await deleteFrom(/^Packed lunch, /);

    // When the user says to delete it
    await act(async () => ask.answer(true));

    // Then it stays, with the failure said over its name
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not delete entry');
    const met = await screen.findAllByText(/^(Could not delete entry|Packed lunch)$/);
    expect(met.map((text) => text.children[0])).toEqual(['Could not delete entry', 'Packed lunch']);
  });

  it('turns tomorrow into today at midnight, with no tomorrow left', async () => {
    // Given an entry for Wednesday shown under tomorrow at 23:59:50 on Tuesday
    const clock = new ScriptedClock();
    clock.advance(Date.UTC(2026, 10, 24, 23, 59, 50));
    const entries = await lunchesOn(new InMemoryEntryStore(), '2026-11-25', 'packed lunch');
    await openToday(entries, clock);
    await screen.findByRole('header', { name: 'Tomorrow · Wed 25 Nov' });

    // When midnight passes, and Today looks at the clock again
    await act(async () => clock.advance(20_000));

    // Then it is today's entry, and there is no tomorrow
    expect(await screen.findByRole('header', { name: 'Today · Wed 25 Nov' })).toBeOnTheScreen();
    expect(screen.getByText('Packed lunch')).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: /^Tomorrow/ })).not.toBeOnTheScreen();
  });
});
