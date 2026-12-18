import { act, screen, userEvent, within } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { TestProviders } from '@/components/TestProviders';
import { weighedEntry } from '@/domain/entry';
import { ScriptedClock } from '@/lifecycle/ScriptedClock';
import { InMemoryEntryStore } from '@/storage/InMemoryEntryStore';
import { InMemoryFoodStore } from '@/storage/InMemoryFoodStore';
import { InMemoryRecipeStore } from '@/storage/InMemoryRecipeStore';

import Log from './log';
import LogFood from './log-food';

const OATS = { name: 'rolled OATS', macros: { protein: 13, carbohydrate: 20, fat: 18 } };
const COFFEE = { name: 'coffee', macros: { protein: 0, carbohydrate: 0, fat: 0 } };

/** Noon on 24 November 2026, on a phone in UTC. */
const atNoon = () => {
  const clock = new ScriptedClock();
  clock.advance(Date.UTC(2026, 10, 24, 12));
  return clock;
};

/** Oats and coffee kept, and a store of entries of them. */
const aCatalog = async () => {
  const foods = new InMemoryFoodStore();
  await foods.add(OATS);
  await foods.add(COFFEE);
  const kept = await foods.list();
  return { foods, entries: new InMemoryEntryStore(kept), kept };
};

/** Opens Log over those stores. */
const openLog = (
  stores: { foods: InMemoryFoodStore; entries: InMemoryEntryStore },
  clock = atNoon(),
) =>
  renderRouter(
    { _layout: () => <Stack />, log: Log, 'log-food': LogFood },
    {
      initialUrl: '/log',
      wrapper: ({ children }: { children: ReactNode }) => (
        <TestProviders clock={clock} {...stores}>
          {children}
        </TestProviders>
      ),
    },
  );

