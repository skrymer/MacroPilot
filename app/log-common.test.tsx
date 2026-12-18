import { act, screen, userEvent, within } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { ScriptedAsk } from '@/components/ScriptedAsk';
import { TestProviders } from '@/components/TestProviders';
import type { NewFood } from '@/domain/food';
import { ScriptedClock } from '@/lifecycle/ScriptedClock';
import { InMemoryEntryStore } from '@/storage/InMemoryEntryStore';
import { InMemoryFoodStore } from '@/storage/InMemoryFoodStore';

import Log from './log';
import LogFood from './log-food';

const SOUP = { name: 'Broccoli soup', macros: { protein: 3, carbohydrate: 5, fat: 2 } };

/** Broccoli made a Food from the catalog's Broccoli (F001905), at its figures. */
const MADE_BROCCOLI = {
  name: 'Broccoli',
  macros: { protein: 4, carbohydrate: 1.2, fat: 0.4, fibre: 3.5 },
  commonKey: 'F001905',
};

/** Noon on 16 December 2026, on a phone in UTC. */
const atNoon = () => {
  const clock = new ScriptedClock();
  clock.advance(Date.UTC(2026, 11, 16, 12));
  return clock;
};

/** A store of `kept` foods, and one of entries of them that makes a Common food's Food in it. */
const storesOf = async (...kept: NewFood[]) => {
  const foods = new InMemoryFoodStore();
  for (const food of kept) await foods.add(food);
  return { foods, entries: new InMemoryEntryStore() };
};

/** Opens Log over those stores. */
const openLog = (stores: {
  foods: InMemoryFoodStore;
  entries: InMemoryEntryStore;
  ask?: ScriptedAsk;
}) =>
  renderRouter(
    { _layout: () => <Stack />, log: Log, 'log-food': LogFood },
    {
      initialUrl: '/log',
      wrapper: ({ children }: { children: ReactNode }) => (
        <TestProviders clock={atNoon()} {...stores}>
          {children}
        </TestProviders>
      ),
    },
  );

