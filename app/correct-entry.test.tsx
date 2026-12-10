import { act, fireEvent, screen, userEvent, waitFor } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { ScriptedAsk } from '@/components/ScriptedAsk';
import { TestProviders } from '@/components/TestProviders';
import { estimatedEntry, weighedEntry } from '@/domain/entry';
import { ScriptedClock } from '@/lifecycle/ScriptedClock';
import { InMemoryEntryStore } from '@/storage/InMemoryEntryStore';
import { InMemoryReviewStore } from '@/storage/InMemoryReviewStore';

import TodayStack from './(tabs)/(today)/_layout';
import Today from './(tabs)/(today)/index';
import CorrectEntry from './correct-entry';

/** Noon on 24 November 2026, on a phone in UTC. */
const atNoon = () => {
  const clock = new ScriptedClock();
  clock.advance(Date.UTC(2026, 10, 24, 12));
  return clock;
};

/** 294 kcal and 13 g protein per 100 g. */
const OATS = { id: 1, name: 'rolled OATS', macros: { protein: 13, carbohydrate: 20, fat: 18 } };

/** Opens Correct entry on the entry `id`, over `entries`, on the 24th. */
const openCorrectEntry = (entries: InMemoryEntryStore, id: number) =>
  renderRouter(
    { _layout: () => <Stack />, index: () => null, 'correct-entry': CorrectEntry },
    {
      initialUrl: `/correct-entry?id=${id}`,
      wrapper: ({ children }: { children: ReactNode }) => (
        <TestProviders clock={atNoon()} entries={entries}>
          {children}
        </TestProviders>
      ),
    },
  );

