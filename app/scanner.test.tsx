import { act, fireEvent, screen } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { ScriptedScanner } from '@/components/ScriptedScanner';
import { TestProviders } from '@/components/TestProviders';

import AddFood from './add-food';
import Scanner from './scanner';

/** Opens the scanner page over Add food, as Scan barcode does. */
const openScanner = async (scanner: ScriptedScanner) => {
  await renderRouter(
    { _layout: () => <Stack />, 'add-food': AddFood, scanner: Scanner },
    {
      initialUrl: '/add-food',
      wrapper: ({ children }: { children: ReactNode }) => (
        <TestProviders scanner={scanner}>{children}</TestProviders>
      ),
    },
  );
  await screen.findByRole('button', { name: 'Scan barcode' });
  await act(() => router.push('/scanner'));
};

describe('The scanner page', () => {
  it('says where to point the camera', async () => {
    // Given nothing

    // When the scanner page opens
    await openScanner(new ScriptedScanner());

    // Then it says to point the camera at the barcode
    expect(await screen.findByText('Point the camera at the barcode')).toBeOnTheScreen();
  });

  it('hands back the barcode the camera reads', async () => {
    // Given a scan begun, and its page open
    const scanner = new ScriptedScanner();
    const scanned = scanner.scan();
    await openScanner(scanner);

    // When the camera reads the barcode on a pot of Skyr
    await act(async () =>
      fireEvent(screen.getByLabelText('Camera. Point it at the barcode'), 'barcodeScanned', {
        nativeEvent: { type: 'ean13', data: '5711953068881' },
      }),
    );

    // Then the scan gives that barcode
    await expect(scanned).resolves.toBe('5711953068881');
  });
});
