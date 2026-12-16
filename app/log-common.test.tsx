import { screen, userEvent } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { TestProviders } from '@/components/TestProviders';
import { ScriptedClock } from '@/lifecycle/ScriptedClock';
import { InMemoryEntryStore } from '@/storage/InMemoryEntryStore';
import { InMemoryFoodStore } from '@/storage/InMemoryFoodStore';

import Log from './log';
import LogFood from './log-food';

const SOUP = { name: 'Broccoli soup', macros: { protein: 3, carbohydrate: 5, fat: 2 } };

/** Noon on 16 December 2026, on a phone in UTC. */
const atNoon = () => {
  const clock = new ScriptedClock();
  clock.advance(Date.UTC(2026, 11, 16, 12));
  return clock;
};

/** A store of `kept` foods, and one of entries of them that makes a Common food's Food in it. */
const storesOf = async (...kept: (typeof SOUP)[]) => {
  const foods = new InMemoryFoodStore();
  for (const food of kept) await foods.add(food);
  return { foods, entries: new InMemoryEntryStore() };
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
});
