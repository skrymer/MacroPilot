import { act, screen, userEvent, waitFor } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { ScriptedAsk } from '@/components/ScriptedAsk';
import { ScriptedProductLookup } from '@/components/ScriptedProductLookup';
import { ScriptedScanner } from '@/components/ScriptedScanner';
import { TestProviders } from '@/components/TestProviders';
import { tagsCarried } from '@/domain/tag';
import { InMemoryFoodStore } from '@/storage/InMemoryFoodStore';

import Foods from './(tabs)/(foods)/foods';
import AddFood from './add-food';

/** Opens the app at `initialUrl`, over `foods`. */
const openApp = (
  initialUrl: string,
  foods: InMemoryFoodStore,
  ask?: ScriptedAsk,
  scanner?: ScriptedScanner,
  products?: ScriptedProductLookup,
) =>
  renderRouter(
    { _layout: () => <Stack />, '(tabs)/(foods)/foods': Foods, 'add-food': AddFood },
    {
      initialUrl,
      wrapper: ({ children }: { children: ReactNode }) => (
        <TestProviders foods={foods} ask={ask} scanner={scanner} products={products}>
          {children}
        </TestProviders>
      ),
    },
  );

/** Types `typed` into the fields, each by its label. */
const fill = async (user: ReturnType<typeof userEvent.setup>, typed: Record<string, string>) => {
  for (const [label, text] of Object.entries(typed)) {
    await user.type(await screen.findByLabelText(label), text);
  }
};

const OATS = {
  Name: 'rolled oats',
  'Protein per 100 g': '13,2',
  'Carbohydrate per 100 g': '56.1',
  'Fat per 100 g': '6.5',
};

