import { act, screen, waitFor } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { TestProviders } from '@/components/TestProviders';
import type { WeighIn } from '@/domain/weighIn';
import { ScriptedClock } from '@/lifecycle/ScriptedClock';
import { InMemoryWeighInStore } from '@/storage/InMemoryWeighInStore';

import TodayStack from './(tabs)/(today)/_layout';
import Today from './(tabs)/(today)/index';
import Seed from './seed';

// A file of its own: the router keeps the last test's route, and this one opens Today first.
describe('Seed under an open Today', () => {
  it('tells the change though an open Today catches up between the seed’s writes', async () => {
    // Given Today open on 24 November 2026, and weigh-ins whose second write waits (#452)
    const clock = new ScriptedClock();
    clock.advance(Date.UTC(2026, 10, 24, 12));
    let release = () => {};
    const waited = new Promise<void>((resolve) => (release = resolve));
    let writes = 0;
    const weighIns = new (class extends InMemoryWeighInStore {
      override async save(weighIn: WeighIn) {
        writes += 1;
        if (writes === 2) await waited;
        await super.save(weighIn);
      }
    })();
    await renderRouter(
      {
        _layout: () => <Stack />,
        '(tabs)/(today)/_layout': TodayStack,
        '(tabs)/(today)/index': Today,
        log: () => null,
        seed: Seed,
      },
      {
        initialUrl: '/',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders clock={clock} weighIns={weighIns}>
            {children}
          </TestProviders>
        ),
      },
    );
    await screen.findByRole('header', { name: 'Today' });

    // When a link asks for Setup a week ago at 82 kg and 90 kg today, and Today reads all it can
    // before the second weigh-in is kept
    await act(async () => router.push('/seed?setupWeekAgo=82&weighToday=90'));
    await waitFor(() => expect(writes).toBe(2));
    await act(async () => {
      for (let tick = 0; tick < 50; tick++) await Promise.resolve();
    });
    await act(async () => release());

    // Then Today tells the review that the catch-up ran
    expect(await screen.findByText('Your weekly review changed your targets')).toBeOnTheScreen();
  });
});