describe('Frequent foods on Log', () => {
  it('offers a food weighed in the last 30 days as a tile, heard as Log and its name', async () => {
    // Given rolled oats weighed today
    const { kept, ...stores } = await aCatalog();
    const oats = kept.find(({ name }) => name === 'rolled OATS')!;
    await stores.entries.add(weighedEntry(oats, 80, '2026-11-24'));

    // When Log opens
    await openLog(stores);

    // Then the oats are a tile
    expect(await screen.findByRole('button', { name: 'Log Rolled oats' })).toBeOnTheScreen();
  });

  it('offers a weighed Recipe logged in the last 30 days as a tile, as any Food', async () => {
    // Given Oats, Chilli of 100 g of it weighed at 250 g cooked, and 300 g of Chilli logged today
    const foods = new InMemoryFoodStore();
    await foods.add(OATS);
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.weigh(await recipes.keep('Chilli', 1, 100), 250, []);
    const kept = await foods.list();
    const entries = new InMemoryEntryStore(kept);
    const chilli = kept.find(({ name }) => name === 'Chilli')!;
    await entries.add(weighedEntry(chilli, 300, '2026-11-24'));
    const stores = { foods, recipes, entries };

    // When Log opens
    await openLog(stores);

    // Then Chilli is a tile of Frequent foods
    expect(await screen.findByRole('button', { name: 'Log Chilli' })).toBeOnTheScreen();
  });

  it('shows a tile’s kcal and protein per 100 g', async () => {
    // Given rolled oats weighed today: 294 kcal and 13 g protein per 100 g
    const { kept, ...stores } = await aCatalog();
    const oats = kept.find(({ name }) => name === 'rolled OATS')!;
    await stores.entries.add(weighedEntry(oats, 80, '2026-11-24'));

    // When Log opens
    await openLog(stores);

    // Then its tile carries both figures
    const tile = await screen.findByRole('button', { name: 'Log Rolled oats' });
    expect(
      within(tile).getByText(`294${String.fromCharCode(0xa0)}kcal`, { normalizer: (text) => text }),
    ).toBeOnTheScreen();
    expect(within(tile).getByText('13 g protein per 100 g')).toBeOnTheScreen();
  });

  it('hides Frequent foods while the filter is on, and shows them again once it is cleared', async () => {
    // Given rolled oats weighed today, a tile on Log, and the filter typed
    const { kept, ...stores } = await aCatalog();
    const oats = kept.find(({ name }) => name === 'rolled OATS')!;
    await stores.entries.add(weighedEntry(oats, 80, '2026-11-24'));
    await openLog(stores);
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Filter foods'), 'oat');
    expect(screen.queryByRole('button', { name: 'Log Rolled oats' })).not.toBeOnTheScreen();

    // When the filter is cleared
    await user.press(screen.getByRole('button', { name: 'Clear filter' }));

    // Then the tile is back
    expect(await screen.findByRole('button', { name: 'Log Rolled oats' })).toBeOnTheScreen();
  });

  it('says nothing has been logged in 30 days, where there are foods but no rotation', async () => {
    // Given oats weighed 30 days before today, just outside the window
    const { kept, ...stores } = await aCatalog();
    const oats = kept.find(({ name }) => name === 'rolled OATS')!;
    await stores.entries.add(weighedEntry(oats, 80, '2026-10-25'));

    // When Log opens
    await openLog(stores);

    // Then it says so, with no tile
    expect(
      await screen.findByText(
        'Nothing logged in the last 30 days, so there is no rotation to show yet.',
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Log Rolled oats' })).not.toBeOnTheScreen();
  });

  it('says nothing of frequent foods when every Food logged in 30 days is held back, as a Retired one is', async () => {
    // Given oats weighed today and then deleted, so Retired, and coffee still kept
    const { kept, ...stores } = await aCatalog();
    const oats = kept.find(({ name }) => name === 'rolled OATS')!;
    await stores.entries.add(weighedEntry(oats, 80, '2026-11-24'));
    await stores.foods.delete(oats.id);

    // When Log opens
    await openLog(stores);

    // Then coffee is listed, with neither Frequent foods nor words saying nothing was logged
    expect(await screen.findByText('Coffee')).toBeOnTheScreen();
    expect(screen.queryByText(/^Nothing logged in the last 30 days/)).not.toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'Frequent foods' })).not.toBeOnTheScreen();
  });

  it('says frequent foods could not be read, with Retry, and the list still logs', async () => {
    // Given entries that cannot be read
    const { kept: _kept, ...stores } = await aCatalog();
    stores.entries.unreadable = true;

    // When Log opens
    await openLog(stores);

    // Then it says so, and the oats are still there to log
    expect(await screen.findByText('Couldn’t load your frequent foods')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Log Rolled oats, / })).toBeOnTheScreen();
  });

  it('puts a food weighed for the first time among the tiles, once Log is back', async () => {
    // Given Log open on foods with nothing logged
    const { kept: _kept, ...stores } = await aCatalog();
    await openLog(stores);
    const user = userEvent.setup();
    await screen.findByText(
      'Nothing logged in the last 30 days, so there is no rotation to show yet.',
    );

    // When the oats are weighed from the list
    await user.press(screen.getByRole('button', { name: /^Log Rolled oats, / }));
    await user.type(await screen.findByLabelText('Weight (g)'), '80');
    await user.press(screen.getByRole('button', { name: 'Log entry' }));

    // Then they are a tile on Log
    expect(await screen.findByRole('button', { name: 'Log Rolled oats' })).toBeOnTheScreen();
  });

  it('heads the tiles Frequent foods, in rank order', async () => {
    // Given coffee weighed once and oats twice today
    const { kept, ...stores } = await aCatalog();
    const [coffee, oats] = kept;
    await stores.entries.add(weighedEntry(coffee!, 250, '2026-11-24'));
    await stores.entries.add(weighedEntry(oats!, 80, '2026-11-24'));
    await stores.entries.add(weighedEntry(oats!, 40, '2026-11-24'));

    // When Log opens
    await openLog(stores);

    // Then the tiles stand under their heading, the oats first
    expect(await screen.findByRole('header', { name: 'Frequent foods' })).toBeOnTheScreen();
    const tiles = screen.getAllByRole('button', { name: /^Log (Rolled oats|Coffee)$/ });
    expect(tiles).toHaveLength(2);
    expect(tiles[0]).toHaveAccessibleName('Log Rolled oats');
    expect(tiles[1]).toHaveAccessibleName('Log Coffee');
  });

  it('moves its 30 days on at midnight with Log open', async () => {
    // Given oats weighed only on 26 October, the first of the 30 days, and Log open at 23:59:50 on 24 November
    const { kept, ...stores } = await aCatalog();
    const oats = kept.find(({ name }) => name === 'rolled OATS')!;
    await stores.entries.add(weighedEntry(oats, 80, '2026-10-26'));
    const clock = new ScriptedClock();
    clock.advance(Date.UTC(2026, 10, 24, 23, 59, 50));
    await openLog(stores, clock);
    await screen.findByRole('button', { name: 'Log Rolled oats' });

    // When midnight passes, and Log looks at the clock again
    await act(async () => clock.advance(20_000));

    // Then 26 October is outside the 30 days, and nothing is left to show
    expect(
      await screen.findByText(
        'Nothing logged in the last 30 days, so there is no rotation to show yet.',
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Log Rolled oats' })).not.toBeOnTheScreen();
  });

  it('reads frequent foods again on their Retry', async () => {
    // Given oats weighed today, entries unreadable on opening and readable since
    const { kept, ...stores } = await aCatalog();
    const oats = kept.find(({ name }) => name === 'rolled OATS')!;
    await stores.entries.add(weighedEntry(oats, 80, '2026-11-24'));
    stores.entries.unreadable = true;
    await openLog(stores);
    await screen.findByText('Couldn’t load your frequent foods');
    stores.entries.unreadable = false;
    const user = userEvent.setup();

    // When Retry is pressed
    await user.press(screen.getByRole('button', { name: 'Retry' }));

    // Then the oats are a tile
    expect(await screen.findByRole('button', { name: 'Log Rolled oats' })).toBeOnTheScreen();
  });

  it('keeps Frequent foods for a query of spaces, which is no filter', async () => {
    // Given rolled oats weighed today, a tile on Log
    const { kept, ...stores } = await aCatalog();
    const oats = kept.find(({ name }) => name === 'rolled OATS')!;
    await stores.entries.add(weighedEntry(oats, 80, '2026-11-24'));
    await openLog(stores);
    const user = userEvent.setup();

    // When only spaces are typed in the filter
    await user.type(await screen.findByLabelText('Filter foods'), '   ');

    // Then the tile stays
    expect(screen.getByRole('button', { name: 'Log Rolled oats' })).toBeOnTheScreen();
  });

  it('says nothing of frequent foods on an empty catalog', async () => {
    // Given no foods kept
    const stores = { foods: new InMemoryFoodStore(), entries: new InMemoryEntryStore() };

    // When Log opens
    await openLog(stores);

    // Then it says there are no foods yet, with neither Frequent foods nor its empty words
    expect(
      await screen.findByText(
        'No foods yet. Type a food’s name to find a common food, or add one from Foods.',
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByText(/^Nothing logged in the last 30 days/)).not.toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'Frequent foods' })).not.toBeOnTheScreen();
  });

  it('answers an empty catalog with its dead end alone, no frequent foods’ fault above it', async () => {
    // Given no foods kept, and entries that cannot be read
    const stores = { foods: new InMemoryFoodStore(), entries: new InMemoryEntryStore() };
    stores.entries.unreadable = true;

    // When Log opens
    await openLog(stores);

    // Then it says there are no foods yet, and nothing of frequent foods
    expect(
      await screen.findByText(
        'No foods yet. Type a food’s name to find a common food, or add one from Foods.',
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByText('Couldn’t load your frequent foods')).not.toBeOnTheScreen();
  });

  it('opens a tile’s food for its grams', async () => {
    // Given rolled oats weighed today, a tile on Log
    const { kept, ...stores } = await aCatalog();
    const oats = kept.find(({ name }) => name === 'rolled OATS')!;
    await stores.entries.add(weighedEntry(oats, 80, '2026-11-24'));
    await openLog(stores);
    const user = userEvent.setup();

    // When the tile is pressed
    await user.press(await screen.findByRole('button', { name: 'Log Rolled oats' }));

    // Then the oats' grams page is open
    expect(await screen.findByLabelText('Weight (g)')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Rolled oats' })).toBeOnTheScreen();
  });
});