describe('Add food', () => {
  it('puts a food in Foods, from the way in that an empty list offers', async () => {
    // Given Foods open with none in it, and the form filled from there
    await openApp('/foods', new InMemoryFoodStore());
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Add your first food' }));
    await fill(user, OATS);

    // When the user saves it
    await user.press(screen.getByRole('button', { name: 'Save food' }));

    // Then Foods is showing, with the food in it and the form gone
    expect(await screen.findByText('Rolled oats')).toBeOnTheScreen();
    expect(screen.getByText('336 kcal')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Save food' })).not.toBeOnTheScreen();
  });

  it.each(['Protein', 'Carbohydrate', 'Fat'])(
    'keeps the unit of %s with its figure, so that no line breaks between them',
    async (macro) => {
      // Given no foods
      const foods = new InMemoryFoodStore();

      // When the user opens Add food
      await openApp('/add-food', foods);

      // Then the field's label joins 100 and g, and so does that of Fibre
      expect(screen.getByLabelText('Fibre per 100 g, optional')).toHaveProp(
        'accessibilityLabel',
        'Fibre per 100\u00a0g, optional',
      );
      expect(await screen.findByLabelText(`${macro} per 100 g`)).toHaveProp(
        'accessibilityLabel',
        `${macro} per 100\u00a0g`,
      );
    },
  );

  it('says each field’s fault and saves nothing, then saves once they are put right', async () => {
    // Given a form refused for its faults, and those put right
    const foods = new InMemoryFoodStore();
    await openApp('/add-food', foods);
    const user = userEvent.setup();
    await fill(user, { Name: '  ', 'Protein per 100 g': '1,500', 'Carbohydrate per 100 g': '-1' });
    await user.press(screen.getByRole('button', { name: 'Save food' }));
    expect(await screen.findByText('Enter a name for this food')).toBeOnTheScreen();
    expect(screen.getByText('Did you mean 1500 or 1.5?')).toBeOnTheScreen();
    expect(screen.getByText('Carbohydrate can’t be negative')).toBeOnTheScreen();
    expect(screen.getByText('Enter fat per 100 g')).toBeOnTheScreen();
    expect(await foods.list()).toEqual([]);
    await user.type(screen.getByLabelText('Name'), 'black coffee');
    for (const macro of ['Protein', 'Carbohydrate', 'Fat']) {
      const field = screen.getByLabelText(`${macro} per 100 g`);
      await user.clear(field);
      await user.type(field, '0');
    }

    // When the user saves it
    await user.press(screen.getByRole('button', { name: 'Save food' }));

    // Then it is in Foods, its zeros kept
    expect(await screen.findByText('Black coffee')).toBeOnTheScreen();
    expect(screen.getByText('0 g protein per 100 g')).toBeOnTheScreen();
  });

  it('says a field’s fault as soon as it is left, before anything is saved', async () => {
    // Given Add food open
    await openApp('/add-food', new InMemoryFoodStore());
    const user = userEvent.setup();

    // When a negative figure is typed and the field left
    await user.type(await screen.findByLabelText('Carbohydrate per 100 g'), '-1');

    // Then its fault is said beside it, and of no field not yet reached
    expect(await screen.findByText('Carbohydrate can’t be negative')).toBeOnTheScreen();
    expect(screen.queryByText('Enter fat per 100 g')).not.toBeOnTheScreen();
  });

  it.each([
    ['left blank', '', '', undefined, undefined, '165 kcal'],
    ['0', '0', '0', 0, 0, '165 kcal'],
    ['stated', '10', '13', 10, 10.257, '257 kcal'],
  ])('keeps fibre and alcohol that are %s', async (_, fibre, abv, keptFibre, keptAlcohol, kcal) => {
    // Given a food filled with them
    const foods = new InMemoryFoodStore();
    await openApp('/add-food', foods);
    const user = userEvent.setup();
    await fill(user, {
      Name: 'muesli',
      'Protein per 100 g': '10',
      'Carbohydrate per 100 g': '20',
      'Fat per 100 g': '5',
      'Fibre per 100 g, optional': fibre,
      'Alcohol % volume, optional': abv,
    });

    // When it is saved
    await user.press(screen.getByRole('button', { name: 'Save food' }));

    // Then its calories count what was stated, and what was not is not a zero
    expect(await screen.findByText(kcal)).toBeOnTheScreen();
    const [kept] = await foods.list();
    expect(kept?.macros.fibre).toBe(keptFibre);
    expect(kept?.macros.alcohol).toBe(keptAlcohol);
  });

  it('opens once, however quickly the way in is pressed again', async () => {
    // Given Foods open, and Add food pressed
    await openApp('/foods', new InMemoryFoodStore());
    const user = userEvent.setup();
    const wayIn = await screen.findByRole('button', { name: 'Add your first food' });
    await user.press(wayIn);

    // When it is pressed again before the page has come
    await user.press(wayIn);

    // Then one step back is Foods
    await act(() => router.back());
    expect(screen.queryByRole('button', { name: 'Save food' })).not.toBeOnTheScreen();
    expect(screen.getByText('Build your food catalog')).toBeOnTheScreen();
  });

  it('puts a food among those there already, in order of name', async () => {
    // Given Foods open with two in it, and the form filled from there
    const foods = new InMemoryFoodStore();
    const macros = { protein: 1, carbohydrate: 2, fat: 3 };
    await foods.add({ name: 'apple', macros });
    await foods.add({ name: 'Zucchini', macros });
    await openApp('/foods', foods);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Add food' }));
    await fill(user, OATS);

    // When the user saves it
    await user.press(screen.getByRole('button', { name: 'Save food' }));

    // Then it is between them
    await screen.findByText('Rolled oats');
    const names = screen.getAllByText(/^(Apple|Rolled oats|Zucchini)$/);
    expect(names.map((name) => name.children[0])).toEqual(['Apple', 'Rolled oats', 'Zucchini']);
  });

  it('says above the button that a refused food was not saved, until one is', async () => {
    // Given the form filled, but for an alcohol no drink has
    await openApp('/add-food', new InMemoryFoodStore());
    const user = userEvent.setup();
    await fill(user, { ...OATS, 'Alcohol % volume, optional': '200' });

    // When the user saves it
    await user.press(screen.getByRole('button', { name: 'Save food' }));

    // Then it says so there, as well as beside the field
    expect(await screen.findByText('Not saved. A field above needs changing.')).toBeOnTheScreen();
    expect(screen.getByText('ABV can’t be over 100%')).toBeOnTheScreen();
    expect(
      screen.queryByText('Could not add food. What you typed is still here.'),
    ).not.toBeOnTheScreen();
  });

  it('stops saying that a field needs changing once none does', async () => {
    // Given a food refused for its alcohol alone
    await openApp('/add-food', new InMemoryFoodStore());
    const user = userEvent.setup();
    await fill(user, { ...OATS, 'Alcohol % volume, optional': '200' });
    await user.press(screen.getByRole('button', { name: 'Save food' }));
    await screen.findByText('Not saved. A field above needs changing.');

    // When the alcohol is put right
    await user.clear(screen.getByLabelText('Alcohol % volume, optional'));

    // Then nothing says a field needs changing
    expect(screen.queryByText('Not saved. A field above needs changing.')).not.toBeOnTheScreen();
  });

  it('has the way out first, where each platform puts it', async () => {
    // Given no foods
    const foods = new InMemoryFoodStore();

    // When the user opens Add food
    await openApp('/add-food', foods);

    // Then the X, heard as Cancel, is met before the page's title
    const met = await screen.findAllByRole(/^(button|header)$/, { name: /^(Cancel|Add food)$/ });
    expect(met).toEqual([
      screen.getByRole('button', { name: 'Cancel' }),
      screen.getByRole('header', { name: 'Add food' }),
    ]);
  });

  it('goes back to Foods on Cancel, saving nothing', async () => {
    // Given the form filled, over Foods, and cancelled, which asked
    const foods = new InMemoryFoodStore();
    const ask = new ScriptedAsk();
    await openApp('/foods', foods, ask);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Add your first food' }));
    await fill(user, OATS);
    await user.press(screen.getByRole('button', { name: 'Cancel' }));

    // When the user discards it
    await act(async () => ask.answer(true));

    // Then Foods is showing, with nothing in it
    expect(await screen.findByText('Build your food catalog')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Save food' })).not.toBeOnTheScreen();
    expect(await foods.list()).toEqual([]);
  });

  it.each([
    ['Cancel', () => userEvent.press(screen.getByRole('button', { name: 'Cancel' }))],
    ['Back', () => act(() => router.back())],
  ])('asks before a half-filled form is left by %s, and keeps it as it was', async (_, leave) => {
    // Given the form half filled over Foods, and left, which asked
    const ask = new ScriptedAsk();
    await openApp('/foods', new InMemoryFoodStore(), ask);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Add your first food' }));
    await fill(user, { Name: 'oats', 'Protein per 100 g': '13' });
    await leave();
    expect(ask.question).toEqual({ title: 'Discard this food?', loses: 'Discard' });

    // When the user keeps it
    await act(async () => ask.answer(false));

    // Then the form is there, with what was typed, and asks again
    expect(screen.getByLabelText('Name')).toHaveDisplayValue('oats');
    expect(screen.getByLabelText('Protein per 100 g')).toHaveDisplayValue('13');
    await leave();
    expect(ask.question).toEqual({ title: 'Discard this food?', loses: 'Discard' });
  });

  it('asks once, however often the way out is pressed while it asks', async () => {
    // Given the form half filled over Foods, left, and left again over the question
    const ask = new ScriptedAsk();
    await openApp('/foods', new InMemoryFoodStore(), ask);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Add your first food' }));
    await fill(user, { Name: 'oats' });
    await user.press(screen.getByRole('button', { name: 'Cancel' }));
    const first = ask.question;
    await user.press(screen.getByRole('button', { name: 'Cancel' }));
    expect(ask.question).toBe(first);

    // When the user discards it
    await act(async () => ask.answer(true));

    // Then Foods is showing
    expect(await screen.findByText('Build your food catalog')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Save food' })).not.toBeOnTheScreen();
  });

  it('moves nobody when its question is answered after a save has closed it', async () => {
    // Given a form left by Back, saved under the question, and a fresh form opened after
    const ask = new ScriptedAsk();
    await openApp('/foods', new InMemoryFoodStore(), ask);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Add your first food' }));
    await fill(user, OATS);
    await act(() => router.back());
    await user.press(screen.getByRole('button', { name: 'Save food' }));
    await screen.findByText('Rolled oats');
    await user.press(screen.getByRole('button', { name: 'Add food' }));
    await screen.findByRole('button', { name: 'Save food' });

    // When the first form's question is answered
    await act(async () => ask.answer(true));

    // Then the fresh form is still open
    expect(screen.getByRole('button', { name: 'Save food' })).toBeOnTheScreen();
  });

  it('goes without asking while it is being saved, when there is nothing to discard', async () => {
    // Given the form filled, and being saved
    const foods = new InMemoryFoodStore();
    const written = foods.holdWrites();
    const ask = new ScriptedAsk();
    await openApp('/foods', foods, ask);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Add your first food' }));
    await fill(user, OATS);
    await user.press(screen.getByRole('button', { name: 'Save food' }));

    // When the user leaves before it is written
    await act(() => router.back());

    // Then nothing is asked, Foods is showing, and the food is kept
    expect(ask.question).toBeUndefined();
    expect(screen.queryByRole('button', { name: 'Save food' })).not.toBeOnTheScreen();
    await act(async () => written());
    expect(await foods.list()).toHaveLength(1);
  });

  it('goes without asking when all that was typed was taken out again', async () => {
    // Given the form typed in over Foods, and emptied
    const ask = new ScriptedAsk();
    await openApp('/foods', new InMemoryFoodStore(), ask);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Add your first food' }));
    await fill(user, { Name: 'oats' });
    await user.clear(screen.getByLabelText('Name'));

    // When the user cancels
    await user.press(screen.getByRole('button', { name: 'Cancel' }));

    // Then Foods is showing, and nothing was asked
    expect(await screen.findByText('Build your food catalog')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Save food' })).not.toBeOnTheScreen();
    expect(ask.question).toBeUndefined();
  });

  it('saves one food however quickly the button is pressed again', async () => {
    // Given the form filled, over a store that takes a while to write
    const foods = new InMemoryFoodStore();
    const written = foods.holdWrites();
    await openApp('/add-food', foods);
    const user = userEvent.setup();
    await fill(user, OATS);
    const button = screen.getByRole('button', { name: 'Save food' });
    await user.press(button);

    // When the user presses it again before the food is written
    await user.press(button);

    // Then one food is in Foods
    await act(async () => written());
    expect(await screen.findAllByText('Rolled oats')).toHaveLength(1);
  });

  it('leaves the user where they have gone by the time a save is written', async () => {
    // Given a save still being written, with the user gone back and on to a fresh form
    const foods = new InMemoryFoodStore();
    const written = foods.holdWrites();
    await openApp('/foods', foods);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Add your first food' }));
    await fill(user, OATS);
    await user.press(screen.getByRole('button', { name: 'Save food' }));
    await user.press(screen.getByRole('button', { name: 'Cancel' }));
    await user.press(await screen.findByRole('button', { name: 'Add your first food' }));
    await user.type(await screen.findByLabelText('Name'), 'black coffee');

    // When it is written
    await act(async () => written());

    // Then the fresh form is still open, with what was typed in it
    expect(screen.getByLabelText('Name')).toHaveDisplayValue('black coffee');
  });

  it('keeps what Foods last read, when an older reading comes in after it', async () => {
    // Given a reading of Foods that will fail still out, and a newer one that found no foods
    const foods = new InMemoryFoodStore();
    foods.unreadable = true;
    const olderComesIn = foods.holdNextRead();
    await openApp('/foods', foods);
    foods.unreadable = false;
    await act(() => router.push('/add-food'));
    await userEvent.press(await screen.findByRole('button', { name: 'Cancel' }));
    await screen.findByText('Build your food catalog');

    // When the older one comes in
    await act(async () => olderComesIn());

    // Then Foods still says what the newer one found
    expect(screen.getByText('Build your food catalog')).toBeOnTheScreen();
    expect(screen.queryByText('Couldn’t load your foods')).not.toBeOnTheScreen();
  });

  it('keeps what was typed when the save fails, says so, and saves when tried again', async () => {
    // Given a food that could not be saved, with the store now able to
    const foods = new InMemoryFoodStore();
    foods.unwritable = true;
    await openApp('/add-food', foods);
    const user = userEvent.setup();
    await fill(user, OATS);
    await user.press(screen.getByRole('button', { name: 'Save food' }));
    await screen.findByText('Could not add food. What you typed is still here.');
    const kept = screen.getByLabelText('Protein per 100 g');
    expect(kept).toHaveDisplayValue('13,2');
    foods.unwritable = false;

    // When the user presses the button again
    await user.press(screen.getByRole('button', { name: 'Save food' }));

    // Then the food is in Foods
    expect(await screen.findByText('Rolled oats')).toBeOnTheScreen();
  });
});

const MACROS = { protein: 10, carbohydrate: 4, fat: 0 };

describe('Add food’s barcode', () => {
  it('offers Scan barcode', async () => {
    // Given nothing

    // When Add food opens
    await openApp('/add-food', new InMemoryFoodStore());

    // Then it offers Scan barcode
    expect(await screen.findByRole('button', { name: 'Scan barcode' })).toBeOnTheScreen();
  });

  it('says nothing of the camera until Scan barcode is pressed, though it is refused', async () => {
    // Given a phone where the camera is refused
    const scanner = new ScriptedScanner();
    scanner.access = 'refused';

    // When Add food opens
    await openApp('/add-food', new InMemoryFoodStore(), undefined, scanner);

    // Then nothing says the camera is off
    await screen.findByRole('button', { name: 'Scan barcode' });
    expect(screen.queryByText('Camera access is off')).not.toBeOnTheScreen();
  });

  it('shows the barcode the scanner read', async () => {
    // Given Add food with the camera allowed, and Scan barcode pressed
    const scanner = new ScriptedScanner();
    await openApp('/add-food', new InMemoryFoodStore(), undefined, scanner);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));

    // When the scanner reads the barcode on a pot of Skyr
    await act(async () => scanner.read('5711953068881'));

    // Then the barcode is shown
    expect(await screen.findByText('Barcode 5711953068881')).toBeOnTheScreen();
  });

  it('leaves without asking when all that changed is a barcode scanned', async () => {
    // Given Add food over Foods, and a barcode read, nothing typed
    const ask = new ScriptedAsk();
    const scanner = new ScriptedScanner();
    await openApp('/foods', new InMemoryFoodStore(), ask, scanner);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Add your first food' }));
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));
    await act(async () => scanner.read('5711953068881'));

    // When the user cancels
    await user.press(screen.getByRole('button', { name: 'Cancel' }));

    // Then Foods is showing, and nothing was asked
    expect(await screen.findByText('Build your food catalog')).toBeOnTheScreen();
    expect(ask.question).toBeUndefined();
  });

  it('is left as it was when the scanner closes without a barcode, and still saves', async () => {
    // Given the oats typed, and the scanner opened and closed with nothing read
    const foods = new InMemoryFoodStore();
    const scanner = new ScriptedScanner();
    await openApp('/add-food', foods, undefined, scanner);
    const user = userEvent.setup();
    await fill(user, OATS);
    await user.press(screen.getByRole('button', { name: 'Scan barcode' }));
    await act(async () => scanner.settle());

    // When the food is saved
    await user.press(screen.getByRole('button', { name: 'Save food' }));

    // Then the oats are kept with no barcode, and Scan barcode still offers a scan
    await waitFor(async () => {
      expect((await foods.list()).map(({ name, barcode }) => [name, barcode])).toEqual([
        ['rolled oats', undefined],
      ]);
    });
  });

  it('offers Scan again once a barcode is read', async () => {
    // Given Add food with the camera allowed, and Scan barcode pressed
    const scanner = new ScriptedScanner();
    await openApp('/add-food', new InMemoryFoodStore(), undefined, scanner);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));

    // When the scanner reads a barcode
    await act(async () => scanner.read('5711953068881'));

    // Then the button reads Scan again
    expect(await screen.findByRole('button', { name: 'Scan again' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Scan barcode' })).not.toBeOnTheScreen();
  });

  it('stays the form when the scanner is closed with nothing, beside a food with no barcode', async () => {
    // Given Oats kept with no barcode, and Scan barcode pressed
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Oats', macros: MACROS });
    const scanner = new ScriptedScanner();
    await openApp('/add-food', foods, undefined, scanner);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));

    // When the scanner page is closed with nothing read
    await act(async () => scanner.settle());

    // Then the form is still there, and Oats is not said to be the product
    expect(await screen.findByRole('button', { name: 'Save food' })).toBeOnTheScreen();
    expect(screen.queryByText('Already in your foods')).not.toBeOnTheScreen();
  });

  it('says the camera is off when it is refused', async () => {
    // Given Add food, on a phone where the camera is refused
    const scanner = new ScriptedScanner();
    scanner.access = 'refused';
    await openApp('/add-food', new InMemoryFoodStore(), undefined, scanner);
    const user = userEvent.setup();

    // When Scan barcode is pressed
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));

    // Then it says the camera is off
    expect(await screen.findByText('Camera access is off')).toBeOnTheScreen();
  });

  it('stops saying the camera is off once it is allowed and a scan begins', async () => {
    // Given Add food saying the camera is off, and the camera then allowed in the settings
    const scanner = new ScriptedScanner();
    scanner.access = 'refused';
    await openApp('/add-food', new InMemoryFoodStore(), undefined, scanner);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));
    await screen.findByText('Camera access is off');
    scanner.access = 'granted';

    // When Scan barcode is pressed again
    await user.press(screen.getByRole('button', { name: 'Scan barcode' }));

    // Then the note is gone
    expect(screen.queryByText('Camera access is off')).not.toBeOnTheScreen();
  });

  it('opens no scan when the camera is refused', async () => {
    // Given a phone where the camera is refused, and Scan barcode pressed
    const scanner = new ScriptedScanner();
    scanner.access = 'refused';
    await openApp('/add-food', new InMemoryFoodStore(), undefined, scanner);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));
    await screen.findByText('Camera access is off');

    // When a barcode comes from the scanner all the same
    await act(async () => scanner.read('5711953068881'));

    // Then no scan was open to take it, and Add food shows no barcode
    expect(screen.queryByText('Barcode 5711953068881')).not.toBeOnTheScreen();
  });

  it('opens the app’s settings from the note that the camera is off', async () => {
    // Given Add food saying the camera is off
    const scanner = new ScriptedScanner();
    scanner.access = 'refused';
    await openApp('/add-food', new InMemoryFoodStore(), undefined, scanner);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));

    // When Open Settings is pressed
    await user.press(await screen.findByRole('button', { name: 'Open Settings' }));

    // Then the app's settings are showing
    expect(scanner.settingsShown).toBe(true);
  });

  it('saves the food with the barcode read', async () => {
    // Given the oats typed, and their barcode read
    const foods = new InMemoryFoodStore();
    const scanner = new ScriptedScanner();
    await openApp('/add-food', foods, undefined, scanner);
    const user = userEvent.setup();
    await fill(user, OATS);
    await user.press(screen.getByRole('button', { name: 'Scan barcode' }));
    await act(async () => scanner.read('5711953068881'));

    // When the food is saved
    await user.press(screen.getByRole('button', { name: 'Save food' }));

    // Then the oats are kept with that barcode
    await waitFor(async () => {
      expect((await foods.list()).map(({ barcode }) => barcode)).toEqual(['5711953068881']);
    });
  });

  it('says a food with a barcode another carries was not saved, and keeps the form', async () => {
    // Given the oats typed with a barcode read that no food carried, and Skyr kept with that same
    // barcode before the save: the race PRD #317 leaves to fail as a failed save
    const foods = new InMemoryFoodStore();
    const scanner = new ScriptedScanner();
    await openApp('/add-food', foods, undefined, scanner);
    const user = userEvent.setup();
    await fill(user, OATS);
    await user.press(screen.getByRole('button', { name: 'Scan barcode' }));
    await act(async () => scanner.read('5711953068881'));
    expect(await screen.findByText('Barcode 5711953068881')).toBeOnTheScreen();
    await foods.add({ name: 'Skyr', macros: MACROS, barcode: '5711953068881' });

    // When the food is saved
    await user.press(screen.getByRole('button', { name: 'Save food' }));

    // Then the save is said to have failed, the barcode is still there, and only Skyr is kept
    expect(await screen.findByText(/Could not add food/)).toBeOnTheScreen();
    expect(screen.getByText('Barcode 5711953068881')).toBeOnTheScreen();
    expect((await foods.list()).map(({ name }) => name)).toEqual(['Skyr']);
  });
});

