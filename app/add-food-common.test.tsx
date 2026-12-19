import { act, screen, userEvent } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { ScriptedAsk } from '@/components/ScriptedAsk';
import { TestProviders } from '@/components/TestProviders';
import { ScriptedProductLookup } from '@/device/ScriptedProductLookup';
import { ScriptedScanner } from '@/device/ScriptedScanner';
import { InMemoryFoodStore } from '@/storage/InMemoryFoodStore';

import Foods from './(tabs)/(foods)/foods';
import AddFood from './add-food';
import CommonFoods from './common-foods';

/** Opens the app at `initialUrl`, over `foods`, with the ports a test names and quiet defaults for the rest. */
const openApp = (
  initialUrl: string,
  foods: InMemoryFoodStore,
  ports: { ask?: ScriptedAsk; scanner?: ScriptedScanner; products?: ScriptedProductLookup } = {},
) =>
  renderRouter(
    {
      _layout: () => <Stack />,
      '(tabs)/(foods)/foods': Foods,
      'add-food': AddFood,
      'common-foods': CommonFoods,
    },
    {
      initialUrl,
      wrapper: ({ children }: { children: ReactNode }) => (
        <TestProviders foods={foods} {...ports}>
          {children}
        </TestProviders>
      ),
    },
  );

/** Opens the catalog from Add food and picks Carrot, which fills the form. */
const pickCarrot = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.press(await screen.findByRole('button', { name: 'Fill from a common food' }));
  await user.press(await screen.findByRole('button', { name: /^Fill with Carrot, \d/ }));
};

/** As `pickCarrot`, and waits for Carrot to fill the form; `pickCarrot` itself does not wait. */
const fillWithCarrot = async (user: ReturnType<typeof userEvent.setup>) => {
  await pickCarrot(user);
  await screen.findByDisplayValue('Carrot');
};

/** Scans Nutella's barcode from Add food, and waits for Open Food Facts' Nutella to fill the form. */
const scanNutella = async (user: ReturnType<typeof userEvent.setup>, scanner: ScriptedScanner) => {
  await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));
  await act(async () => scanner.read(NUTELLA.barcode));
  await screen.findByDisplayValue('Nutella');
};

/** The catalog's Carrot, as the AFCD states it (commonFoods.json). */
const CARROT_KEY = 'F002276';
const CARROT = { name: 'Carrot', macros: { protein: 0.6, carbohydrate: 6.6, fat: 0, fibre: 3.2 } };

/** Nutella as Open Food Facts states it, rounded as its figures fill (add-food.test.tsx). */
const NUTELLA = {
  name: 'Nutella',
  barcode: '3017620422003',
  protein: 6.3,
  carbohydrate: 57.5,
  fat: 30.9,
  source: 'Open Food Facts',
} as const;

