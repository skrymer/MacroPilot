import { screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { TestProviders } from '@/components/TestProviders';
import { ScriptedClock } from '@/lifecycle/ScriptedClock';
import { InMemoryWeighInStore } from '@/storage/InMemoryWeighInStore';

import ProgressStack from './_layout';
import History from './history';

/** Noon on 28 November 2026, on a phone in UTC. */
const onTheDay = () => {
  const clock = new ScriptedClock();
  clock.advance(Date.UTC(2026, 10, 28, 12));
  return clock;
};

/** Opens the app on History, over the weigh-ins given. */
const openHistory = (weighIns = new InMemoryWeighInStore(), clock = onTheDay()) =>
  renderRouter(
    {
      '(progress)/_layout': ProgressStack,
      '(progress)/progress': () => null,
      '(progress)/history': History,
      'log-weight': () => null,
    },
    {
      initialUrl: '/history',
      wrapper: ({ children }: { children: ReactNode }) => (
        <TestProviders weighIns={weighIns} clock={clock}>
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

  it('opens with today picked', async () => {
    // Given 28 November 2026

    // When the user opens History
    await openHistory();

    // Then Saturday 28 November is the picked day
    expect(await screen.findByRole('button', { name: 'Sat 28 Nov' })).toBeSelected();
  });
});