describe('Add food, a barcode a food already carries', () => {
  it('says the product is already in your foods', async () => {
    // Given Skyr kept with its barcode, and Add food with Scan barcode pressed
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Skyr', macros: MACROS, barcode: '5711953068881' });
    const scanner = new ScriptedScanner();
    await openApp('/add-food', foods, undefined, scanner);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));

    // When the scanner reads Skyr's barcode
    await act(async () => scanner.read('5711953068881'));

    // Then it says the product is already in your foods
    expect(await screen.findByText('Already in your foods')).toBeOnTheScreen();
  });

  it('names the food, with its kcal and protein per 100 g', async () => {
    // Given Skyr kept with its barcode, 10 g protein, 4 g carbohydrate and no fat per 100 g
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Skyr', macros: MACROS, barcode: '5711953068881' });
    const scanner = new ScriptedScanner();
    await openApp('/add-food', foods, undefined, scanner);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));

    // When the scanner reads Skyr's barcode
    await act(async () => scanner.read('5711953068881'));

    // Then Skyr is named, at 4 × 10 + 4 × 4 = 56 kcal and 10 g protein per 100 g
    expect(await screen.findByText('Skyr')).toBeOnTheScreen();
    expect(screen.getByText(/^56\skcal · 10\sg protein per 100\sg$/)).toBeOnTheScreen();
  });

  it('says the food’s figures to a screen reader as Foods says them', async () => {
    // Given Skyr kept with its barcode, 10 g protein, 4 g carbohydrate and no fat per 100 g
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Skyr', macros: MACROS, barcode: '5711953068881' });
    const scanner = new ScriptedScanner();
    await openApp('/add-food', foods, undefined, scanner);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));

    // When the scanner reads Skyr's barcode
    await act(async () => scanner.read('5711953068881'));

    // Then its line is heard as 56 calories and 10 grams of protein per 100 grams
    expect(
      await screen.findByLabelText('56 calories, 10 grams of protein per 100 grams'),
    ).toBeOnTheScreen();
  });

  it('goes back to Foods on Back to foods, where the food is listed once', async () => {
    // Given Foods with Skyr kept with its barcode, Add food opened from there, and Skyr's barcode read
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Skyr', macros: MACROS, barcode: '5711953068881' });
    const scanner = new ScriptedScanner();
    await openApp('/foods', foods, undefined, scanner);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Add food' }));
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));
    await act(async () => scanner.read('5711953068881'));

    // When Back to foods is pressed
    await user.press(await screen.findByRole('button', { name: 'Back to foods' }));

    // Then Foods shows, Skyr in it once, and only Skyr is kept
    expect(await screen.findByRole('button', { name: 'Add food' })).toBeOnTheScreen();
    expect(screen.getAllByText('Skyr')).toHaveLength(1);
    expect((await foods.list()).map(({ name }) => name)).toEqual(['Skyr']);
  });

  it('asks before Back to foods leaves when something was typed, and keeps the Already page if it is refused', async () => {
    // Given Skyr kept with its barcode, Add food opened from Foods with a name typed, and Skyr's barcode read
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Skyr', macros: MACROS, barcode: '5711953068881' });
    const ask = new ScriptedAsk();
    const scanner = new ScriptedScanner();
    await openApp('/foods', foods, ask, scanner);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Add food' }));
    await fill(user, { Name: 'skyr natural' });
    await user.press(screen.getByRole('button', { name: 'Scan barcode' }));
    await act(async () => scanner.read('5711953068881'));

    // When Back to foods is pressed
    await user.press(await screen.findByRole('button', { name: 'Back to foods' }));

    // Then it asks whether to discard the food, and the page that says it is already a Food stays
    expect(ask.question).toEqual({ title: 'Discard this food?', loses: 'Discard' });
    expect(screen.getByText('Already in your foods')).toBeOnTheScreen();
  });

  it('goes back to Foods on Back to foods once Discard answers the question', async () => {
    // Given Skyr kept with its barcode, Add food opened from Foods with a name typed, and Skyr's barcode read
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Skyr', macros: MACROS, barcode: '5711953068881' });
    const ask = new ScriptedAsk();
    const scanner = new ScriptedScanner();
    await openApp('/foods', foods, ask, scanner);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Add food' }));
    await fill(user, { Name: 'skyr natural' });
    await user.press(screen.getByRole('button', { name: 'Scan barcode' }));
    await act(async () => scanner.read('5711953068881'));
    await user.press(await screen.findByRole('button', { name: 'Back to foods' }));

    // When the question is answered Discard
    await act(async () => ask.answer(true));

    // Then Foods shows, with Skyr listed once
    expect(await screen.findByRole('button', { name: 'Add food' })).toBeOnTheScreen();
    expect(screen.getAllByText('Skyr')).toHaveLength(1);
  });

  it('asks before it is left by Cancel when something was typed', async () => {
    // Given Skyr kept with its barcode, Add food with a name typed, and Skyr's barcode read
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Skyr', macros: MACROS, barcode: '5711953068881' });
    const ask = new ScriptedAsk();
    const scanner = new ScriptedScanner();
    await openApp('/foods', foods, ask, scanner);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Add food' }));
    await fill(user, { Name: 'skyr natural' });
    await user.press(screen.getByRole('button', { name: 'Scan barcode' }));
    await act(async () => scanner.read('5711953068881'));

    // When Cancel is pressed
    await user.press(await screen.findByRole('button', { name: 'Cancel' }));

    // Then it asks whether to discard the food
    expect(ask.question).toEqual({ title: 'Discard this food?', loses: 'Discard' });
  });
});

