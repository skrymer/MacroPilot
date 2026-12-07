import { screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { TestProviders } from '@/components/TestProviders';
import { estimatedEntry, weighedEntry } from '@/domain/entry';
import { ScriptedClock } from '@/lifecycle/ScriptedClock';
import { InMemoryEntryStore } from '@/storage/InMemoryEntryStore';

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
    { index: () => null, 'correct-entry': CorrectEntry },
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
});