describe('Log’s Common foods', () => {
  it('heads the Common foods that match what is typed', async () => {
    // Given Log open on the user's broccoli soup
    await openLog(await storesOf(SOUP));
    const user = userEvent.setup();

    // When "broc" is typed in the filter
    await user.type(await screen.findByLabelText('Filter foods'), 'broc');

    // Then a card headed Common foods stands, its heading read as one
    expect(await screen.findByRole('header', { name: 'Common foods' })).toBeOnTheScreen();
  });

  it('lists the matching Foods under their heading, then the Common foods card below them', async () => {
    // Given Log open on the user's broccoli soup
    await openLog(await storesOf(SOUP));
    const user = userEvent.setup();

    // When "broc" is typed in the filter
    await user.type(await screen.findByLabelText('Filter foods'), 'broc');

    // Then the soup is still listed, and Matching foods is headed before Common foods
    expect(await screen.findByRole('button', { name: /^Log Broccoli soup, / })).toBeOnTheScreen();
    const [first, second, ...more] = screen.getAllByRole('header', {
      name: /^(Matching foods|Common foods)$/,
    });
    expect(first).toHaveTextContent('Matching foods');
    expect(second).toHaveTextContent('Common foods');
    expect(more).toEqual([]);
  });

  it('lists a matching Common food in Log’s row, with its kcal and protein per 100 g, heard as Log', async () => {
    // Given Log open on the user's broccoli soup, and the catalog's Broccoli (F001905: 4 g protein,
    // 1.2 g available carbohydrate, 0.4 g fat and 3.5 g fibre per 100 g)
    await openLog(await storesOf(SOUP));
    const user = userEvent.setup();

    // When "broc" is typed in the filter
    await user.type(await screen.findByLabelText('Filter foods'), 'broc');

    // Then the catalog's Broccoli is offered at 31 kcal (4 × 4 + 1.2 × 4 + 0.4 × 9 + 3.5 × 2 = 31.4)
    // and 4 g protein per 100 g
    const row = await screen.findByRole('button', {
      name: 'Log Broccoli, 31 calories, 4 grams of protein per 100 grams',
    });
    expect(within(row).getByText('Broccoli')).toBeOnTheScreen();
    expect(within(row).getByText(/^31\skcal$/)).toBeOnTheScreen();
    expect(within(row).getByText(/^4\sg protein per 100\sg$/)).toBeOnTheScreen();
  });

  it('asks for the grams of a Common food pressed, with none stated yet', async () => {
    // Given Log filtered to "broc"
    await openLog(await storesOf(SOUP));
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Filter foods'), 'broc');

    // When the catalog's Broccoli is pressed
    await user.press(await screen.findByRole('button', { name: /^Log Broccoli, 31/ }));

    // Then its form names it, and its grams are blank rather than a figure
    expect(await screen.findByRole('header', { name: 'Broccoli' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Weight (g)')).toHaveDisplayValue('');
  });

  it('lists the matching Common foods alone where none of the user’s Foods match', async () => {
    // Given Log open on the user's oats alone
    await openLog(
      await storesOf({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } }),
    );
    const user = userEvent.setup();

    // When "broc" is typed in the filter
    await user.type(await screen.findByLabelText('Filter foods'), 'broc');

    // Then the catalog's Broccoli is offered under Common foods, with no word that nothing matched
    expect(await screen.findByRole('button', { name: /^Log Broccoli, 31/ })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Common foods' })).toBeOnTheScreen();
    expect(screen.queryByText('No foods match “broc”.')).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Log Oats/ })).not.toBeOnTheScreen();
  });

  it('logs the grams of a Common food, makes it a Food linked to it, and says so on Log', async () => {
    // Given the catalog's Broccoli pressed on Log, beside the user's broccoli soup, and 150 g typed
    const stores = await storesOf(SOUP);
    await openLog(stores);
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Filter foods'), 'broc');
    await user.press(await screen.findByRole('button', { name: /^Log Broccoli, 31/ }));
    await user.type(await screen.findByLabelText('Weight (g)'), '150');

    // When the user logs it
    await user.press(screen.getByRole('button', { name: 'Log entry' }));

    // Then Log names it, at 47 kcal (31.4 × 1.5 = 47.1) and 6 g protein (4 × 1.5), Broccoli is a Food
    // linked to the catalog's, and the Entry is of it on the phone's day
    expect(await screen.findByText('Logged: Broccoli')).toBeOnTheScreen();
    expect(screen.getByText('150 g, 47 kcal, 6 g protein')).toBeOnTheScreen();
    expect(await stores.foods.list()).toEqual([
      expect.objectContaining({ id: 2, name: 'Broccoli', commonKey: 'F001905' }),
      expect.objectContaining({ id: 1, name: 'Broccoli soup' }),
    ]);
    expect(await stores.entries.listOn('2026-12-16')).toEqual([
      expect.objectContaining({ foodId: 2, grams: 150, name: 'Broccoli' }),
    ]);
  });

  it('makes the user’s first Food of a Common food found by typing on an empty catalog', async () => {
    // Given Log open with no foods kept, "carrot" typed in the filter, the catalog's Carrot (F002276)
    // pressed under Common foods, and 100 g typed
    const stores = await storesOf();
    await openLog(stores);
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Filter foods'), 'carrot');
    expect(await screen.findByRole('header', { name: 'Common foods' })).toBeOnTheScreen();
    await user.press(await screen.findByRole('button', { name: /^Log Carrot, 35/ }));
    await user.type(await screen.findByLabelText('Weight (g)'), '100');

    // When the user logs it
    await user.press(screen.getByRole('button', { name: 'Log entry' }));

    // Then Log names it, Carrot (0.6 × 4 + 6.6 × 4 + 0 × 9 + 3.2 × 2 = 35.2 kcal) is the user's one
    // Food, linked to the catalog's, and the Entry is of it on the phone's day
    expect(await screen.findByText('Logged: Carrot')).toBeOnTheScreen();
    expect(await stores.foods.list()).toEqual([
      expect.objectContaining({ id: 1, name: 'Carrot', commonKey: 'F002276' }),
    ]);
    expect(await stores.entries.listOn('2026-12-16')).toEqual([
      expect.objectContaining({ foodId: 1, grams: 100, name: 'Carrot' }),
    ]);
  });
});