describe('Add food’s tags', () => {
  it('offers each Tag as a chip, off', async () => {
    // Given a food that carries Breakfast
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Skyr', macros: MACROS }, ['Breakfast']);

    // When Add food opens
    await openApp('/add-food', foods);

    // Then Breakfast is offered, not chosen
    expect(await screen.findByRole('checkbox', { name: 'Breakfast' })).not.toBeChecked();
  });

  it('offers a Tag no food carries, as Manage tags keeps one', async () => {
    // Given Lunch, whose only food was deleted
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Cake', macros: MACROS }, ['Lunch']);
    await foods.delete((await foods.list())[0]!.id);

    // When Add food opens
    await openApp('/add-food', foods);

    // Then Lunch is offered, not chosen
    expect(await screen.findByRole('checkbox', { name: 'Lunch' })).not.toBeChecked();
  });

  it('offers no Tag it could not read, and keeps the New tag field', async () => {
    // Given a database that cannot be read
    const foods = new InMemoryFoodStore();
    foods.unreadable = true;

    // When Add food opens
    await openApp('/add-food', foods);

    // Then no chip is offered, and a Tag can still be added
    expect(await screen.findByLabelText('New tag')).toBeOnTheScreen();
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
  });

  it('shows the New tag field alone while no food carries a Tag', async () => {
    // Given no food with a Tag
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Skyr', macros: MACROS });

    // When Add food opens
    await openApp('/add-food', foods);

    // Then there is a New tag field and no chip
    expect(await screen.findByLabelText('New tag')).toBeOnTheScreen();
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
  });

  it('turns a chip on when pressed', async () => {
    // Given Add food offering Breakfast
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Skyr', macros: MACROS }, ['Breakfast']);
    await openApp('/add-food', foods);
    const user = userEvent.setup();
    const chip = await screen.findByRole('checkbox', { name: 'Breakfast' });

    // When it is pressed
    await user.press(chip);

    // Then it is on
    expect(screen.getByRole('checkbox', { name: 'Breakfast' })).toBeChecked();
  });

  it('turns a chip that is on off again when pressed', async () => {
    // Given Add food with Breakfast turned on
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Skyr', macros: MACROS }, ['Breakfast']);
    await openApp('/add-food', foods);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('checkbox', { name: 'Breakfast' }));

    // When it is pressed again
    await user.press(screen.getByRole('checkbox', { name: 'Breakfast' }));

    // Then it is off
    expect(screen.getByRole('checkbox', { name: 'Breakfast' })).not.toBeChecked();
  });

  it('adds a New tag as a chip that is on', async () => {
    // Given Add food offering Breakfast
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Skyr', macros: MACROS }, ['Breakfast']);
    await openApp('/add-food', foods);
    const user = userEvent.setup();

    // When Lunch is typed as a New tag and added
    await user.type(await screen.findByLabelText('New tag'), 'Lunch');
    await user.press(screen.getByRole('button', { name: 'Add' }));

    // Then Lunch is a chip, on, beside Breakfast, off
    expect(screen.getByRole('checkbox', { name: 'Lunch' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Breakfast' })).not.toBeChecked();
  });

  it('turns an existing Tag on when its name is added in another case, with no second chip', async () => {
    // Given Add food offering Breakfast
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Skyr', macros: MACROS }, ['Breakfast']);
    await openApp('/add-food', foods);
    const user = userEvent.setup();

    // When breakfast is typed as a New tag and added
    await user.type(await screen.findByLabelText('New tag'), 'breakfast');
    await user.press(screen.getByRole('button', { name: 'Add' }));

    // Then Breakfast is on, and is the only chip
    expect(screen.getByRole('checkbox', { name: 'Breakfast' })).toBeChecked();
    expect(screen.getAllByRole('checkbox')).toHaveLength(1);
  });

  it('asks for a name when Add is pressed with nothing typed, and adds no chip', async () => {
    // Given Add food offering Breakfast
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Skyr', macros: MACROS }, ['Breakfast']);
    await openApp('/add-food', foods);
    const user = userEvent.setup();
    await screen.findByLabelText('New tag');

    // When Add is pressed with only spaces typed
    await user.type(screen.getByLabelText('New tag'), '   ');
    await user.press(screen.getByRole('button', { name: 'Add' }));

    // Then it asks for a name, and Breakfast is still the only chip
    expect(screen.getByText('Enter a name for this tag')).toBeOnTheScreen();
    expect(screen.getAllByRole('checkbox')).toHaveLength(1);
  });

  it('says a New tag of 31 characters is too long, and adds no chip', async () => {
    // Given Add food offering Breakfast
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Skyr', macros: MACROS }, ['Breakfast']);
    await openApp('/add-food', foods);
    const user = userEvent.setup();

    // When a name of 31 characters is added
    await user.type(await screen.findByLabelText('New tag'), 'a'.repeat(31));
    await user.press(screen.getByRole('button', { name: 'Add' }));

    // Then it says the most a name may be, and Breakfast is still the only chip
    expect(screen.getByText('A tag name is at most 30 characters')).toBeOnTheScreen();
    expect(screen.queryByText('Enter a name for this tag')).not.toBeOnTheScreen();
    expect(screen.getAllByRole('checkbox')).toHaveLength(1);
  });

  it('takes a New tag trimmed, so spaces around an offered name still turn that Tag on', async () => {
    // Given Add food offering Breakfast
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Skyr', macros: MACROS }, ['Breakfast']);
    await openApp('/add-food', foods);
    const user = userEvent.setup();

    // When " breakfast " is added as a New tag
    await user.type(await screen.findByLabelText('New tag'), ' breakfast ');
    await user.press(screen.getByRole('button', { name: 'Add' }));

    // Then Breakfast is on, and is the only chip
    expect(screen.getByRole('checkbox', { name: 'Breakfast' })).toBeChecked();
    expect(screen.getAllByRole('checkbox')).toHaveLength(1);
  });

  it('leaves no New tag behind when the food is discarded', async () => {
    // Given Skyr carrying Breakfast, and over Foods a form with the oats typed and Lunch added
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Skyr', macros: MACROS }, ['Breakfast']);
    const ask = new ScriptedAsk();
    await openApp('/foods', foods, ask);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Add food' }));
    await fill(user, OATS);
    await user.type(screen.getByLabelText('New tag'), 'Lunch');
    await user.press(screen.getByRole('button', { name: 'Add' }));

    // When the form is cancelled and discarded
    await user.press(screen.getByRole('button', { name: 'Cancel' }));
    await act(async () => ask.answer(true));

    // Then the catalog carries Breakfast alone
    await screen.findByRole('button', { name: 'Add food' });
    expect(tagsCarried(await foods.list()).map(({ name }) => name)).toEqual(['Breakfast']);
  });

  it('keeps the chips as they were when the save fails', async () => {
    // Given the oats typed, Breakfast on, and foods that cannot be written
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Skyr', macros: MACROS }, ['Breakfast']);
    await openApp('/add-food', foods);
    const user = userEvent.setup();
    await fill(user, OATS);
    await user.press(screen.getByRole('checkbox', { name: 'Breakfast' }));
    foods.unwritable = true;

    // When the food is saved
    await user.press(screen.getByRole('button', { name: 'Save food' }));

    // Then the save is said to have failed, and Breakfast is still on
    expect(await screen.findByText(/Could not add food/)).toBeOnTheScreen();
    expect(screen.getByRole('checkbox', { name: 'Breakfast' })).toBeChecked();
  });

  it('adds a New tag from the keyboard’s return key, as Add does', async () => {
    // Given Add food
    const foods = new InMemoryFoodStore();
    await openApp('/add-food', foods);
    const user = userEvent.setup();

    // When Dinner is typed as a New tag and the keyboard's return key pressed
    await user.type(await screen.findByLabelText('New tag'), 'Dinner', { submitEditing: true });

    // Then Dinner is a chip, on
    expect(screen.getByRole('checkbox', { name: 'Dinner' })).toBeChecked();
  });

  it('empties the New tag field once its Tag is added', async () => {
    // Given Add food with Lunch typed as a New tag
    const foods = new InMemoryFoodStore();
    await openApp('/add-food', foods);
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('New tag'), 'Lunch');

    // When it is added
    await user.press(screen.getByRole('button', { name: 'Add' }));

    // Then the field is empty, ready for another
    expect(screen.getByLabelText('New tag')).toHaveDisplayValue('');
  });

  it('saves the food with the Tags that are on', async () => {
    // Given Add food offering Breakfast and Snack, the oats typed and Breakfast on
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Skyr', macros: MACROS }, ['Breakfast', 'Snack']);
    await openApp('/add-food', foods);
    const user = userEvent.setup();
    await fill(user, OATS);
    await user.press(screen.getByRole('checkbox', { name: 'Breakfast' }));

    // When the food is saved
    await user.press(screen.getByRole('button', { name: 'Save food' }));

    // Then the oats are kept carrying Breakfast alone
    await waitFor(async () => {
      const oats = (await foods.list()).find(({ name }) => name === 'rolled oats');
      expect(oats?.tags?.map(({ name }) => name)).toEqual(['Breakfast']);
    });
  });

  it('asks before a form whose only change is a Tag turned on is left', async () => {
    // Given Skyr carrying Breakfast, and over Foods a form with nothing typed and Breakfast on
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Skyr', macros: MACROS }, ['Breakfast']);
    const ask = new ScriptedAsk();
    await openApp('/foods', foods, ask);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Add food' }));
    await user.press(await screen.findByRole('checkbox', { name: 'Breakfast' }));

    // When the user cancels
    await user.press(screen.getByRole('button', { name: 'Cancel' }));

    // Then Discard this food? is asked
    expect(ask.question).toEqual({ title: 'Discard this food?', loses: 'Discard' });
  });

  it('asks before a form whose only change is a name typed in New tag is left', async () => {
    // Given over Foods a form with nothing typed but Lunch in New tag, not added
    const ask = new ScriptedAsk();
    await openApp('/foods', new InMemoryFoodStore(), ask);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Add your first food' }));
    await user.type(await screen.findByLabelText('New tag'), 'Lunch');

    // When the user cancels
    await user.press(screen.getByRole('button', { name: 'Cancel' }));

    // Then Discard this food? is asked
    expect(ask.question).toEqual({ title: 'Discard this food?', loses: 'Discard' });
  });

  it('asks before a form whose only change is a New tag added and turned off again is left', async () => {
    // Given over Foods a form with nothing typed, Lunch added as a New tag and turned off again
    const ask = new ScriptedAsk();
    await openApp('/foods', new InMemoryFoodStore(), ask);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Add your first food' }));
    await user.type(await screen.findByLabelText('New tag'), 'Lunch');
    await user.press(screen.getByRole('button', { name: 'Add' }));
    await user.press(screen.getByRole('checkbox', { name: 'Lunch' }));

    // When the user cancels
    await user.press(screen.getByRole('button', { name: 'Cancel' }));

    // Then Discard this food? is asked
    expect(ask.question).toEqual({ title: 'Discard this food?', loses: 'Discard' });
  });
});

/** Nutella as Open Food Facts offers it, with no fibre stated. */
const NUTELLA = {
  name: 'Nutella',
  barcode: '3017620422003',
  protein: 6.3,
  carbohydrate: 57.5,
  fat: 30.9,
  statedKcal: 539,
  source: 'Open Food Facts' as const,
};

describe('Add food, a product Open Food Facts knows', () => {
  it('fills a folded label’s lower carbohydrate, and says it was adjusted and why', async () => {
    // Given Open Food Facts that knows the wrap, its carbohydrate offered less its folded-in fibre
    const products = new ScriptedProductLookup();
    products.answer = {
      kind: 'found',
      product: {
        name: 'High protein low carb + fibre wraps',
        barcode: '9334169000566',
        protein: 19.4285714285714,
        carbohydrate: 12.7142857142857,
        carbohydrateAsGiven: 29.4285714285714,
        fat: 9.28571428571429,
        fibre: 16.7142857142857,
        statedKcal: 246,
        source: 'Open Food Facts',
      },
    };
    const scanner = new ScriptedScanner();
    await openApp('/add-food', new InMemoryFoodStore(), undefined, scanner, products);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));

    // When the scanner reads the wrap's barcode
    await act(async () => scanner.read('9334169000566'));

    // Then the notice says the carbohydrate went from 29.4 g to 12.7 g, the 16.7 g of fibre taken out
    expect(
      await screen.findByText(
        /^Review the values and edit anything that’s off\. Carbohydrate adjusted from 29\.4\sg to 12\.7\sg: Open Food Facts’ carbohydrate included the 16\.7\sg of fibre\.$/,
      ),
    ).toBeOnTheScreen();
  });

  it('says nothing was adjusted for a label right as given', async () => {
    // Given Open Food Facts that knows the cookies: 4 × 5.5 + 4 × 58 + 9 × 26 + 2 × 3.5 = 495, as stated
    const products = new ScriptedProductLookup();
    products.answer = {
      kind: 'found',
      product: {
        name: 'Cookies Tout Chocolat',
        barcode: '3560070048786',
        protein: 5.5,
        carbohydrate: 58,
        fat: 26,
        fibre: 3.5,
        statedKcal: 495,
        source: 'Open Food Facts',
      },
    };
    const scanner = new ScriptedScanner();
    await openApp('/add-food', new InMemoryFoodStore(), undefined, scanner, products);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));

    // When the scanner reads the cookies' barcode
    await act(async () => scanner.read('3560070048786'));

    // Then the notice asks for a review, and says nothing of an adjustment
    expect(
      await screen.findByText('Review the values and edit anything that’s off.'),
    ).toBeOnTheScreen();
  });

  it('fills the name and the macros from Open Food Facts', async () => {
    // Given Open Food Facts that knows Nutella, and Add food with Scan barcode pressed
    const products = new ScriptedProductLookup();
    products.answer = { kind: 'found', product: NUTELLA };
    const scanner = new ScriptedScanner();
    await openApp('/add-food', new InMemoryFoodStore(), undefined, scanner, products);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));

    // When the scanner reads Nutella's barcode
    await act(async () => scanner.read('3017620422003'));

    // Then the name and the macros are Nutella's
    expect(await screen.findByDisplayValue('Nutella')).toBeOnTheScreen();
    expect(screen.getByLabelText('Protein per 100 g')).toHaveDisplayValue('6.3');
    expect(screen.getByLabelText('Carbohydrate per 100 g')).toHaveDisplayValue('57.5');
    expect(screen.getByLabelText('Fat per 100 g')).toHaveDisplayValue('30.9');
  });

  it('fills a drink’s alcohol as its percent by volume', async () => {
    // Given Open Food Facts that knows Heineken, 5% by volume
    const products = new ScriptedProductLookup();
    products.answer = {
      kind: 'found',
      product: {
        name: 'Heineken Beer',
        barcode: '8712000900045',
        abv: 5,
        source: 'Open Food Facts',
      },
    };
    const scanner = new ScriptedScanner();
    await openApp('/add-food', new InMemoryFoodStore(), undefined, scanner, products);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));

    // When the scanner reads Heineken's barcode
    await act(async () => scanner.read('8712000900045'));

    // Then its alcohol reads 5, as the label gives it
    expect(await screen.findByLabelText('Alcohol % volume, optional')).toHaveDisplayValue('5');
  });

  it('says Looking up… where Scan barcode was, while Open Food Facts is asked', async () => {
    // Given Open Food Facts that has not answered yet, and Add food with Scan barcode pressed
    const products = new ScriptedProductLookup();
    products.answer = 'pending';
    const scanner = new ScriptedScanner();
    await openApp('/add-food', new InMemoryFoodStore(), undefined, scanner, products);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));

    // When the scanner reads Nutella's barcode
    await act(async () => scanner.read('3017620422003'));

    // Then Add food says it is looking the product up, and offers no scan meanwhile
    expect(await screen.findByText('Looking up…')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Scan/ })).not.toBeOnTheScreen();
  });

  it('turns a spinner beside Looking up…', async () => {
    // Given Open Food Facts that has not answered yet, and Add food with Scan barcode pressed
    const products = new ScriptedProductLookup();
    products.answer = 'pending';
    const scanner = new ScriptedScanner();
    await openApp('/add-food', new InMemoryFoodStore(), undefined, scanner, products);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));

    // When the scanner reads Nutella's barcode
    await act(async () => scanner.read('3017620422003'));

    // Then a spinner turns while it looks up, heard with its words as one
    expect(await screen.findByRole('progressbar', { name: 'Looking up…' })).toBeOnTheScreen();
  });

  it('has the barcode under Scan again, then the notice', async () => {
    // Given Open Food Facts that knows Nutella, and Add food with Scan barcode pressed
    const products = new ScriptedProductLookup();
    products.answer = { kind: 'found', product: NUTELLA };
    const scanner = new ScriptedScanner();
    await openApp('/add-food', new InMemoryFoodStore(), undefined, scanner, products);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));

    // When the scanner reads Nutella's barcode
    await act(async () => scanner.read('3017620422003'));

    // Then the barcode stands before the notice
    await screen.findByText('Filled from Open Food Facts');
    const lines = screen.getAllByText(/^(Barcode 3017620422003|Filled from Open Food Facts)$/);
    expect(lines.map((line) => line.children[0])).toEqual([
      'Barcode 3017620422003',
      'Filled from Open Food Facts',
    ]);
  });

  it('says the form was filled from Open Food Facts, to be reviewed', async () => {
    // Given Open Food Facts that knows Nutella, and Add food with Scan barcode pressed
    const products = new ScriptedProductLookup();
    products.answer = { kind: 'found', product: NUTELLA };
    const scanner = new ScriptedScanner();
    await openApp('/add-food', new InMemoryFoodStore(), undefined, scanner, products);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));

    // When the scanner reads Nutella's barcode
    await act(async () => scanner.read('3017620422003'));

    // Then Add food says where the figures came from, and asks for a review
    expect(await screen.findByText('Filled from Open Food Facts')).toBeOnTheScreen();
    expect(screen.getByText('Review the values and edit anything that’s off.')).toBeOnTheScreen();
  });

  it('says the kcal stated on the label, and that Calories come from the macros', async () => {
    // Given Open Food Facts that knows Nutella, 539 kcal stated, and Add food with Scan barcode pressed
    const products = new ScriptedProductLookup();
    products.answer = { kind: 'found', product: NUTELLA };
    const scanner = new ScriptedScanner();
    await openApp('/add-food', new InMemoryFoodStore(), undefined, scanner, products);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));

    // When the scanner reads Nutella's barcode
    await act(async () => scanner.read('3017620422003'));

    // Then the label's 539 kcal is given as a cross-check
    expect(
      await screen.findByText(
        /^Stated on the label: 539\skcal per 100\sg\. Calories are worked out from the macros above\.$/,
      ),
    ).toBeOnTheScreen();
  });

  it('leaves a figure Open Food Facts does not state blank, never 0', async () => {
    // Given Open Food Facts that knows Nutella with no fibre stated, and Add food with Scan barcode pressed
    const products = new ScriptedProductLookup();
    products.answer = { kind: 'found', product: NUTELLA };
    const scanner = new ScriptedScanner();
    await openApp('/add-food', new InMemoryFoodStore(), undefined, scanner, products);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));

    // When the scanner reads Nutella's barcode
    await act(async () => scanner.read('3017620422003'));

    // Then Nutella's name is filled, and its fibre is blank
    expect(await screen.findByDisplayValue('Nutella')).toBeOnTheScreen();
    expect(screen.getByLabelText('Fibre per 100 g, optional')).toHaveDisplayValue('');
  });

  it('keeps a name typed before the scan, and fills the rest', async () => {
    // Given Open Food Facts that knows Nutella, and Add food with "Hazelnut spread" typed as the name
    const products = new ScriptedProductLookup();
    products.answer = { kind: 'found', product: NUTELLA };
    const scanner = new ScriptedScanner();
    await openApp('/add-food', new InMemoryFoodStore(), undefined, scanner, products);
    const user = userEvent.setup();
    await fill(user, { Name: 'Hazelnut spread' });
    await user.press(screen.getByRole('button', { name: 'Scan barcode' }));

    // When the scanner reads Nutella's barcode
    await act(async () => scanner.read('3017620422003'));

    // Then the typed name stands, and Nutella's protein is filled
    expect(await screen.findByLabelText('Protein per 100 g')).toHaveDisplayValue('6.3');
    expect(screen.getByLabelText('Name')).toHaveDisplayValue('Hazelnut spread');
  });

  it('replaces every untouched figure on a second scan, a blank included', async () => {
    // Given Nutella filled in from a first scan, and Open Food Facts that knows oats, with no protein stated
    const products = new ScriptedProductLookup();
    products.answer = { kind: 'found', product: NUTELLA };
    const scanner = new ScriptedScanner();
    await openApp('/add-food', new InMemoryFoodStore(), undefined, scanner, products);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));
    await act(async () => scanner.read('3017620422003'));
    products.answer = {
      kind: 'found',
      product: {
        name: 'Rolled oats',
        barcode: '5000000000017',
        carbohydrate: 60,
        fat: 7,
        fibre: 10,
        source: 'Open Food Facts',
      },
    };

    // When Scan again reads the oats' barcode
    await user.press(await screen.findByRole('button', { name: 'Scan again' }));
    await act(async () => scanner.read('5000000000017'));

    // Then every figure is the oats', the protein they do not state blank
    expect(await screen.findByDisplayValue('Rolled oats')).toBeOnTheScreen();
    expect(screen.getByLabelText('Protein per 100 g')).toHaveDisplayValue('');
    expect(screen.getByLabelText('Fibre per 100 g, optional')).toHaveDisplayValue('10');
  });

  it('leaves without asking after a lookup with nothing typed', async () => {
    // Given Nutella filled in from a scan over Foods, nothing typed
    const products = new ScriptedProductLookup();
    products.answer = { kind: 'found', product: NUTELLA };
    const ask = new ScriptedAsk();
    const scanner = new ScriptedScanner();
    await openApp('/foods', new InMemoryFoodStore(), ask, scanner, products);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Add your first food' }));
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));
    await act(async () => scanner.read('3017620422003'));
    await screen.findByDisplayValue('Nutella');

    // When the user cancels
    await user.press(screen.getByRole('button', { name: 'Cancel' }));

    // Then Foods shows, and nothing was asked
    expect(await screen.findByText('Build your food catalog')).toBeOnTheScreen();
    expect(ask.question).toBeUndefined();
  });

  it('asks before leaving after a lookup when a name was typed before the scan', async () => {
    // Given "Hazelnut spread" typed as the name, then Nutella filled in from a scan
    const products = new ScriptedProductLookup();
    products.answer = { kind: 'found', product: NUTELLA };
    const ask = new ScriptedAsk();
    const scanner = new ScriptedScanner();
    await openApp('/add-food', new InMemoryFoodStore(), ask, scanner, products);
    const user = userEvent.setup();
    await fill(user, { Name: 'Hazelnut spread' });
    await user.press(screen.getByRole('button', { name: 'Scan barcode' }));
    await act(async () => scanner.read('3017620422003'));
    expect(await screen.findByLabelText('Protein per 100 g')).toHaveDisplayValue('6.3');

    // When the user cancels
    await user.press(screen.getByRole('button', { name: 'Cancel' }));

    // Then Discard this food? is asked: the typed name is still the user's
    expect(ask.question).toEqual({ title: 'Discard this food?', loses: 'Discard' });
  });

  it('asks before leaving after a lookup when a Tag was added before the scan', async () => {
    // Given the New tag Lunch added, then Nutella filled in from a scan
    const products = new ScriptedProductLookup();
    products.answer = { kind: 'found', product: NUTELLA };
    const ask = new ScriptedAsk();
    const scanner = new ScriptedScanner();
    await openApp('/add-food', new InMemoryFoodStore(), ask, scanner, products);
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('New tag'), 'Lunch');
    await user.press(screen.getByRole('button', { name: 'Add' }));
    await user.press(screen.getByRole('button', { name: 'Scan barcode' }));
    await act(async () => scanner.read('3017620422003'));
    await screen.findByDisplayValue('Nutella');

    // When the user cancels
    await user.press(screen.getByRole('button', { name: 'Cancel' }));

    // Then Discard this food? is asked: the Tag added is still the user's
    expect(ask.question).toEqual({ title: 'Discard this food?', loses: 'Discard' });
  });

  it('asks before leaving after a lookup once a figure is edited', async () => {
    // Given Nutella filled in from a scan, and its protein edited to 7
    const products = new ScriptedProductLookup();
    products.answer = { kind: 'found', product: NUTELLA };
    const ask = new ScriptedAsk();
    const scanner = new ScriptedScanner();
    await openApp('/add-food', new InMemoryFoodStore(), ask, scanner, products);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));
    await act(async () => scanner.read('3017620422003'));
    await screen.findByDisplayValue('Nutella');
    await user.clear(screen.getByLabelText('Protein per 100 g'));
    await user.type(screen.getByLabelText('Protein per 100 g'), '7');

    // When the user cancels
    await user.press(screen.getByRole('button', { name: 'Cancel' }));

    // Then Discard this food? is asked
    expect(ask.question).toEqual({ title: 'Discard this food?', loses: 'Discard' });
  });

  it('cancels the lookup when Add food is left while it looks up', async () => {
    // Given Open Food Facts that has not answered yet, and Nutella's barcode read over Foods
    const products = new ScriptedProductLookup();
    products.answer = 'pending';
    const scanner = new ScriptedScanner();
    await openApp('/foods', new InMemoryFoodStore(), undefined, scanner, products);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Add your first food' }));
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));
    await act(async () => scanner.read('3017620422003'));
    await screen.findByText('Looking up…');

    // When the user cancels
    await user.press(screen.getByRole('button', { name: 'Cancel' }));

    // Then Foods shows, and the request was cancelled
    expect(await screen.findByText('Build your food catalog')).toBeOnTheScreen();
    expect(products.aborted).toBe(true);
  });

  it('keeps the barcode read when Save food is pressed while it looks up', async () => {
    // Given the oats typed over Foods, and Open Food Facts that has not answered Skyr's barcode yet
    const foods = new InMemoryFoodStore();
    const products = new ScriptedProductLookup();
    products.answer = 'pending';
    const scanner = new ScriptedScanner();
    await openApp('/foods', foods, undefined, scanner, products);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Add your first food' }));
    await fill(user, OATS);
    await user.press(screen.getByRole('button', { name: 'Scan barcode' }));
    await act(async () => scanner.read('5711953068881'));
    await screen.findByText('Looking up…');

    // When the food is saved before Open Food Facts answers
    await user.press(screen.getByRole('button', { name: 'Save food' }));

    // Then the oats are kept with the barcode that was read
    await screen.findByText('Rolled oats');
    expect((await foods.list()).map(({ name, barcode }) => [name, barcode])).toEqual([
      ['rolled oats', '5711953068881'],
    ]);
  });

  it('saves the food Open Food Facts filled in with its barcode, and its macros alone', async () => {
    // Given Nutella filled in from a scan over Foods
    const foods = new InMemoryFoodStore();
    const products = new ScriptedProductLookup();
    products.answer = { kind: 'found', product: NUTELLA };
    const scanner = new ScriptedScanner();
    await openApp('/foods', foods, undefined, scanner, products);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Add your first food' }));
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));
    await act(async () => scanner.read('3017620422003'));
    await screen.findByDisplayValue('Nutella');

    // When the food is saved
    await user.press(screen.getByRole('button', { name: 'Save food' }));

    // Then Nutella is kept with its barcode and its macros; the stated 539 kcal is not kept
    await screen.findByText('Nutella');
    expect(await foods.list()).toEqual([
      {
        id: 1,
        name: 'Nutella',
        macros: { protein: 6.3, carbohydrate: 57.5, fat: 30.9 },
        barcode: '3017620422003',
        tags: [],
      },
    ]);
  });
});