describe('Correct entry', () => {
  it('opens a Weighed Entry at the grams it was logged with', async () => {
    // Given 180 g of oats logged on the 24th, and a lunch estimate
    const entries = new InMemoryEntryStore([OATS]);
    await entries.add(estimatedEntry({ label: 'pub lunch', calories: 850 }, '2026-11-24'));
    await entries.add(weighedEntry(OATS, 180, '2026-11-24'));

    // When Correct entry opens on the oats
    await openCorrectEntry(entries, 2);

    // Then the weight field holds 180
    expect(await screen.findByLabelText('Weight (g)')).toHaveDisplayValue('180');
  });

  it('opens an Estimated Entry at its label and calories, and a protein it did not state blank, never 0', async () => {
    // Given an estimate of 850 kcal that states no protein, and one of 300 kcal with 12 g
    const entries = new InMemoryEntryStore();
    await entries.add(estimatedEntry({ label: 'pub lunch', calories: 850 }, '2026-11-24'));
    await entries.add(estimatedEntry({ label: 'snack', calories: 300, protein: 12 }, '2026-11-24'));

    // When Correct entry opens on the first
    await openCorrectEntry(entries, 1);

    // Then its label and calories are filled, and its protein is blank
    expect(await screen.findByLabelText('Label')).toHaveDisplayValue('pub lunch');
    expect(screen.getByLabelText('Calories')).toHaveDisplayValue('850');
    expect(screen.getByLabelText('Protein (optional)')).toHaveDisplayValue('');
  });

  it('saves an estimate’s corrected label, calories and protein, and a protein cleared as not stated', async () => {
    // Given Correct entry open on a snack of 300 kcal and 12 g protein
    const entries = new InMemoryEntryStore();
    await entries.add(estimatedEntry({ label: 'snack', calories: 300, protein: 12 }, '2026-11-24'));
    const user = userEvent.setup();
    await openCorrectEntry(entries, 1);
    const label = await screen.findByLabelText('Label');

    // When the label and calories are changed, the protein cleared, and Save changes pressed
    await user.clear(label);
    await user.type(label, 'Cake');
    const calories = screen.getByLabelText('Calories');
    await user.clear(calories);
    await user.type(calories, '250');
    await user.clear(screen.getByLabelText('Protein (optional)'));
    await user.press(screen.getByRole('button', { name: 'Save changes' }));

    // Then the entry is Cake at 250 kcal with its protein not stated, which is not 0
    await waitFor(async () =>
      expect(await entries.listOn('2026-11-24')).toEqual([
        {
          id: 1,
          day: '2026-11-24',
          label: 'Cake',
          calories: 250,
          protein: undefined,
          name: 'Cake',
        },
      ]),
    );
  });

  it('opens nothing for an entry of an earlier day, which is deleted and logged again', async () => {
    // Given an estimate of yesterday, the 23rd, with Correct entry opened on it
    const entries = new InMemoryEntryStore();
    await entries.add(estimatedEntry({ label: 'pub lunch', calories: 850 }, '2026-11-23'));

    // When Correct entry opens on it
    await openCorrectEntry(entries, 1);

    // Then there is no form to correct it
    await waitFor(() => expect(screen.queryByLabelText('Calories')).not.toBeOnTheScreen());
    expect(screen.queryByLabelText('Label')).not.toBeOnTheScreen();
  });

  it('opens an entry of tomorrow, the 25th, as one of today', async () => {
    // Given 100 g of oats logged for tomorrow, the 25th
    const entries = new InMemoryEntryStore([OATS]);
    await entries.add(weighedEntry(OATS, 100, '2026-11-25'));

    // When Correct entry opens on it
    await openCorrectEntry(entries, 1);

    // Then its weight is filled
    expect(await screen.findByLabelText('Weight (g)')).toHaveDisplayValue('100');
  });

  it('is on Today once it is written, where the user had gone back there by then', async () => {
    // Given 200 g of oats on Today, pressed and corrected to 100 g, the write held, and the user gone back to Today
    const entries = new InMemoryEntryStore([OATS]);
    await entries.add(weighedEntry(OATS, 200, '2026-11-24'));
    const user = userEvent.setup();
    await renderRouter(
      {
        _layout: () => <Stack />,
        '(tabs)/(today)/_layout': TodayStack,
        '(tabs)/(today)/index': Today,
        log: () => null,
        'correct-entry': CorrectEntry,
      },
      {
        initialUrl: '/',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders clock={atNoon()} entries={entries}>
            {children}
          </TestProviders>
        ),
      },
    );
    await user.press(await screen.findByRole('button', { name: /^Rolled oats, 200 grams, / }));
    const grams = await screen.findByLabelText('Weight (g)');
    await user.clear(grams);
    await user.type(grams, '100');
    const written = entries.holdWrites();
    await user.press(screen.getByRole('button', { name: 'Save changes' }));
    await act(async () => router.back());
    expect(await screen.findByText('200 g, 26 g protein')).toBeOnTheScreen();

    // When it is written
    await act(async () => written());

    // Then Today shows the corrected figures
    expect(await screen.findByText('100 g, 13 g protein')).toBeOnTheScreen();
    expect(screen.queryByText('200 g, 26 g protein')).not.toBeOnTheScreen();
  });

  it('is on tomorrow’s card once it is written, where the user had gone back to Today by then', async () => {
    // Given 200 g of oats logged for tomorrow, corrected to 100 g with the write held, and the user gone back to Today
    const entries = new InMemoryEntryStore([OATS]);
    await entries.add(weighedEntry(OATS, 200, '2026-11-25'));
    const user = userEvent.setup();
    await renderRouter(
      {
        _layout: () => <Stack />,
        '(tabs)/(today)/_layout': TodayStack,
        '(tabs)/(today)/index': Today,
        log: () => null,
        'correct-entry': CorrectEntry,
      },
      {
        initialUrl: '/',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders clock={atNoon()} entries={entries}>
            {children}
          </TestProviders>
        ),
      },
    );
    await user.press(await screen.findByRole('button', { name: /^Rolled oats, 200 grams, / }));
    const grams = await screen.findByLabelText('Weight (g)');
    await user.clear(grams);
    await user.type(grams, '100');
    const written = entries.holdWrites();
    await user.press(screen.getByRole('button', { name: 'Save changes' }));
    await act(async () => router.back());
    expect(await screen.findByText('200 g, 26 g protein')).toBeOnTheScreen();

    // When it is written
    await act(async () => written());

    // Then tomorrow's card shows the corrected figures
    expect(await screen.findByText('100 g, 13 g protein')).toBeOnTheScreen();
    expect(screen.queryByText('200 g, 26 g protein')).not.toBeOnTheScreen();
  });

  it('shows a corrected estimate on Today once it is written, where the user had gone back by then', async () => {
    // Given a snack on Today, relabelled Cake with the write held, and the user gone back to Today
    const entries = new InMemoryEntryStore();
    await entries.add(estimatedEntry({ label: 'snack', calories: 300 }, '2026-11-24'));
    const user = userEvent.setup();
    await renderRouter(
      {
        _layout: () => <Stack />,
        '(tabs)/(today)/_layout': TodayStack,
        '(tabs)/(today)/index': Today,
        log: () => null,
        'correct-entry': CorrectEntry,
      },
      {
        initialUrl: '/',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders clock={atNoon()} entries={entries}>
            {children}
          </TestProviders>
        ),
      },
    );
    await user.press(await screen.findByRole('button', { name: /^Snack, / }));
    const label = await screen.findByLabelText('Label');
    await user.clear(label);
    await user.type(label, 'Cake');
    const written = entries.holdWrites();
    await user.press(screen.getByRole('button', { name: 'Save changes' }));
    await act(async () => router.back());
    expect(await screen.findByText('Snack')).toBeOnTheScreen();

    // When it is written
    await act(async () => written());

    // Then Today names it Cake
    expect(await screen.findByText('Cake')).toBeOnTheScreen();
    expect(screen.queryByText('Snack')).not.toBeOnTheScreen();
  });

  it('says a save failed and keeps what was typed, saving nothing', async () => {
    // Given Correct entry open on 180 g of oats, in a database that cannot be written
    const entries = new InMemoryEntryStore([OATS]);
    await entries.add(weighedEntry(OATS, 180, '2026-11-24'));
    entries.unwritable = true;
    const user = userEvent.setup();
    await openCorrectEntry(entries, 1);
    const grams = await screen.findByLabelText('Weight (g)');

    // When 150 is typed and Save changes is pressed
    await user.clear(grams);
    await user.type(grams, '150');
    await user.press(screen.getByRole('button', { name: 'Save changes' }));

    // Then it says so, 150 is still typed, and the entry is as it was
    expect(
      await screen.findByText('Could not save entry. What you typed is still here.'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Weight (g)')).toHaveDisplayValue('150');
    entries.unwritable = false;
    expect((await entries.listOn('2026-11-24'))[0]).toMatchObject({ grams: 180 });
  });

  it('says an estimate’s refusal in words, and saves nothing', async () => {
    // Given Correct entry open on a snack of 300 kcal
    const entries = new InMemoryEntryStore();
    await entries.add(estimatedEntry({ label: 'snack', calories: 300 }, '2026-11-24'));
    const user = userEvent.setup();
    await openCorrectEntry(entries, 1);
    const calories = await screen.findByLabelText('Calories');

    // When the calories are cleared and Save changes is pressed
    await user.clear(calories);
    await user.press(screen.getByRole('button', { name: 'Save changes' }));

    // Then it asks for a calorie figure, and the snack is as it was
    expect(await screen.findAllByText('Enter an estimated calorie figure')).not.toHaveLength(0);
    expect((await entries.listOn('2026-11-24'))[0]?.calories).toBe(300);
  });

  it('says an estimate’s save failed and keeps what was typed', async () => {
    // Given Correct entry open on a snack of 300 kcal, in a database that cannot be written
    const entries = new InMemoryEntryStore();
    await entries.add(estimatedEntry({ label: 'snack', calories: 300 }, '2026-11-24'));
    entries.unwritable = true;
    const user = userEvent.setup();
    await openCorrectEntry(entries, 1);
    const calories = await screen.findByLabelText('Calories');

    // When 250 is typed and Save changes is pressed
    await user.clear(calories);
    await user.type(calories, '250');
    await user.press(screen.getByRole('button', { name: 'Save changes' }));

    // Then it says so, and 250 is still typed
    expect(
      await screen.findByText('Could not save entry. What you typed is still here.'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Calories')).toHaveDisplayValue('250');
  });

  it('asks Discard changes? before a changed form is left, and keeps it as it was when kept', async () => {
    // Given Correct entry open over the first page on 180 g of oats, the weight changed to 150
    const entries = new InMemoryEntryStore([OATS]);
    await entries.add(weighedEntry(OATS, 180, '2026-11-24'));
    const ask = new ScriptedAsk();
    const user = userEvent.setup();
    await renderRouter(
      { _layout: () => <Stack />, index: () => null, 'correct-entry': CorrectEntry },
      {
        initialUrl: '/',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders clock={atNoon()} entries={entries} ask={ask}>
            {children}
          </TestProviders>
        ),
      },
    );
    await act(async () => router.push('/correct-entry?id=1'));
    const grams = await screen.findByLabelText('Weight (g)');
    await user.clear(grams);
    await user.type(grams, '150');

    // When the form is left, and the user keeps it
    await act(async () => router.back());
    expect(ask.question).toEqual({ title: 'Discard changes?', loses: 'Discard' });
    await act(async () => ask.answer(false));

    // Then the form is there, with 150
    expect(screen.getByLabelText('Weight (g)')).toHaveDisplayValue('150');
  });

  it('asks Discard changes? before a changed estimate is left', async () => {
    // Given Correct entry open over the first page on a snack, its label changed
    const entries = new InMemoryEntryStore();
    await entries.add(estimatedEntry({ label: 'snack', calories: 300 }, '2026-11-24'));
    const ask = new ScriptedAsk();
    const user = userEvent.setup();
    await renderRouter(
      { _layout: () => <Stack />, index: () => null, 'correct-entry': CorrectEntry },
      {
        initialUrl: '/',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders clock={atNoon()} entries={entries} ask={ask}>
            {children}
          </TestProviders>
        ),
      },
    );
    await act(async () => router.push('/correct-entry?id=1'));
    const label = await screen.findByLabelText('Label');
    await user.clear(label);
    await user.type(label, 'Cake');

    // When the form is left
    await act(async () => router.back());

    // Then it asks
    expect(ask.question).toEqual({ title: 'Discard changes?', loses: 'Discard' });
  });

  it('leaves an unchanged form without asking, and a saved one too', async () => {
    // Given Correct entry open over the first page on 180 g of oats, nothing changed
    const entries = new InMemoryEntryStore([OATS]);
    await entries.add(weighedEntry(OATS, 180, '2026-11-24'));
    const ask = new ScriptedAsk();
    const user = userEvent.setup();
    await renderRouter(
      { _layout: () => <Stack />, index: () => null, 'correct-entry': CorrectEntry },
      {
        initialUrl: '/',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders clock={atNoon()} entries={entries} ask={ask}>
            {children}
          </TestProviders>
        ),
      },
    );
    await act(async () => router.push('/correct-entry?id=1'));
    expect(await screen.findByLabelText('Weight (g)')).toHaveDisplayValue('180');

    // When the form is left, and then opened again, changed and saved
    await act(async () => router.back());
    expect(ask.question).toBeUndefined();
    expect(screen.queryByLabelText('Weight (g)')).not.toBeOnTheScreen();
    await act(async () => router.push('/correct-entry?id=1'));
    const grams = await screen.findByLabelText('Weight (g)');
    await user.clear(grams);
    await user.type(grams, '150');
    await user.press(screen.getByRole('button', { name: 'Save changes' }));

    // Then neither asked, and the second is gone, saved
    await waitFor(() => expect(screen.queryByLabelText('Weight (g)')).not.toBeOnTheScreen());
    expect(ask.question).toBeUndefined();
    expect((await entries.listOn('2026-11-24'))[0]).toMatchObject({ grams: 150 });
  });

  it('speaks of the day with the entry’s old calories taken out and the new ones in', async () => {
    // Given 1500 kcal of lunch and a 300 kcal snack today, 1800 of a budget of 1840, and the snack open
    const entries = new InMemoryEntryStore();
    await entries.add(estimatedEntry({ label: 'Lunch', calories: 1500 }, '2026-11-24'));
    await entries.add(estimatedEntry({ label: 'snack', calories: 300 }, '2026-11-24'));
    const reviews = new InMemoryReviewStore();
    await reviews.save({
      day: '2026-11-24',
      trendKg: 82,
      maintenanceKcal: 2390,
      budgetKcal: 1840,
      proteinFloorG: 164,
      basis: 'seed',
    });
    const user = userEvent.setup();
    await renderRouter(
      { _layout: () => <Stack />, index: () => null, 'correct-entry': CorrectEntry },
      {
        initialUrl: '/correct-entry?id=2',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders clock={atNoon()} entries={entries} reviews={reviews}>
            {children}
          </TestProviders>
        ),
      },
    );
    const calories = await screen.findByLabelText('Calories');

    // When the snack is corrected to 400 kcal, the day at 1900
    await user.clear(calories);
    await user.type(calories, '400');

    // Then the line says about 60 kcal over its 1840 kcal budget, and not 360
    await waitFor(() =>
      expect(
        screen.queryByText(/^This puts you about 60\skcal over your 1840\skcal budget\.$/),
      ).toBeOnTheScreen(),
    );
  });

  it('speaks of the day with a weighed entry’s old calories out and its corrected calories in', async () => {
    // Given 1500 kcal of lunch and 100 g of oats (294 kcal) today, 1794 of a budget of 1840, and the oats open
    const entries = new InMemoryEntryStore([OATS]);
    await entries.add(estimatedEntry({ label: 'Lunch', calories: 1500 }, '2026-11-24'));
    await entries.add(weighedEntry(OATS, 100, '2026-11-24'));
    const reviews = new InMemoryReviewStore();
    await reviews.save({
      day: '2026-11-24',
      trendKg: 82,
      maintenanceKcal: 2390,
      budgetKcal: 1840,
      proteinFloorG: 164,
      basis: 'seed',
    });
    const user = userEvent.setup();
    await renderRouter(
      { _layout: () => <Stack />, index: () => null, 'correct-entry': CorrectEntry },
      {
        initialUrl: '/correct-entry?id=2',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders clock={atNoon()} entries={entries} reviews={reviews}>
            {children}
          </TestProviders>
        ),
      },
    );
    const grams = await screen.findByLabelText('Weight (g)');

    // When the weight is corrected to 200 g, which is 588 kcal and the day 2088
    await user.clear(grams);
    await user.type(grams, '200');

    // Then the line says about 248 kcal over its 1840 kcal budget
    await waitFor(() =>
      expect(
        screen.queryByText(/^This puts you about 248\skcal over your 1840\skcal budget\.$/),
      ).toBeOnTheScreen(),
    );
  });

  it('saves 150 g of a 180 g entry as 150/180 of the calories and protein it was logged with', async () => {
    // Given 180 g of oats logged on the 24th (529.2 kcal and 23.4 g protein), and Correct entry open on it
    const entries = new InMemoryEntryStore([OATS]);
    await entries.add(weighedEntry(OATS, 180, '2026-11-24'));
    const user = userEvent.setup();
    await openCorrectEntry(entries, 1);
    const grams = await screen.findByLabelText('Weight (g)');

    // When the weight is changed to 150 and Save changes is pressed
    await user.clear(grams);
    await user.type(grams, '150');
    await user.press(screen.getByRole('button', { name: 'Save changes' }));

    // Then the entry is 150 g with 441 kcal and 19.5 g protein (150/180 of those logged)
    await waitFor(async () => {
      const [saved] = await entries.listOn('2026-11-24');
      expect(saved).toMatchObject({ id: 1, grams: 150 });
      expect(saved?.calories).toBeCloseTo(441, 6);
      expect(saved?.protein).toBeCloseTo(19.5, 6);
    });
  });

  it('opens an Estimated Entry that states a protein at that protein', async () => {
    // Given an estimate of 300 kcal that states 12 g of protein
    const entries = new InMemoryEntryStore();
    await entries.add(estimatedEntry({ label: 'snack', calories: 300, protein: 12 }, '2026-11-24'));

    // When Correct entry opens on it
    await openCorrectEntry(entries, 1);

    // Then its protein field holds 12
    expect(await screen.findByLabelText('Protein (optional)')).toHaveDisplayValue('12');
  });

  it('is left by Cancel, without asking, when nothing was changed', async () => {
    // Given Correct entry open over the first page on 180 g of oats, nothing changed
    const entries = new InMemoryEntryStore([OATS]);
    await entries.add(weighedEntry(OATS, 180, '2026-11-24'));
    const ask = new ScriptedAsk();
    const user = userEvent.setup();
    await renderRouter(
      { _layout: () => <Stack />, index: () => null, 'correct-entry': CorrectEntry },
      {
        initialUrl: '/',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders clock={atNoon()} entries={entries} ask={ask}>
            {children}
          </TestProviders>
        ),
      },
    );
    await act(async () => router.push('/correct-entry?id=1'));
    expect(await screen.findByLabelText('Weight (g)')).toHaveDisplayValue('180');

    // When Cancel is pressed
    await user.press(screen.getByRole('button', { name: 'Cancel' }));

    // Then the form is gone, and nothing asked
    await waitFor(() => expect(screen.queryByLabelText('Weight (g)')).not.toBeOnTheScreen());
    expect(ask.question).toBeUndefined();
  });

  it('says an estimate’s label is missing beside the field once it is left, before any save', async () => {
    // Given Correct entry open on an estimate labelled pub lunch
    const entries = new InMemoryEntryStore();
    await entries.add(estimatedEntry({ label: 'pub lunch', calories: 850 }, '2026-11-24'));
    const user = userEvent.setup();
    await openCorrectEntry(entries, 1);
    const label = await screen.findByLabelText('Label');

    // When the label is emptied and the field is left
    await user.clear(label);
    fireEvent(label, 'blur');

    // Then the field says so, and nothing was pressed to save
    expect(await screen.findByText('Enter a label for this entry')).toBeOnTheScreen();
  });

  it('says a weight is missing beside the field once it is left, before any save', async () => {
    // Given Correct entry open on 180 g of oats
    const entries = new InMemoryEntryStore([OATS]);
    await entries.add(weighedEntry(OATS, 180, '2026-11-24'));
    const user = userEvent.setup();
    await openCorrectEntry(entries, 1);
    const grams = await screen.findByLabelText('Weight (g)');

    // When the weight is emptied and the field is left
    await user.clear(grams);
    fireEvent(grams, 'blur');

    // Then the field says so, and nothing was pressed to save
    expect(await screen.findByText('Enter the weight in grams')).toBeOnTheScreen();
  });

  it('says it could not load the entries, with Retry, and opens the form on Retry', async () => {
    // Given 180 g of oats logged on the 24th, and the entries cannot be read
    const entries = new InMemoryEntryStore([OATS]);
    await entries.add(weighedEntry(OATS, 180, '2026-11-24'));
    entries.unreadable = true;
    const user = userEvent.setup();

    // When Correct entry opens on it, and Retry is pressed once they can be read
    await openCorrectEntry(entries, 1);
    expect(await screen.findByText('Couldn’t load your entries')).toBeOnTheScreen();
    entries.unreadable = false;
    await user.press(screen.getByRole('button', { name: 'Retry' }));

    // Then the form opens on the oats
    expect(await screen.findByLabelText('Weight (g)')).toHaveDisplayValue('180');
  });

  it('can be left by Cancel when the entries could not be loaded', async () => {
    // Given Correct entry open over the first page, and the entries cannot be read
    const entries = new InMemoryEntryStore([OATS]);
    await entries.add(weighedEntry(OATS, 180, '2026-11-24'));
    entries.unreadable = true;
    const user = userEvent.setup();
    await renderRouter(
      { _layout: () => <Stack />, index: () => null, 'correct-entry': CorrectEntry },
      {
        initialUrl: '/',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders clock={atNoon()} entries={entries}>
            {children}
          </TestProviders>
        ),
      },
    );
    await act(async () => router.push('/correct-entry?id=1'));
    expect(await screen.findByText('Couldn’t load your entries')).toBeOnTheScreen();

    // When Cancel is pressed
    await user.press(screen.getByRole('button', { name: 'Cancel' }));

    // Then the page is gone
    await waitFor(() =>
      expect(screen.queryByText('Couldn’t load your entries')).not.toBeOnTheScreen(),
    );
  });

  it('opens an Estimated Entry that states a protein of 0 at 0, not blank', async () => {
    // Given an estimate of 120 kcal that states 0 g of protein
    const entries = new InMemoryEntryStore();
    await entries.add(
      estimatedEntry({ label: 'black coffee', calories: 120, protein: 0 }, '2026-11-24'),
    );

    // When Correct entry opens on it
    await openCorrectEntry(entries, 1);

    // Then its protein field holds 0, a known zero and not a Not stated
    expect(await screen.findByLabelText('Protein (optional)')).toHaveDisplayValue('0');
  });

  it('names the food of a Weighed Entry as the page’s first line, above its weight', async () => {
    // Given 180 g of rolled OATS logged on the 24th
    const entries = new InMemoryEntryStore([OATS]);
    await entries.add(weighedEntry(OATS, 180, '2026-11-24'));

    // When Correct entry opens on it
    await openCorrectEntry(entries, 1);

    // Then the page has a heading naming the food, as it is shown everywhere
    expect(await screen.findByRole('header', { name: 'Rolled oats' })).toBeOnTheScreen();
  });

  it('opens the other entry’s grams, not the first entry’s, when a link puts another entry on the page', async () => {
    // Given 180 g and 50 g of oats logged on the 24th, and Correct entry open on the first
    const entries = new InMemoryEntryStore([OATS]);
    await entries.add(weighedEntry(OATS, 180, '2026-11-24'));
    await entries.add(weighedEntry(OATS, 50, '2026-11-24'));
    await openCorrectEntry(entries, 1);
    expect(await screen.findByLabelText('Weight (g)')).toHaveDisplayValue('180');

    // When the page is pointed at the second
    await act(async () => router.setParams({ id: '2' }));

    // Then the form holds the second entry's 50, which is what a save would correct
    await waitFor(() => expect(screen.getByLabelText('Weight (g)')).toHaveDisplayValue('50'));
  });
});
