import { screen } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { TestProviders } from '@/components/TestProviders';
import { weighedEntry } from '@/domain/entry';
import { ScriptedClock } from '@/lifecycle/ScriptedClock';
import { InMemoryEntryStore } from '@/storage/InMemoryEntryStore';
import { InMemoryFoodStore } from '@/storage/InMemoryFoodStore';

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
const openLog = (stores: { foods: InMemoryFoodStore; entries: InMemoryEntryStore }) =>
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
});