describe('Add food, a lookup that comes back empty-handed', () => {
  it('says Open Food Facts does not know a product it answered nothing usable for', async () => {
    // Given Open Food Facts that answers it does not know the barcode, and Add food with Scan barcode pressed
    const products = new ScriptedProductLookup();
    products.answer = { kind: 'not known' };
    const scanner = new ScriptedScanner();
    await openApp('/add-food', new InMemoryFoodStore(), undefined, scanner, products);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));

    // When the scanner reads a barcode
    await act(async () => scanner.read('5799999999994'));

    // Then Add food says Open Food Facts does not know it, and that the barcode is kept with the food
    expect(await screen.findByText('Open Food Facts doesn’t know this product')).toBeOnTheScreen();
    expect(
      screen.getByText('Fill in the details from its label. The barcode is kept with the food.'),
    ).toBeOnTheScreen();
  });

  it('says the lookup did not get through when Open Food Facts gave no answer', async () => {
    // Given Open Food Facts that gives no answer, and Add food with Scan barcode pressed
    const products = new ScriptedProductLookup();
    products.answer = { kind: 'no answer' };
    const scanner = new ScriptedScanner();
    await openApp('/add-food', new InMemoryFoodStore(), undefined, scanner, products);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));

    // When the scanner reads a barcode
    await act(async () => scanner.read('5711953068881'));

    // Then Add food says it could not look the product up, not that the product is unknown
    expect(await screen.findByText('Couldn’t look that up')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'The lookup didn’t get through, so MacroPilot can’t say whether this product is known. Try again in a moment, or fill in the details from the label.',
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByText('Open Food Facts doesn’t know this product')).not.toBeOnTheScreen();
  });

  it('replaces the fill of an earlier product when a new scan is not known, clearing what was untouched', async () => {
    // Given Nutella filled in from a scan, and Open Food Facts that now does not know the next barcode
    const products = new ScriptedProductLookup();
    products.answer = { kind: 'found', product: NUTELLA };
    const scanner = new ScriptedScanner();
    await openApp('/add-food', new InMemoryFoodStore(), undefined, scanner, products);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));
    await act(async () => scanner.read('3017620422003'));
    await screen.findByDisplayValue('Nutella');
    products.answer = { kind: 'not known' };

    // When Scan again reads a barcode Open Food Facts does not know
    await user.press(await screen.findByRole('button', { name: 'Scan again' }));
    await act(async () => scanner.read('5799999999994'));

    // Then the note says it is not known, Nutella's note and figures are gone, and the new barcode stands
    expect(await screen.findByText('Open Food Facts doesn’t know this product')).toBeOnTheScreen();
    expect(screen.queryByText('Filled from Open Food Facts')).not.toBeOnTheScreen();
    expect(screen.queryByText(/^Stated on the label/)).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Name')).toHaveDisplayValue('');
    expect(screen.getByLabelText('Protein per 100 g')).toHaveDisplayValue('');
    expect(screen.getByText('Barcode 5799999999994')).toBeOnTheScreen();
  });

  it('gives way to the notice when Scan again, after no answer, finds the product', async () => {
    // Given a lookup that gave no answer, then Open Food Facts back and knowing Nutella
    const products = new ScriptedProductLookup();
    products.answer = { kind: 'no answer' };
    const scanner = new ScriptedScanner();
    await openApp('/add-food', new InMemoryFoodStore(), undefined, scanner, products);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));
    await act(async () => scanner.read('3017620422003'));
    await screen.findByText('Couldn’t look that up');
    products.answer = { kind: 'found', product: NUTELLA };

    // When Scan again reads the barcode once more
    await user.press(await screen.findByRole('button', { name: 'Scan again' }));
    await act(async () => scanner.read('3017620422003'));

    // Then Nutella fills the form under its notice, and the note that it did not get through is gone
    expect(await screen.findByText('Filled from Open Food Facts')).toBeOnTheScreen();
    expect(screen.queryByText('Couldn’t look that up')).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Name')).toHaveDisplayValue('Nutella');
  });

  it('saves the food typed in with the barcode scanned, after a note, and the next scan of it is already a food', async () => {
    // Given the oats typed over Foods, then a barcode Open Food Facts gave no answer for
    const foods = new InMemoryFoodStore();
    const products = new ScriptedProductLookup();
    products.answer = { kind: 'no answer' };
    const scanner = new ScriptedScanner();
    await openApp('/foods', foods, undefined, scanner, products);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Add your first food' }));
    await fill(user, OATS);
    await user.press(screen.getByRole('button', { name: 'Scan barcode' }));
    await act(async () => scanner.read('5799999999994'));
    await screen.findByText('Couldn’t look that up');

    // When the food is saved, and Add food is opened to scan the same barcode again
    await user.press(screen.getByRole('button', { name: 'Save food' }));
    await screen.findByText('Rolled oats');
    await user.press(await screen.findByRole('button', { name: 'Add food' }));
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));
    await act(async () => scanner.read('5799999999994'));

    // Then the oats were kept with that barcode, and the second scan says they are already in your foods
    expect((await foods.list()).map(({ barcode }) => barcode)).toEqual(['5799999999994']);
    expect(await screen.findByText('Already in your foods')).toBeOnTheScreen();
  });

  it('stands above the barcode line and the fields, where a screen reader reaches it first', async () => {
    // Given a lookup that gave no answer for a barcode, read from Add food
    const products = new ScriptedProductLookup();
    products.answer = { kind: 'no answer' };
    const scanner = new ScriptedScanner();
    await openApp('/add-food', new InMemoryFoodStore(), undefined, scanner, products);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));

    // When the scanner reads the barcode
    await act(async () => scanner.read('5799999999994'));

    // Then the note comes before the barcode line, which comes before the fields
    await screen.findByText('Couldn’t look that up');
    const lines = screen.getAllByText(/^(Couldn’t look that up|Barcode 5799999999994)$/);
    expect(lines.map((line) => line.children[0])).toEqual([
      'Couldn’t look that up',
      'Barcode 5799999999994',
    ]);
  });

  it('takes the note down while Scan again looks up, so it never says the lookup failed while it runs', async () => {
    // Given a lookup that gave no answer, and Open Food Facts that now has not answered yet
    const products = new ScriptedProductLookup();
    products.answer = { kind: 'no answer' };
    const scanner = new ScriptedScanner();
    await openApp('/add-food', new InMemoryFoodStore(), undefined, scanner, products);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));
    await act(async () => scanner.read('5711953068881'));
    await screen.findByText('Couldn’t look that up');
    products.answer = 'pending';

    // When Scan again reads another barcode, and the lookup is still running
    await user.press(await screen.findByRole('button', { name: 'Scan again' }));
    await act(async () => scanner.read('3017620422003'));

    // Then it says it is looking up, and the note about the earlier lookup is gone
    expect(await screen.findByText('Looking up…')).toBeOnTheScreen();
    expect(screen.queryByText('Couldn’t look that up')).not.toBeOnTheScreen();
  });

  it('takes the filled note down while Scan again looks up, so it never speaks for the barcode now being read', async () => {
    // Given Nutella filled in from a scan, and Open Food Facts that has not answered the next one yet
    const products = new ScriptedProductLookup();
    products.answer = { kind: 'found', product: NUTELLA };
    const scanner = new ScriptedScanner();
    await openApp('/add-food', new InMemoryFoodStore(), undefined, scanner, products);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));
    await act(async () => scanner.read('3017620422003'));
    await screen.findByText('Filled from Open Food Facts');
    products.answer = 'pending';

    // When Scan again reads another barcode, and the lookup is still running
    await user.press(await screen.findByRole('button', { name: 'Scan again' }));
    await act(async () => scanner.read('5799999999994'));

    // Then it is looking up, and Nutella's note and its stated kcal are not drawn over the new barcode
    expect(await screen.findByText('Looking up…')).toBeOnTheScreen();
    expect(screen.queryByText('Filled from Open Food Facts')).not.toBeOnTheScreen();
    expect(screen.queryByText(/^Stated on the label/)).not.toBeOnTheScreen();
  });

  it('keeps the fill when the barcode it came from is scanned again and the lookup gets no answer', async () => {
    // Given Nutella filled in from a scan, and the user's own name for it typed over Nutella
    const products = new ScriptedProductLookup();
    products.answer = { kind: 'found', product: NUTELLA };
    const scanner = new ScriptedScanner();
    await openApp('/add-food', new InMemoryFoodStore(), undefined, scanner, products);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));
    await act(async () => scanner.read('3017620422003'));
    await screen.findByDisplayValue('Nutella');
    await user.clear(screen.getByLabelText('Name'));
    await user.type(screen.getByLabelText('Name'), 'My spread');
    products.answer = { kind: 'no answer' };

    // When Scan again reads the same barcode, and Open Food Facts gives no answer
    await user.press(await screen.findByRole('button', { name: 'Scan again' }));
    await act(async () => scanner.read('3017620422003'));

    // Then the note says the lookup did not get through, and Nutella's figures, its note and the name stay
    expect(await screen.findByText('Couldn’t look that up')).toBeOnTheScreen();
    expect(screen.getByLabelText('Protein per 100 g')).toHaveDisplayValue('6.3');
    expect(screen.getByLabelText('Name')).toHaveDisplayValue('My spread');
    expect(screen.getByText('Filled from Open Food Facts')).toBeOnTheScreen();
  });

  it('clears the fill when another barcode is scanned and the lookup gets no answer', async () => {
    // Given Nutella filled in from a scan, and Open Food Facts that now gives no answer
    const products = new ScriptedProductLookup();
    products.answer = { kind: 'found', product: NUTELLA };
    const scanner = new ScriptedScanner();
    await openApp('/add-food', new InMemoryFoodStore(), undefined, scanner, products);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));
    await act(async () => scanner.read('3017620422003'));
    await screen.findByDisplayValue('Nutella');
    products.answer = { kind: 'no answer' };

    // When Scan again reads a different barcode
    await user.press(await screen.findByRole('button', { name: 'Scan again' }));
    await act(async () => scanner.read('5799999999994'));

    // Then Nutella's figures and note are gone, and the lookup's note stands
    expect(await screen.findByText('Couldn’t look that up')).toBeOnTheScreen();
    expect(screen.getByLabelText('Name')).toHaveDisplayValue('');
    expect(screen.getByLabelText('Protein per 100 g')).toHaveDisplayValue('');
    expect(screen.queryByText('Filled from Open Food Facts')).not.toBeOnTheScreen();
  });

  it('clears the fill when the barcode it came from is scanned again and is now not known', async () => {
    // Given Nutella filled in from a scan, and Open Food Facts that now answers that it does not know it
    const products = new ScriptedProductLookup();
    products.answer = { kind: 'found', product: NUTELLA };
    const scanner = new ScriptedScanner();
    await openApp('/add-food', new InMemoryFoodStore(), undefined, scanner, products);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Scan barcode' }));
    await act(async () => scanner.read('3017620422003'));
    await screen.findByDisplayValue('Nutella');
    products.answer = { kind: 'not known' };

    // When Scan again reads the same barcode
    await user.press(await screen.findByRole('button', { name: 'Scan again' }));
    await act(async () => scanner.read('3017620422003'));

    // Then an answer is not an outage: the note says it is not known, and Nutella's figures are gone
    expect(await screen.findByText('Open Food Facts doesn’t know this product')).toBeOnTheScreen();
    expect(screen.getByLabelText('Protein per 100 g')).toHaveDisplayValue('');
    expect(screen.queryByText('Filled from Open Food Facts')).not.toBeOnTheScreen();
  });
});