describe('Add food, filled from a common food', () => {
  it('offers Fill from a common food', async () => {
    // Given nothing

    // When Add food opens
    await openApp('/add-food', new InMemoryFoodStore());

    // Then it offers Fill from a common food
    expect(await screen.findByText('Fill from a common food')).toBeOnTheScreen();
  });

  it('opens the catalog on a page of its own, listing all common foods', async () => {
    // Given Add food open
    await openApp('/add-food', new InMemoryFoodStore());
    const user = userEvent.setup();

    // When Fill from a common food is pressed
    await user.press(await screen.findByRole('button', { name: 'Fill from a common food' }));

    // Then the catalog page lists all common foods, Carrot among them, and the form is gone
    expect(await screen.findByText('All common foods')).toBeOnTheScreen();
    expect(screen.getByText('Carrot')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Save food' })).not.toBeOnTheScreen();
  });

  it('leaves out a common food already made a Food', async () => {
    // Given the user's Food made from the catalog's Carrot
    const foods = new InMemoryFoodStore();
    await foods.add({ ...CARROT, commonKey: CARROT_KEY });

    // When the catalog page opens
    await openApp('/common-foods', foods);

    // Then Carrot is not listed, and the boiled carrot still is
    expect(await screen.findByText('Carrot, boiled')).toBeOnTheScreen();
    expect(screen.queryByText('Carrot')).not.toBeOnTheScreen();
  });

  it('lists a common food whose Food was Retired', async () => {
    // Given the user's Food made from the catalog's Carrot, deleted and so Retired
    const foods = new InMemoryFoodStore();
    await foods.delete(await foods.add({ ...CARROT, commonKey: CARROT_KEY }));

    // When the catalog page opens
    await openApp('/common-foods', foods);

    // Then Carrot is listed again
    expect(await screen.findByText('Carrot')).toBeOnTheScreen();
  });

  it('says the Foods could not be loaded, listing no common foods, when they cannot be read', async () => {
    // Given Foods that cannot be read
    const foods = new InMemoryFoodStore();
    foods.unreadable = true;

    // When the catalog page opens
    await openApp('/common-foods', foods);

    // Then it says so, and lists nothing it cannot tell is already a Food
    expect(await screen.findByText('Couldn’t load your foods')).toBeOnTheScreen();
    expect(screen.queryByText('All common foods')).not.toBeOnTheScreen();
    expect(screen.queryByText('Carrot')).not.toBeOnTheScreen();
  });

  it('lists the common foods once Retry reads the Foods', async () => {
    // Given the catalog page open over Foods that could not be read, and since readable again
    const foods = new InMemoryFoodStore();
    foods.unreadable = true;
    await openApp('/common-foods', foods);
    const user = userEvent.setup();
    await screen.findByText('Couldn’t load your foods');
    foods.unreadable = false;

    // When Retry is pressed
    await user.press(screen.getByRole('button', { name: 'Retry' }));

    // Then the common foods are listed, and the failure is gone
    expect(await screen.findByText('All common foods')).toBeOnTheScreen();
    expect(screen.getByText('Carrot')).toBeOnTheScreen();
    expect(screen.queryByText('Couldn’t load your foods')).not.toBeOnTheScreen();
  });

  it('narrows to the matching common foods as the filter is typed in', async () => {
    // Given the catalog page open
    await openApp('/common-foods', new InMemoryFoodStore());
    const user = userEvent.setup();

    // When "carr" is typed in its filter
    await user.type(await screen.findByLabelText('Filter common foods'), 'carr');

    // Then the matching common foods are listed under their heading, and Broccoli is gone
    expect(await screen.findByText('Matching common foods')).toBeOnTheScreen();
    expect(screen.getByText('Carrot')).toBeOnTheScreen();
    expect(screen.queryByText('Broccoli')).not.toBeOnTheScreen();
    expect(screen.queryByText('All common foods')).not.toBeOnTheScreen();
  });

  it('says no common foods match a filter that matches none', async () => {
    // Given the catalog page open
    await openApp('/common-foods', new InMemoryFoodStore());
    const user = userEvent.setup();

    // When "quinoa" is typed in its filter
    await user.type(await screen.findByLabelText('Filter common foods'), 'quinoa');

    // Then it says no common foods match, under no heading
    expect(await screen.findByText('No common foods match “quinoa”.')).toBeOnTheScreen();
    expect(screen.queryByText('Matching common foods')).not.toBeOnTheScreen();
  });

  it('fills Add food with the common food picked, its name and figures', async () => {
    // Given the catalog page opened from Add food
    await openApp('/add-food', new InMemoryFoodStore());
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Fill from a common food' }));

    // When Carrot is picked
    await user.press(await screen.findByRole('button', { name: /^Fill with Carrot, \d/ }));

    // Then Add food is back, filled with Carrot's name and its figures per 100 g to a tenth
    expect(await screen.findByDisplayValue('Carrot')).toBeOnTheScreen();
    expect(screen.getByLabelText('Protein per 100 g')).toHaveDisplayValue('0.6');
    expect(screen.getByLabelText('Carbohydrate per 100 g')).toHaveDisplayValue('6.6');
    expect(screen.getByLabelText('Fat per 100 g')).toHaveDisplayValue('0');
    expect(screen.getByLabelText('Fibre per 100 g, optional')).toHaveDisplayValue('3.2');
    expect(screen.getByLabelText('Alcohol % volume, optional')).toHaveDisplayValue('');
  });

  it('says the form was filled from a common food, to be reviewed', async () => {
    // Given the catalog page opened from Add food
    await openApp('/add-food', new InMemoryFoodStore());
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Fill from a common food' }));

    // When Carrot is picked
    await user.press(await screen.findByRole('button', { name: /^Fill with Carrot, \d/ }));

    // Then the quiet note says where the figures came from, and asks for a review
    expect(await screen.findByText('Filled from a common food')).toBeOnTheScreen();
    expect(screen.getByText('Review the values and edit anything that’s off.')).toBeOnTheScreen();
  });

  it('saves the food filled with its Tags and its link to the common food', async () => {
    // Given Add food filled from Carrot, and a New tag Veg added
    const foods = new InMemoryFoodStore();
    await openApp('/add-food', foods);
    const user = userEvent.setup();
    await pickCarrot(user);
    await user.type(await screen.findByLabelText('New tag'), 'Veg');
    await user.press(screen.getByRole('button', { name: 'Add' }));

    // When it is saved
    await user.press(screen.getByRole('button', { name: 'Save food' }));

    // Then Foods holds Carrot with Carrot's figures, tagged Veg and linked to the catalog's Carrot
    await screen.findByText('Carrot');
    expect(await foods.list()).toEqual([
      expect.objectContaining({
        ...CARROT,
        commonKey: CARROT_KEY,
        tags: [expect.objectContaining({ name: 'Veg' })],
      }),
    ]);
  });

  it('leaves out of the catalog a common food once a food filled from it is saved', async () => {
    // Given Carrot saved from Add food filled from the catalog's Carrot, over Foods
    await openApp('/foods', new InMemoryFoodStore());
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Add your first food' }));
    await fillWithCarrot(user);
    await user.press(screen.getByRole('button', { name: 'Save food' }));
    await user.press(await screen.findByRole('button', { name: 'Add food' }));

    // When the catalog page is opened again
    await user.press(await screen.findByRole('button', { name: 'Fill from a common food' }));

    // Then Carrot is not offered, and the boiled carrot still is
    expect(
      await screen.findByRole('button', { name: /^Fill with Carrot, boiled, \d/ }),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Fill with Carrot, \d/ })).not.toBeOnTheScreen();
  });

  it('leaves without asking after a fill left untouched', async () => {
    // Given Add food over Foods filled from Carrot, nothing typed
    const ask = new ScriptedAsk();
    await openApp('/foods', new InMemoryFoodStore(), { ask });
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Add your first food' }));
    await fillWithCarrot(user);

    // When the user cancels
    await user.press(screen.getByRole('button', { name: 'Cancel' }));

    // Then Foods shows, and nothing was asked
    expect(await screen.findByText('Build your food catalog')).toBeOnTheScreen();
    expect(ask.question).toBeUndefined();
  });

  it('asks before leaving a fill once a figure is edited', async () => {
    // Given Add food filled from Carrot, and its protein edited to 1
    const ask = new ScriptedAsk();
    await openApp('/add-food', new InMemoryFoodStore(), { ask });
    const user = userEvent.setup();
    await fillWithCarrot(user);
    await user.clear(screen.getByLabelText('Protein per 100 g'));
    await user.type(screen.getByLabelText('Protein per 100 g'), '1');

    // When the user cancels
    await user.press(screen.getByRole('button', { name: 'Cancel' }));

    // Then Discard this food? is asked
    expect(ask.question).toEqual({ title: 'Discard this food?', loses: 'Discard' });
  });

  it('keeps a name typed before the fill, and fills the rest', async () => {
    // Given "Market carrots" typed as the name, then the catalog page opened
    await openApp('/add-food', new InMemoryFoodStore());
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Name'), 'Market carrots');
    await user.press(screen.getByRole('button', { name: 'Fill from a common food' }));

    // When Carrot is picked
    await user.press(await screen.findByRole('button', { name: /^Fill with Carrot, \d/ }));

    // Then the typed name stays, and Carrot's figures fill the rest
    expect(await screen.findByLabelText('Protein per 100 g')).toHaveDisplayValue('0.6');
    expect(screen.getByLabelText('Name')).toHaveDisplayValue('Market carrots');
  });

  it('offers no common food while Open Food Facts is asked about a barcode', async () => {
    // Given Open Food Facts that has not answered yet, and Scan barcode pressed
    const scanner = new ScriptedScanner();
    const products = new ScriptedProductLookup();
    products.answer = 'pending';
    await openApp('/add-food', new InMemoryFoodStore(), { scanner, products });
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));

    // When the scanner reads a barcode
    await act(async () => scanner.read(NUTELLA.barcode));

    // Then Looking up… stands, and Fill from a common food stands aside until the answer is in
    expect(await screen.findByText('Looking up…')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Fill from a common food' })).not.toBeOnTheScreen();
  });

  it('goes back to Add food as it was when the catalog page is cancelled', async () => {
    // Given "Market carrots" typed as the name, then the catalog page opened
    await openApp('/add-food', new InMemoryFoodStore());
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Name'), 'Market carrots');
    await user.press(screen.getByRole('button', { name: 'Fill from a common food' }));
    await screen.findByText('All common foods');

    // When Cancel is pressed
    await user.press(screen.getByRole('button', { name: 'Cancel' }));

    // Then Add food is back with the typed name, filled from nothing
    expect(await screen.findByLabelText('Name')).toHaveDisplayValue('Market carrots');
    expect(screen.getByLabelText('Protein per 100 g')).toHaveDisplayValue('');
    expect(screen.queryByText('Filled from a common food')).not.toBeOnTheScreen();
  });

  it('gives way to a product a barcode scanned after the fill finds', async () => {
    // Given Add food filled from Carrot, Open Food Facts that knows Nutella, and Scan barcode pressed
    const scanner = new ScriptedScanner();
    const products = new ScriptedProductLookup();
    products.answer = { kind: 'found', product: NUTELLA };
    await openApp('/add-food', new InMemoryFoodStore(), { scanner, products });
    const user = userEvent.setup();
    await pickCarrot(user);
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));

    // When the scanner reads Nutella's barcode
    await act(async () => scanner.read(NUTELLA.barcode));

    // Then the form is Nutella's, filled from Open Food Facts and no longer from a common food
    expect(await screen.findByDisplayValue('Nutella')).toBeOnTheScreen();
    expect(screen.getByLabelText('Protein per 100 g')).toHaveDisplayValue('6.3');
    expect(screen.getByText('Filled from Open Food Facts')).toBeOnTheScreen();
    expect(screen.queryByText('Filled from a common food')).not.toBeOnTheScreen();
  });

  it('saves with no link to the common food a barcode scanned after the fill replaced', async () => {
    // Given Add food filled from Carrot, then from Nutella by a scan
    const foods = new InMemoryFoodStore();
    const scanner = new ScriptedScanner();
    const products = new ScriptedProductLookup();
    products.answer = { kind: 'found', product: NUTELLA };
    await openApp('/add-food', foods, { scanner, products });
    const user = userEvent.setup();
    await pickCarrot(user);
    await scanNutella(user, scanner);

    // When it is saved
    await user.press(screen.getByRole('button', { name: 'Save food' }));

    // Then Foods holds Nutella with its barcode, linked to no common food
    await screen.findByText('Nutella');
    const [saved] = await foods.list();
    expect(saved).toEqual(expect.objectContaining({ name: 'Nutella', barcode: NUTELLA.barcode }));
    expect(saved?.commonKey).toBeUndefined();
  });

  it('fills again from a common food picked once more after a scan replaced it, with no barcode', async () => {
    // Given Add food filled from Carrot, then from Nutella by a scan
    const scanner = new ScriptedScanner();
    const products = new ScriptedProductLookup();
    products.answer = { kind: 'found', product: NUTELLA };
    await openApp('/add-food', new InMemoryFoodStore(), { scanner, products });
    const user = userEvent.setup();
    await pickCarrot(user);
    await scanNutella(user, scanner);

    // When Carrot is picked again
    await pickCarrot(user);

    // Then the form is Carrot's again, filled from a common food, and Nutella's barcode is gone, so
    // the scan button reads Scan barcode again
    expect(await screen.findByDisplayValue('Carrot')).toBeOnTheScreen();
    expect(screen.getByLabelText('Protein per 100 g')).toHaveDisplayValue('0.6');
    expect(screen.getByText('Filled from a common food')).toBeOnTheScreen();
    expect(screen.queryByText('Filled from Open Food Facts')).not.toBeOnTheScreen();
    expect(screen.queryByText(`Barcode ${NUTELLA.barcode}`)).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Scan barcode' })).toBeOnTheScreen();
  });

  it('takes down the note on a product Open Food Facts does not know, and its barcode, once a common food fills', async () => {
    // Given a scanned barcode Open Food Facts does not know
    const scanner = new ScriptedScanner();
    const products = new ScriptedProductLookup();
    products.answer = { kind: 'not known' };
    await openApp('/add-food', new InMemoryFoodStore(), { scanner, products });
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));
    await act(async () => scanner.read('5799999999994'));
    await screen.findByText('Open Food Facts doesn’t know this product');

    // When Carrot is picked
    await pickCarrot(user);

    // Then the form says it was filled from a common food, and the note and the barcode are gone
    expect(await screen.findByText('Filled from a common food')).toBeOnTheScreen();
    expect(screen.queryByText('Open Food Facts doesn’t know this product')).not.toBeOnTheScreen();
    expect(screen.queryByText('Barcode 5799999999994')).not.toBeOnTheScreen();
  });

  it('saves a common food picked after a scan with its link to the catalog and no barcode', async () => {
    // Given Add food filled from Nutella by a scan, then from Carrot by a pick
    const foods = new InMemoryFoodStore();
    const scanner = new ScriptedScanner();
    const products = new ScriptedProductLookup();
    products.answer = { kind: 'found', product: NUTELLA };
    await openApp('/add-food', foods, { scanner, products });
    const user = userEvent.setup();
    await scanNutella(user, scanner);
    await fillWithCarrot(user);

    // When it is saved
    await user.press(screen.getByRole('button', { name: 'Save food' }));

    // Then Foods holds Carrot linked to the catalog's Carrot, carrying no barcode
    await screen.findByText('Carrot');
    const [saved] = await foods.list();
    expect(saved).toEqual(expect.objectContaining({ ...CARROT, commonKey: CARROT_KEY }));
    expect(saved?.barcode).toBeUndefined();
  });

  it('asks Open Food Facts again about a barcode scanned before a common food was picked and saved', async () => {
    // Given Carrot saved from Add food filled from Nutella by a scan, then from Carrot by a pick, and
    // Add food opened again from Foods
    const scanner = new ScriptedScanner();
    const products = new ScriptedProductLookup();
    products.answer = { kind: 'found', product: NUTELLA };
    await openApp('/add-food', new InMemoryFoodStore(), { scanner, products });
    const user = userEvent.setup();
    await scanNutella(user, scanner);
    await fillWithCarrot(user);
    await user.press(screen.getByRole('button', { name: 'Save food' }));
    await user.press(await screen.findByRole('button', { name: 'Add food' }));
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));

    // When the scanner reads Nutella's barcode again
    await act(async () => scanner.read(NUTELLA.barcode));

    // Then Open Food Facts' Nutella fills the form, and no Food is named as already carrying it
    expect(await screen.findByDisplayValue('Nutella')).toBeOnTheScreen();
    expect(screen.getByText('Filled from Open Food Facts')).toBeOnTheScreen();
    expect(screen.queryByText('Already in your foods')).not.toBeOnTheScreen();
  });

  it('leaves without asking after a common food picked over a scan, nothing typed', async () => {
    // Given Add food over Foods filled from Nutella by a scan, then from Carrot by a pick, nothing typed
    const ask = new ScriptedAsk();
    const scanner = new ScriptedScanner();
    const products = new ScriptedProductLookup();
    products.answer = { kind: 'found', product: NUTELLA };
    await openApp('/foods', new InMemoryFoodStore(), { ask, scanner, products });
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Add your first food' }));
    await scanNutella(user, scanner);
    await fillWithCarrot(user);

    // When the user cancels
    await user.press(screen.getByRole('button', { name: 'Cancel' }));

    // Then Foods shows, and nothing was asked
    expect(await screen.findByText('Build your food catalog')).toBeOnTheScreen();
    expect(ask.question).toBeUndefined();
  });

  it('saves the barcode scanned over a common food while Open Food Facts is asked, with no link to the catalog', async () => {
    // Given Add food filled from Carrot by a pick, then Nutella's barcode read while Open Food Facts has
    // not answered
    const foods = new InMemoryFoodStore();
    const scanner = new ScriptedScanner();
    const products = new ScriptedProductLookup();
    products.answer = 'pending';
    await openApp('/add-food', foods, { scanner, products });
    const user = userEvent.setup();
    await fillWithCarrot(user);
    await user.press(screen.getByRole('button', { name: 'Scan barcode' }));
    await act(async () => scanner.read(NUTELLA.barcode));
    await screen.findByText('Looking up…');

    // When it is saved
    await user.press(screen.getByRole('button', { name: 'Save food' }));

    // Then Foods holds Carrot's figures with Nutella's barcode, linked to no Common food
    await screen.findByText('Carrot');
    const [saved] = await foods.list();
    expect(saved).toEqual(expect.objectContaining({ ...CARROT, barcode: NUTELLA.barcode }));
    expect(saved?.commonKey).toBeUndefined();
  });
});
