import { act, screen, userEvent } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { ScriptedScanner } from '@/components/ScriptedScanner';
import { TestProviders } from '@/components/TestProviders';

import Foods from './(tabs)/(foods)/foods';
import AddFood from './add-food';
import Scanned from './scanned';
import Scanner from './scanner';

describe('The scanned link, for flows', () => {
  it('hands the open scan the barcode it names', async () => {
    // Given a scan begun, its page open over Add food over Foods
    const scanner = new ScriptedScanner();
    const scanned = scanner.scan();
    await renderRouter(
      {
        _layout: () => <Stack />,
        '(tabs)/(foods)/foods': Foods,
        'add-food': AddFood,
        scanner: Scanner,
        scanned: Scanned,
      },
      {
        initialUrl: '/foods',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders scanner={scanner}>{children}</TestProviders>
        ),
      },
    );
    await act(() => router.push('/add-food'));
    await act(() => router.push('/scanner'));

    // When the link names the barcode on a pot of Skyr
    await act(() => router.push('/scanned?barcode=5711953068881'));

    // Then the scan gives that barcode
    await expect(scanned).resolves.toBe('5711953068881');
  });

  it('goes back to Add food, which shows the barcode', async () => {
    // Given Scan barcode pressed on Add food over Foods, and the scanner page open
    const scanner = new ScriptedScanner();
    await renderRouter(
      {
        _layout: () => <Stack />,
        '(tabs)/(foods)/foods': Foods,
        'add-food': AddFood,
        scanner: Scanner,
        scanned: Scanned,
      },
      {
        initialUrl: '/foods',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders scanner={scanner}>{children}</TestProviders>
        ),
      },
    );
    await act(() => router.push('/add-food'));
    await userEvent.setup().press(await screen.findByRole('button', { name: 'Scan barcode' }));
    await act(() => router.push('/scanner'));

    // When the link names the barcode on a pot of Skyr
    await act(() => router.push('/scanned?barcode=5711953068881'));

    // Then Add food is showing, with that barcode
    expect(await screen.findByText('Barcode 5711953068881')).toBeOnTheScreen();
    expect(screen.queryByText('Point the camera at the barcode')).not.toBeOnTheScreen();
  });
});
