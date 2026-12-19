import { act, fireEvent, screen, userEvent, waitFor } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { router, Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';
import { AccessibilityInfo } from 'react-native';

import { TestProviders } from '@/components/TestProviders';
import { ScriptedProductLookup } from '@/device/ScriptedProductLookup';
import { ScriptedScanner } from '@/device/ScriptedScanner';
import { InMemoryFoodStore } from '@/storage/InMemoryFoodStore';

import Foods from './(tabs)/(foods)/foods';
import AddFood from './add-food';
import Scanner from './scanner';

/** The catalog's Carrot, by its AFCD key (commonFoods.json). */
const CARROT_KEY = 'F002276';

/** The EAN-13 on a pot of Skyr. */
const SKYR_BARCODE = '5711953068881';

/**
 * Opens Add food over Foods, with the scanner page among the routes and quiet ports; filled from the
 * Common food keyed `common`, as a pick on the catalog's page opens it.
 */
const openAddFood = async (
  scanner: ScriptedScanner,
  {
    foods,
    products,
    common,
  }: { foods?: InMemoryFoodStore; products?: ScriptedProductLookup; common?: string } = {},
) => {
  await renderRouter(
    {
      _layout: () => <Stack />,
      '(tabs)/(foods)/foods': Foods,
      'add-food': AddFood,
      scanner: Scanner,
    },
    {
      initialUrl: '/foods',
      wrapper: ({ children }: { children: ReactNode }) => (
        <TestProviders foods={foods} scanner={scanner} products={products}>
          {children}
        </TestProviders>
      ),
    },
  );
  await act(() => router.push({ pathname: '/add-food', params: common ? { common } : {} }));
  await screen.findByRole('button', { name: 'Scan barcode' });
};

/** Opens the scanner page over Add food over Foods, as Scan barcode does. */
const openScanner = async (scanner: ScriptedScanner) => {
  await openAddFood(scanner);
  await act(() => router.push('/scanner'));
};

/** The camera reads `barcode`, as the platform tells `CameraView`. */
const reads = (barcode: string) =>
  fireEvent(screen.getByLabelText('Camera. Point it at the barcode'), 'barcodeScanned', {
    nativeEvent: { type: 'ean13', data: barcode },
  });

describe('The scanner page', () => {
  it('says where to point the camera', async () => {
    // Given nothing

    // When the scanner page opens
    await openScanner(new ScriptedScanner());

    // Then it says to point the camera at the barcode
    expect(await screen.findByText('Point the camera at the barcode')).toBeOnTheScreen();
  });

  it('is titled Scan barcode', async () => {
    // Given nothing

    // When the scanner page opens
    await openScanner(new ScriptedScanner());

    // Then its title, heard as a heading, is Scan barcode
    expect(screen.getByRole('header', { name: 'Scan barcode' })).toBeOnTheScreen();
  });

  it('has the way out first, the title between, and the torch last', async () => {
    // Given nothing

    // When the scanner page opens
    await openScanner(new ScriptedScanner());

    // Then Close is met before the title, and the title before the torch
    const met = screen.getAllByRole(/^(button|header|switch)$/, {
      name: /^(Close|Scan barcode|Torch)$/,
    });
    expect(met).toEqual([
      screen.getByRole('button', { name: 'Close' }),
      screen.getByRole('header', { name: 'Scan barcode' }),
      screen.getByRole('switch', { name: 'Torch' }),
    ]);
  });

  it('hands back the barcode the camera reads', async () => {
    // Given a scan begun, and its page open
    const scanner = new ScriptedScanner();
    const scanned = scanner.scan();
    await openScanner(scanner);

    // When the camera reads the barcode on a pot of Skyr
    await act(async () =>
      fireEvent(screen.getByLabelText('Camera. Point it at the barcode'), 'barcodeScanned', {
        nativeEvent: { type: 'ean13', data: SKYR_BARCODE },
      }),
    );

    // Then the scan gives that barcode
    await expect(scanned).resolves.toBe(SKYR_BARCODE);
  });

  it('says Barcode found when the camera reads one', async () => {
    // Given a scan begun, and its page open
    const scanner = new ScriptedScanner();
    void scanner.scan();
    await openScanner(scanner);

    // When the camera reads a barcode
    await act(async () => reads(SKYR_BARCODE));

    // Then the page says the barcode was found
    expect(screen.getByText('Barcode found')).toBeOnTheScreen();
  });

  it('confirms a read with the success haptic', async () => {
    // Given a scan begun, its page open, and the phone's haptics
    const felt: Haptics.NotificationFeedbackType[] = [];
    jest.spyOn(Haptics, 'notificationAsync').mockImplementation(async (type) => {
      if (type) felt.push(type);
    });
    const scanner = new ScriptedScanner();
    void scanner.scan();
    await openScanner(scanner);

    // When the camera reads a barcode
    await act(async () => reads(SKYR_BARCODE));

    // Then the success haptic is felt, once
    expect(felt).toEqual([Haptics.NotificationFeedbackType.Success]);
  });

  it('tells a screen reader the barcode was found', async () => {
    // Given a scan begun, its page open, and a screen reader on
    const heard: string[] = [];
    jest
      .spyOn(AccessibilityInfo, 'announceForAccessibility')
      .mockImplementation((said) => heard.push(said));
    const scanner = new ScriptedScanner();
    void scanner.scan();
    await openScanner(scanner);

    // When the camera reads a barcode
    await act(async () => reads(SKYR_BARCODE));

    // Then the screen reader says the barcode was found
    expect(heard).toEqual(['Barcode found']);
  });

  it('closes back to Add food once it has read a barcode', async () => {
    // Given a scan begun, and its page open
    const scanner = new ScriptedScanner();
    void scanner.scan();
    await openScanner(scanner);

    // When the camera reads a barcode
    await act(async () =>
      fireEvent(screen.getByLabelText('Camera. Point it at the barcode'), 'barcodeScanned', {
        nativeEvent: { type: 'ean13', data: SKYR_BARCODE },
      }),
    );

    // Then the page is gone, and Add food is showing
    await waitFor(() => expect(screen.queryByText('Barcode found')).not.toBeOnTheScreen());
    expect(screen.getByRole('button', { name: 'Scan barcode' })).toBeOnTheScreen();
  });

  it('takes only the first barcode, whatever the camera reads while the page closes', async () => {
    // Given a scan begun, and its page open over Add food
    const scanner = new ScriptedScanner();
    const scanned = scanner.scan();
    await openScanner(scanner);

    // When the camera reads two barcodes before the page has gone
    await act(async () => {
      reads(SKYR_BARCODE);
      reads('4006381333931');
    });

    // Then the scan gives the first, and Add food is still showing
    await expect(scanned).resolves.toBe(SKYR_BARCODE);
    expect(await screen.findByRole('button', { name: 'Scan barcode' })).toBeOnTheScreen();
  });

  it('stays on Add food when Close is pressed while Barcode found shows', async () => {
    // Given a barcode read, the page saying Barcode found over Add food over Foods
    const scanner = new ScriptedScanner();
    void scanner.scan();
    await openScanner(scanner);
    const user = userEvent.setup();
    await act(async () => reads(SKYR_BARCODE));

    // When Close is pressed before the page has closed by itself, and its moment passes
    await user.press(screen.getByRole('button', { name: 'Close' }));
    // expo-router's renderRouter runs on Jest's fake timers.
    await act(async () => jest.advanceTimersByTime(800));

    // Then Add food is still showing, not gone back to Foods
    expect(screen.queryAllByRole('button', { name: 'Scan barcode' })).toHaveLength(1);
  });

  it('closes back to Add food with no barcode on Close', async () => {
    // Given a scan begun, and its page open over Add food
    const scanner = new ScriptedScanner();
    const scanned = scanner.scan();
    await openScanner(scanner);
    const user = userEvent.setup();

    // When Close is pressed
    await user.press(screen.getByRole('button', { name: 'Close' }));

    // Then the scan gives nothing, and Add food is showing
    await expect(scanned).resolves.toBeUndefined();
    expect(await screen.findByRole('button', { name: 'Scan barcode' })).toBeOnTheScreen();
  });

  it('turns the torch on, heard as a switch', async () => {
    // Given the scanner page open, its torch off
    await openScanner(new ScriptedScanner());
    const user = userEvent.setup();
    expect(screen.getByRole('switch', { name: 'Torch' })).not.toBeChecked();

    // When the torch is pressed
    await user.press(screen.getByRole('switch', { name: 'Torch' }));

    // Then it is on
    expect(screen.getByRole('switch', { name: 'Torch' })).toBeChecked();
  });

  it('ends the scan with nothing when left by the way back', async () => {
    // Given a scan begun, and its page open over Add food
    const scanner = new ScriptedScanner();
    const scanned = scanner.scan();
    await openScanner(scanner);

    // When the page is left by the platform's way back
    await act(() => router.back());

    // Then the scan gives nothing
    await expect(scanned).resolves.toBeUndefined();
  });

  it('closes onto Add food no longer linked to the common food, so the barcode saves', async () => {
    // Given Add food over Foods filled from Carrot by a pick, a scan begun from it, its page open, and
    // Open Food Facts not yet answering
    const foods = new InMemoryFoodStore();
    const scanner = new ScriptedScanner();
    const products = new ScriptedProductLookup();
    products.answer = 'pending';
    await openAddFood(scanner, { foods, products, common: CARROT_KEY });
    await screen.findByText('Filled from a common food');
    const user = userEvent.setup();
    await user.press(screen.getByRole('button', { name: 'Scan barcode' }));
    await act(() => router.push('/scanner'));

    // When the camera reads Skyr's barcode, the page closes by itself, and the food is saved while
    // Looking up… stands
    await act(async () => reads(SKYR_BARCODE));
    await act(async () => jest.advanceTimersByTime(800));
    expect(screen.queryByText('Filled from a common food')).not.toBeOnTheScreen();
    expect(screen.getByText('Looking up…')).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: 'Save food' }));

    // Then Foods lists Carrot, the save not refused, kept with Skyr's barcode and linked to no Common food
    expect(await screen.findByText('Carrot')).toBeOnTheScreen();
    expect(screen.queryByText(/Could not add food/)).not.toBeOnTheScreen();
    const [saved] = await foods.list();
    expect(saved?.barcode).toBe(SKYR_BARCODE);
    expect(saved?.commonKey).toBeUndefined();
  });
});