describe('Log’s Common foods, made a Food', () => {
  it('lists a Common food made a Food only among the user’s Foods', async () => {
    // Given Broccoli made a Food from the catalog's Broccoli (F001905), beside the user's broccoli soup
    await openLog(await storesOf(SOUP, MADE_BROCCOLI));
    const user = userEvent.setup();

    // When "broc" is typed in the filter
    await user.type(await screen.findByLabelText('Filter foods'), 'broc');

    // Then Broccoli is listed once, among the Foods first, and the catalog offers Broccoli, boiled and
    // Broccolini after them
    expect(await screen.findByRole('header', { name: 'Matching foods' })).toBeOnTheScreen();
    const rows = screen.getAllByRole('button', { name: /^Log Broccoli/ });
    expect(rows).toHaveLength(4);
    expect(rows[0]).toHaveAccessibleName(/^Log Broccoli, 31 calories/);
    expect(rows[1]).toHaveAccessibleName(/^Log Broccoli soup, /);
    expect(rows[2]).toHaveAccessibleName(/^Log Broccoli, boiled, /);
    expect(rows[3]).toHaveAccessibleName(/^Log Broccolini, /);
  });

  it('lists a Common food made a Food only as that Food, once it is renamed and corrected', async () => {
    // Given Broccoli made a Food from the catalog's Broccoli (F001905), then renamed Broccoli (Coles)
    // and its protein corrected to 20 g
    const stores = await storesOf(MADE_BROCCOLI);
    await stores.foods.update(1, {
      name: 'Broccoli (Coles)',
      macros: { protein: 20, carbohydrate: 1.2, fat: 0.4, fibre: 3.5 },
    });
    await openLog(stores);
    const user = userEvent.setup();

    // When "broc" is typed in the filter
    await user.type(await screen.findByLabelText('Filter foods'), 'broc');

    // Then Broccoli (Coles) is listed, shown in sentence case, at its own 95 kcal
    // (20 × 4 + 1.2 × 4 + 0.4 × 9 + 3.5 × 2 = 95.4), and the catalog offers only Broccoli, boiled and
    // Broccolini after it
    expect(await screen.findByRole('header', { name: 'Matching foods' })).toBeOnTheScreen();
    const rows = screen.getAllByRole('button', { name: /^Log Broccoli/ });
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveAccessibleName(/^Log Broccoli \(coles\), 95 calories/);
    const coles = screen.getByRole('button', { name: /^Log Broccoli \(coles\), 95 calories/ });
    expect(within(coles).getByText('Broccoli (coles)')).toBeOnTheScreen();
    expect(rows[1]).toHaveAccessibleName(/^Log Broccoli, boiled, /);
    expect(rows[2]).toHaveAccessibleName(/^Log Broccolini, /);
  });

  it('offers a Common food again once its Food is deleted, and logging it makes a new Food', async () => {
    // Given the user's broccoli soup (1), and Broccoli (2) made a Food from the catalog's Broccoli
    // (F001905), then deleted
    const stores = await storesOf(SOUP, MADE_BROCCOLI);
    await stores.foods.delete(2);
    await openLog(stores);
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Filter foods'), 'broc');

    // When the catalog's Broccoli, offered again under Common foods, is logged at 100 g
    await user.press(await screen.findByRole('button', { name: /^Log Broccoli, 31/ }));
    await user.type(await screen.findByLabelText('Weight (g)'), '100');
    await user.press(screen.getByRole('button', { name: 'Log entry' }));

    // Then a new Food, Broccoli (3), is made linked to it, and the Entry is of that Food
    expect(await screen.findByText('Logged: Broccoli')).toBeOnTheScreen();
    expect(await stores.foods.list()).toEqual([
      expect.objectContaining({ id: 3, name: 'Broccoli', commonKey: 'F001905' }),
      expect.objectContaining({ id: 1, name: 'Broccoli soup' }),
    ]);
    expect(await stores.entries.listOn('2026-12-16')).toEqual([
      expect.objectContaining({ foodId: 3, grams: 100, name: 'Broccoli' }),
    ]);
  });

  it('lists the user’s own Broccoli typed in by hand and the catalog’s Broccoli both', async () => {
    // Given the user's own Broccoli, typed in by hand with no link to the catalog: 2 g protein, 3 g
    // carbohydrate and no fat per 100 g
    await openLog(
      await storesOf({ name: 'Broccoli', macros: { protein: 2, carbohydrate: 3, fat: 0 } }),
    );
    const user = userEvent.setup();

    // When "broc" is typed in the filter
    await user.type(await screen.findByLabelText('Filter foods'), 'broc');

    // Then the user's Broccoli is listed at 20 kcal (2 × 4 + 3 × 4), and the catalog's Broccoli at 31
    // kcal after it, under Common foods
    expect(await screen.findByRole('header', { name: 'Common foods' })).toBeOnTheScreen();
    const rows = screen.getAllByRole('button', { name: /^Log Broccoli, / });
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveAccessibleName(/^Log Broccoli, 20 calories/);
    expect(rows[1]).toHaveAccessibleName(/^Log Broccoli, 31 calories/);
    expect(rows[2]).toHaveAccessibleName(/^Log Broccoli, boiled, /);
  });

  it('lists a Common food just logged only as the Food it made, back on Log', async () => {
    // Given the catalog's Broccoli pressed on Log, beside the user's broccoli soup, and 150 g typed
    await openLog(await storesOf(SOUP));
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Filter foods'), 'broc');
    await user.press(await screen.findByRole('button', { name: /^Log Broccoli, 31/ }));
    await user.type(await screen.findByLabelText('Weight (g)'), '150');

    // When the user logs it, and is back on Log
    await user.press(screen.getByRole('button', { name: 'Log entry' }));

    // Then, "broc" still typed, Broccoli is listed once, among the Foods first, and the catalog offers
    // Broccoli, boiled and Broccolini after them
    expect(await screen.findByText('Logged: Broccoli')).toBeOnTheScreen();
    expect(screen.getByLabelText('Filter foods')).toHaveDisplayValue('broc');
    const rows = await screen.findAllByRole('button', { name: /^Log Broccoli/ });
    expect(rows).toHaveLength(4);
    expect(rows[0]).toHaveAccessibleName(/^Log Broccoli, 31 calories/);
    expect(rows[1]).toHaveAccessibleName(/^Log Broccoli soup, /);
    expect(rows[2]).toHaveAccessibleName(/^Log Broccoli, boiled, /);
    expect(rows[3]).toHaveAccessibleName(/^Log Broccolini, /);
  });
});

describe('Log’s Common foods, unasked', () => {
  it('lists the user’s Foods and no Common food while nothing is typed', async () => {
    // Given the user's broccoli soup
    const stores = await storesOf(SOUP);

    // When Log opens, with nothing typed in its filter
    await openLog(stores);

    // Then the soup is listed, and no Common foods card or catalog row stands
    expect(await screen.findByRole('button', { name: /^Log Broccoli soup/ })).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'Common foods' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Log Broccoli, 31/ })).not.toBeOnTheScreen();
  });
});

describe('Log’s Common foods, under a Tag', () => {
  it('lists the Tag’s matching Foods and no Common food while a Tag is chosen', async () => {
    // Given the user's broccoli soup carrying Dinner, and "broc" typed in Log's filter
    const foods = new InMemoryFoodStore();
    await foods.add(SOUP, ['Dinner']);
    await openLog({ foods, entries: new InMemoryEntryStore() });
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Filter foods'), 'broc');

    // When Dinner is chosen
    await user.press(await screen.findByRole('radio', { name: 'Dinner' }));

    // Then the soup is listed, and no Common foods card or catalog row stands
    expect(await screen.findByRole('button', { name: /^Log Broccoli soup/ })).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'Common foods' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Log Broccoli, 31/ })).not.toBeOnTheScreen();
  });
});

describe('Log’s Common foods, cancelled', () => {
  it('cancels a Common food’s grams form back to Log, adding no Food and logging nothing', async () => {
    // Given the catalog's Broccoli pressed on Log, beside the user's broccoli soup
    const stores = await storesOf(SOUP);
    await openLog(stores);
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Filter foods'), 'broc');
    await user.press(await screen.findByRole('button', { name: /^Log Broccoli, 31/ }));
    await screen.findByLabelText('Weight (g)');

    // When the user cancels its form
    await user.press(screen.getByRole('button', { name: 'Cancel' }));

    // Then Log is there, saying nothing was logged; the soup is the one Food, and nothing is logged
    expect(await screen.findByRole('header', { name: 'Log' })).toBeOnTheScreen();
    expect(screen.queryByText(/^Logged/)).not.toBeOnTheScreen();
    expect((await stores.foods.list()).map(({ name }) => name)).toEqual(['Broccoli soup']);
    expect(await stores.entries.listOn('2026-12-16')).toEqual([]);
  });
});

describe('Log’s Common foods, unwritable', () => {
  it('keeps a Common food’s grams when the save fails, says so, and makes no Food', async () => {
    // Given the catalog's Broccoli pressed on Log over entries that cannot be written, and 150 g typed
    const stores = await storesOf(SOUP);
    stores.entries.unwritable = true;
    await openLog(stores);
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Filter foods'), 'broc');
    await user.press(await screen.findByRole('button', { name: /^Log Broccoli, 31/ }));
    await user.type(await screen.findByLabelText('Weight (g)'), '150');

    // When the user logs it
    await user.press(screen.getByRole('button', { name: 'Log entry' }));

    // Then the form says so and keeps the 150 g, and the soup is still the one Food
    expect(
      await screen.findByText('Could not save entry. What you typed is still here.'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Weight (g)')).toHaveDisplayValue('150');
    expect(screen.queryByText(/^Logged/)).not.toBeOnTheScreen();
    expect((await stores.foods.list()).map(({ name }) => name)).toEqual(['Broccoli soup']);
  });
});

describe('Log’s Common foods, left with grams typed', () => {
  it('asks Discard this entry? before a Common food’s form with grams typed is left, and keeps it when kept', async () => {
    // Given 150 g of the catalog's Broccoli typed
    const ask = new ScriptedAsk();
    await openLog({ ...(await storesOf(SOUP)), ask });
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Filter foods'), 'broc');
    await user.press(await screen.findByRole('button', { name: /^Log Broccoli, 31/ }));
    await user.type(await screen.findByLabelText('Weight (g)'), '150');

    // When the user cancels, and then keeps the form
    await user.press(screen.getByRole('button', { name: 'Cancel' }));
    expect(ask.question).toEqual({ title: 'Discard this entry?', loses: 'Discard' });
    await act(async () => ask.answer(false));

    // Then the form is there, with what was typed
    expect(screen.getByLabelText('Weight (g)')).toHaveDisplayValue('150');
  });
});

describe('Log’s Common foods, pressed twice', () => {
  it('makes one Food and logs one Entry however quickly a Common food’s button is pressed again', async () => {
    // Given 150 g of the catalog's Broccoli typed, over entries that take a while to write, and the
    // button pressed
    const stores = await storesOf(SOUP);
    const written = stores.entries.holdWrites();
    await openLog(stores);
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Filter foods'), 'broc');
    await user.press(await screen.findByRole('button', { name: /^Log Broccoli, 31/ }));
    await user.type(await screen.findByLabelText('Weight (g)'), '150');
    const button = screen.getByRole('button', { name: 'Log entry' });
    await user.press(button);

    // When it is pressed again before the entry is written
    await user.press(button);

    // Then one Broccoli Food is made beside the soup, and one Entry logged
    await act(async () => written());
    expect(await screen.findByText('Logged: Broccoli')).toBeOnTheScreen();
    expect((await stores.foods.list()).map(({ name }) => name)).toEqual([
      'Broccoli',
      'Broccoli soup',
    ]);
    expect(await stores.entries.listOn('2026-12-16')).toHaveLength(1);
  });
});
