import { act, screen, userEvent, within } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { ScriptedAsk } from '@/components/ScriptedAsk';
import { TestProviders } from '@/components/TestProviders';
import { weighedEntry } from '@/domain/entry';
import { ScriptedClock } from '@/lifecycle/ScriptedClock';
import { InMemoryEntryStore } from '@/storage/InMemoryEntryStore';
import { InMemoryFoodStore } from '@/storage/InMemoryFoodStore';
import { InMemoryRecipeStore } from '@/storage/InMemoryRecipeStore';

import FoodsStack from './(tabs)/(foods)/_layout';
import Foods from './(tabs)/(foods)/foods';
import TodayStack from './(tabs)/(today)/_layout';
import Today from './(tabs)/(today)/index';
import TabsLayout from './(tabs)/_layout';
import Developer from './(tabs)/developer';
import AddFood from './add-food';
import Log from './log';
import LogEstimate from './log-estimate';
import LogFood from './log-food';

const OATS = { name: 'rolled OATS', macros: { protein: 13, carbohydrate: 20, fat: 18 } };
const COFFEE = { name: 'coffee', macros: { protein: 0, carbohydrate: 0, fat: 0 } };

/** Noon on 24 November 2026, on a phone in UTC. */
const atNoon = () => {
  const clock = new ScriptedClock();
  clock.advance(Date.UTC(2026, 10, 24, 12));
  return clock;
};

/** A store of `kept` foods, and one of entries of them. */
const storesOf = async (...kept: (typeof OATS)[]) => {
  const foods = new InMemoryFoodStore();
  for (const food of kept) await foods.add(food);
  return { foods, entries: new InMemoryEntryStore(await foods.list()) };
};

/** Opens the app on Log, over those stores. */
const openLog = (
  stores: { foods: InMemoryFoodStore; entries: InMemoryEntryStore; ask?: ScriptedAsk },
  clock = atNoon(),
) =>
  renderRouter(
    {
      _layout: () => <Stack />,
      '(tabs)/_layout': TabsLayout,
      '(tabs)/(today)/_layout': TodayStack,
      '(tabs)/(today)/index': Today,
      // A sheet over the tabs, not a tab (DESIGN.md, Navigation).
      log: Log,
      '(tabs)/(foods)/_layout': FoodsStack,
      '(tabs)/(foods)/foods': Foods,
      '(tabs)/developer': Developer,
      'log-food': LogFood,
      'log-estimate': LogEstimate,
      'add-food': AddFood,
    },
    {
      initialUrl: '/log',
      wrapper: ({ children }: { children: ReactNode }) => (
        <TestProviders clock={clock} {...stores}>
          {children}
        </TestProviders>
      ),
    },
  );

/** Opens a food's form from Log, and types `grams` in it. */
const weigh = async (user: ReturnType<typeof userEvent.setup>, food: RegExp, grams: string) => {
  await user.press(await screen.findByRole('button', { name: food }));
  await user.type(await screen.findByLabelText('Weight (g)'), grams);
};

describe('Log', () => {
  it('logs the grams of a food pressed, and says so on Log', async () => {
    // Given Log open on two foods, and 80 g typed for one of them
    const stores = await storesOf(OATS, COFFEE);
    await openLog(stores);
    const user = userEvent.setup();
    await weigh(user, /^Log Rolled oats/, '80');

    // When the user logs it
    await user.press(screen.getByRole('button', { name: 'Log entry' }));

    // Then the form is gone, Log says what was logged, and the entry is on the phone's day
    expect(await screen.findByText('Logged: Rolled oats')).toBeOnTheScreen();
    expect(screen.getByText('80 g, 235 kcal, 10 g protein')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Weight (g)')).not.toBeOnTheScreen();
    expect(await stores.entries.listOn('2026-11-24')).toMatchObject([
      { name: 'rolled OATS', grams: 80 },
    ]);
  });

  it('logs an estimate where nothing is kept, and says so without the protein it does not state', async () => {
    // Given Log open with no foods, and an estimate filled but for its protein
    const stores = await storesOf();
    await openLog(stores);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Log an estimate instead' }));
    await user.type(await screen.findByLabelText('Label'), 'pub LUNCH');
    await user.type(screen.getByLabelText('Calories'), '850');

    // When the user logs it
    await user.press(screen.getByRole('button', { name: 'Log estimated entry' }));

    // Then Log says so, and it is kept on the phone's day, with no protein
    expect(await screen.findByText('Logged: Pub lunch')).toBeOnTheScreen();
    expect(screen.getByText('about 850 kcal')).toBeOnTheScreen();
    expect(screen.getByLabelText('Logged: Pub lunch, about 850 calories')).toBeOnTheScreen();
    expect(screen).toHavePathname('/log');
    expect(await stores.entries.listOn('2026-11-24')).toEqual([
      { id: 1, day: '2026-11-24', label: 'pub LUNCH', name: 'pub LUNCH', calories: 850 },
    ]);
  });

  it.each([
    ['30', 'about 1 kcal, 30 g protein', 'about 1 calorie, 30 grams of protein'],
    ['0', 'about 1 kcal, 0 g protein', 'about 1 calorie, 0 grams of protein'],
  ])('says the %s g of protein an estimate states', async (typed, shown, spoken) => {
    // Given an estimate of the fewest calories it can have, with its protein
    await openLog(await storesOf());
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Log an estimate instead' }));
    await user.type(await screen.findByLabelText('Label'), 'broth');
    await user.type(screen.getByLabelText('Calories'), '1');
    await user.type(screen.getByLabelText('Protein (optional)'), typed);

    // When the user logs it
    await user.press(screen.getByRole('button', { name: 'Log estimated entry' }));

    // Then Log says it, a zero as any figure
    expect(await screen.findByLabelText(`Logged: Broth, ${spoken}`)).toBeOnTheScreen();
    expect(screen.getByText(shown)).toBeOnTheScreen();
  });

  it('says what a label is like, and gives no figure the user did not', async () => {
    // Given Log
    await openLog(await storesOf());

    // When the user opens an estimate
    await userEvent.press(await screen.findByRole('button', { name: 'Log an estimate instead' }));

    // Then its label has an example, and every field is empty
    expect(await screen.findByPlaceholderText('e.g. Lunch at restaurant')).toHaveDisplayValue('');
    expect(screen.getByLabelText('Calories')).toHaveDisplayValue('');
    expect(screen.getByLabelText('Protein (optional)')).toHaveDisplayValue('');
  });

  it('refuses an estimate beside each field that is wrong, and logs nothing', async () => {
    // Given an estimate with a label of spaces, no calories and negative protein
    const stores = await storesOf();
    await openLog(stores);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Log an estimate instead' }));
    await user.type(await screen.findByLabelText('Label'), '  ');
    await user.type(screen.getByLabelText('Protein (optional)'), '-1');

    // When the user logs it
    await user.press(screen.getByRole('button', { name: 'Log estimated entry' }));

    // Then each says what is wrong, in words and to a screen reader, and nothing is logged
    expect(await screen.findByText('Enter a label for this entry')).toBeOnTheScreen();
    expect(screen.getByText('Not saved. A field above needs changing.')).toBeOnTheScreen();
    expect(screen.getByLabelText('Label')).toHaveProp(
      'accessibilityHint',
      'Enter a label for this entry',
    );
    expect(screen.getByLabelText('Calories')).toHaveProp(
      'accessibilityHint',
      'Enter an estimated calorie figure',
    );
    expect(screen.getByLabelText('Protein (optional)')).toHaveProp(
      'accessibilityHint',
      'Protein can’t be negative',
    );
    expect(await stores.entries.listOn('2026-11-24')).toHaveLength(0);
  });

  it('says the grams are wrong as soon as the field is left, before they are logged', async () => {
    // Given Log open on a food
    await openLog(await storesOf(OATS));
    const user = userEvent.setup();

    // When its form is opened, 0 typed and the field left
    await weigh(user, /^Log Rolled oats/, '0');

    // Then the fault is said
    expect(await screen.findByText('Grams must be greater than 0')).toBeOnTheScreen();
  });

  it('says an estimate’s field is wrong as soon as it is left, before it is logged', async () => {
    // Given the estimate open
    await openLog(await storesOf());
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Log an estimate instead' }));

    // When 0 calories are typed and the field left
    await user.type(await screen.findByLabelText('Calories'), '0');

    // Then its fault is said, and of no field not yet reached
    expect(await screen.findByText('Calories must be at least 1')).toBeOnTheScreen();
    expect(screen.queryByText('Enter a label for this entry')).not.toBeOnTheScreen();
  });

  it('says nothing was saved only once a save is refused, not as a field is left', async () => {
    // Given the estimate open
    await openLog(await storesOf());
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Log an estimate instead' }));

    // When 0 calories are typed and the field left
    await user.type(await screen.findByLabelText('Calories'), '0');

    // Then the field says what is wrong, and the button says nothing of a save
    expect(await screen.findByText('Calories must be at least 1')).toBeOnTheScreen();
    expect(screen.queryByText('Not saved. A field above needs changing.')).not.toBeOnTheScreen();
  });

  it('refuses an estimate of 0 calories beside its field, and logs nothing', async () => {
    // Given an estimate of a label and 0 calories
    const stores = await storesOf();
    await openLog(stores);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Log an estimate instead' }));
    await user.type(await screen.findByLabelText('Label'), 'black coffee');
    await user.type(screen.getByLabelText('Calories'), '0');

    // When the user logs it
    await user.press(screen.getByRole('button', { name: 'Log estimated entry' }));

    // Then the field says what is wrong, and nothing is logged
    expect(await screen.findByText('Calories must be at least 1')).toBeOnTheScreen();
    expect(await stores.entries.listOn('2026-11-24')).toHaveLength(0);
  });

  it('asks for the grams of the food pressed, with none stated yet', async () => {
    // Given Log open on two foods
    await openLog(await storesOf(OATS, COFFEE));

    // When the user presses one
    await userEvent.press(await screen.findByRole('button', { name: /^Log Coffee/ }));

    // Then its form names it, and its grams are blank rather than a figure
    expect(await screen.findByRole('header', { name: 'Coffee' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Weight (g)')).toHaveDisplayValue('');
  });

  it('names the food in full on its form, under a bar that says what the form does', async () => {
    // Given Log open on a food whose name is longer than a bar holds
    const name = 'greek yoghurt with honey, walnuts and a little cinnamon, 10% fat';
    await openLog(await storesOf({ ...OATS, name }));

    // When the user presses it
    await userEvent.press(await screen.findByRole('button', { name: /^Log Greek yoghurt/ }));

    // Then the bar says Log entry, and the page names the food whole
    expect(await screen.findByRole('header', { name: 'Log entry' })).toBeOnTheScreen();
    expect(
      screen.getByRole('header', {
        name: 'Greek yoghurt with honey, walnuts and a little cinnamon, 10% fat',
      }),
    ).toBeOnTheScreen();
  });

  it('names a food’s row by what pressing it does, and by its figures', async () => {
    // Given a food kept
    const stores = await storesOf(OATS);

    // When the user opens Log
    await openLog(stores);

    // Then its row is a button that says so, with all that is seen on it
    expect(
      await screen.findByRole('button', {
        name: 'Log Rolled oats, 294 calories, 13 grams of protein per 100 grams',
      }),
    ).toBeOnTheScreen();
  });

  it.each([
    ['blank', '', 'Enter the weight in grams'],
    ['0', '0', 'Grams must be greater than 0'],
    ['negative', '-5', 'Grams must be greater than 0'],
  ])('refuses grams that are %s, beside the field, and logs nothing', async (_, typed, fault) => {
    // Given a food's form with those grams
    const stores = await storesOf(OATS);
    await openLog(stores);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: /^Log Rolled oats/ }));
    const field = await screen.findByLabelText('Weight (g)');
    if (typed) await user.type(field, typed);

    // When the user logs it
    await user.press(screen.getByRole('button', { name: 'Log entry' }));

    // Then the form says what is wrong, in words and to a screen reader, and nothing is logged
    expect(await screen.findByText(fault)).toBeOnTheScreen();
    expect(screen.getByLabelText('Weight (g)')).toHaveProp('accessibilityHint', fault);
    expect(await stores.entries.listOn('2026-11-24')).toHaveLength(0);
  });

  it('logs one entry however quickly the button is pressed again', async () => {
    // Given 80 g typed, over a store that takes a while to write, and the button pressed
    const stores = await storesOf(OATS);
    const written = stores.entries.holdWrites();
    await openLog(stores);
    const user = userEvent.setup();
    await weigh(user, /^Log Rolled oats/, '80');
    const button = screen.getByRole('button', { name: 'Log entry' });
    await user.press(button);

    // When it is pressed again before the entry is written
    await user.press(button);

    // Then one entry is logged
    await act(async () => written());
    expect(await screen.findByText('Logged: Rolled oats')).toBeOnTheScreen();
    expect(await stores.entries.listOn('2026-11-24')).toHaveLength(1);
  });

  it('leaves the user where they have gone by the time an entry is written', async () => {
    // Given an entry still being written, with the user gone back and on to another food's form
    const stores = await storesOf(OATS, COFFEE);
    const written = stores.entries.holdWrites();
    await openLog(stores);
    const user = userEvent.setup();
    await weigh(user, /^Log Rolled oats/, '80');
    await user.press(screen.getByRole('button', { name: 'Log entry' }));
    await act(() => router.back());
    await weigh(user, /^Log Coffee/, '250');

    // When it is written
    await act(async () => written());

    // Then the other food's form is still open, with what was typed in it
    expect(screen.getByLabelText('Weight (g)')).toHaveDisplayValue('250');
  });

  it('is on Today once it is written, where the user had gone there by then', async () => {
    // Given an entry still being written, with the user gone back and on to Today
    const stores = await storesOf(OATS);
    const written = stores.entries.holdWrites();
    await openLog(stores);
    const user = userEvent.setup();
    await weigh(user, /^Log Rolled oats/, '80');
    await user.press(screen.getByRole('button', { name: 'Log entry' }));
    await act(() => router.back());
    await act(() => router.navigate('/'));
    expect(await screen.findByText('Nothing logged yet')).toBeOnTheScreen();

    // When it is written
    await act(async () => written());

    // Then Today has it
    expect(await screen.findByText('80 g, 10 g protein')).toBeOnTheScreen();
    expect(screen.queryByText('Nothing logged yet')).not.toBeOnTheScreen();
  });

  it('is on the phone’s day when it is saved, not when its form was opened', async () => {
    // Given a phone ten hours ahead of UTC, a form opened a minute before its midnight, and two gone by
    const clock = new ScriptedClock();
    clock.setUtcOffset(600);
    clock.advance(Date.UTC(2026, 10, 24, 13, 59));
    const stores = await storesOf(OATS);
    await openLog(stores, clock);
    const user = userEvent.setup();
    await weigh(user, /^Log Rolled oats/, '80');
    await act(async () => clock.advance(2 * 60_000));

    // When the user logs it
    await user.press(screen.getByRole('button', { name: 'Log entry' }));

    // Then it is on the day that has begun there, which in UTC has not
    await screen.findByText('Logged: Rolled oats');
    expect(await stores.entries.listOn('2026-11-25')).toHaveLength(1);
    expect(await stores.entries.listOn('2026-11-24')).toHaveLength(0);
  });

  it('keeps what it said was logged through a form left without logging, and replaces it', async () => {
    // Given an entry logged and said so, and a second food's form opened and left, discarded
    const ask = new ScriptedAsk();
    await openLog({ ...(await storesOf(OATS, COFFEE)), ask });
    const user = userEvent.setup();
    await weigh(user, /^Log Rolled oats/, '80');
    await user.press(screen.getByRole('button', { name: 'Log entry' }));
    await screen.findByText('Logged: Rolled oats');
    await weigh(user, /^Log Coffee/, '250');
    await act(() => router.back());
    await act(async () => ask.answer(true));
    expect(screen.getByText('Logged: Rolled oats')).toBeOnTheScreen();
    await weigh(user, /^Log Coffee/, '250');

    // When the second food is logged
    await user.press(screen.getByRole('button', { name: 'Log entry' }));

    // Then it alone is said, a known zero and all, and announced as it is
    expect(await screen.findByText('Logged: Coffee')).toBeOnTheScreen();
    expect(screen.getByText('250 g, 0 kcal, 0 g protein')).toBeOnTheScreen();
    expect(screen.queryByText('Logged: Rolled oats')).not.toBeOnTheScreen();
    expect(
      screen.getByLabelText('Logged: Coffee, 250 grams, 0 calories, 0 grams of protein'),
    ).toHaveProp('accessibilityLiveRegion', 'polite');
  });

  it('sets a weight’s thousands apart', async () => {
    // Given a food's grams typed, over a thousand
    await openLog(await storesOf(OATS));
    const user = userEvent.setup();
    await weigh(user, /^Log Rolled oats/, '1500');

    // When it is logged
    await user.press(screen.getByRole('button', { name: 'Log entry' }));

    // Then its grams are said with a comma, and its calories without
    expect(
      await screen.findByText('1,500\u00a0g, 4410\u00a0kcal, 195\u00a0g protein', {
        normalizer: (text) => text,
      }),
    ).toBeOnTheScreen();
  });

  it('says a food to be weighed could not be read, and reads it when asked', async () => {
    // Given a food pressed that could not be read for its form, and now can be
    const stores = await storesOf(OATS);
    await openLog(stores);
    const food = await screen.findByRole('button', { name: /^Log Rolled oats/ });
    stores.foods.unreadable = true;
    const user = userEvent.setup();
    await user.press(food);
    const tryAgain = await screen.findByRole('button', { name: 'Retry' });
    expect(screen.getByText('Couldn’t load your foods')).toBeOnTheScreen();
    stores.foods.unreadable = false;

    // When the user tries again
    await user.press(tryAgain);

    // Then its grams are asked for
    expect(await screen.findByLabelText('Weight (g)')).toBeOnTheScreen();
  });

  it('asks for another food’s grams anew, when a link opens it over the first', async () => {
    // Given 80 g typed for one food
    await openLog(await storesOf(OATS, COFFEE));
    await weigh(userEvent.setup(), /^Log Rolled oats/, '80');

    // When a link opens the other's form
    await act(() => router.navigate({ pathname: '/log-food', params: { id: 2 } }));

    // Then its grams are blank, not the first food's
    expect(await screen.findByRole('header', { name: 'Coffee' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Weight (g)')).toHaveDisplayValue('');
  });

  it('clears what it said was logged when Log is left after a food’s form', async () => {
    // Given an entry logged and said so, a form opened over Log and left, and the sheet closed by its X
    await openLog(await storesOf(OATS, COFFEE));
    const user = userEvent.setup();
    await weigh(user, /^Log Rolled oats/, '80');
    await user.press(screen.getByRole('button', { name: 'Log entry' }));
    await screen.findByText('Logged: Rolled oats');
    await user.press(await screen.findByRole('button', { name: /^Log Coffee/ }));
    await screen.findByRole('header', { name: 'Coffee' });
    await user.press(screen.getByRole('button', { name: 'Cancel' }));
    await screen.findByText('Logged: Rolled oats');
    await user.press(screen.getByRole('button', { name: 'Cancel' }));
    await screen.findByRole('header', { name: 'Today' });

    // When the user comes back to Log
    await act(() => router.navigate('/log'));

    // Then it says nothing was logged
    expect(await screen.findByRole('header', { name: 'Log' })).toBeOnTheScreen();
    expect(screen.queryByText('Logged: Rolled oats')).not.toBeOnTheScreen();
  });

  it('cancels back to Log from a food that is not kept', async () => {
    // Given a link to the form of a food that is not among the user's
    await openLog(await storesOf(OATS));
    await screen.findByRole('button', { name: /^Log Rolled oats/ });
    await act(() => router.navigate({ pathname: '/log-food', params: { id: 99 } }));
    const cancel = await screen.findByRole('button', { name: 'Cancel' });
    expect(await screen.findByText('This food is not in your foods')).toBeOnTheScreen();
    expect(screen.queryByText('Build your food catalog')).not.toBeOnTheScreen();

    // When the user cancels
    await userEvent.press(cancel);

    // Then Log is open
    expect(screen).toHavePathname('/log');
  });

  it('cancels back to Log from a food that could not be read', async () => {
    // Given a food pressed that could not be read for its form
    const stores = await storesOf(OATS);
    await openLog(stores);
    const food = await screen.findByRole('button', { name: /^Log Rolled oats/ });
    stores.foods.unreadable = true;
    const user = userEvent.setup();
    await user.press(food);
    await screen.findByText('Couldn’t load your foods');
    stores.foods.unreadable = false;

    // When the user cancels
    await user.press(screen.getByRole('button', { name: 'Cancel' }));

    // Then Log is there, with the food on it
    expect(await screen.findByRole('button', { name: /^Log Rolled oats/ })).toBeOnTheScreen();
    expect(screen).toHavePathname('/log');
    expect(screen.queryByText('Couldn’t load your foods')).not.toBeOnTheScreen();
  });

  it('asks Discard this entry? before a food’s form with grams typed is left, and keeps it when kept', async () => {
    // Given 80 g of a food typed
    const ask = new ScriptedAsk();
    await openLog({ ...(await storesOf(OATS)), ask });
    const user = userEvent.setup();
    await weigh(user, /^Log Rolled oats/, '80');

    // When the user cancels, and then keeps the form
    await user.press(screen.getByRole('button', { name: 'Cancel' }));
    expect(ask.question).toEqual({ title: 'Discard this entry?', loses: 'Discard' });
    await act(async () => ask.answer(false));

    // Then the form is there, with what was typed
    expect(screen.getByLabelText('Weight (g)')).toHaveDisplayValue('80');
  });

  it('asks Discard this estimate? before an estimate with a label typed is left, and keeps it when kept', async () => {
    // Given an estimate's form with a label typed
    const ask = new ScriptedAsk();
    await openLog({ ...(await storesOf(OATS)), ask });
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Log an estimate instead' }));
    await user.type(await screen.findByLabelText('Label'), 'pub lunch');

    // When the user cancels, and then keeps the form
    await user.press(screen.getByRole('button', { name: 'Cancel' }));
    expect(ask.question).toEqual({ title: 'Discard this estimate?', loses: 'Discard' });
    await act(async () => ask.answer(false));

    // Then the form is there, with what was typed
    expect(screen.getByLabelText('Label')).toHaveDisplayValue('pub lunch');
  });

  it('cancels back to Log with nothing logged', async () => {
    // Given 80 g of a food typed
    const stores = await storesOf(OATS);
    const ask = new ScriptedAsk();
    await openLog({ ...stores, ask });
    const user = userEvent.setup();
    await weigh(user, /^Log Rolled oats/, '80');

    // When the user cancels, and discards what was typed
    await user.press(screen.getByRole('button', { name: 'Cancel' }));
    await act(async () => ask.answer(true));

    // Then Log is there, saying nothing was logged, and nothing was
    expect(await screen.findByRole('header', { name: 'Log' })).toBeOnTheScreen();
    expect(screen.queryByLabelText('Weight (g)')).not.toBeOnTheScreen();
    expect(screen.queryByText(/^Logged/)).not.toBeOnTheScreen();
    expect(await stores.entries.listOn('2026-11-24')).toHaveLength(0);
  });

  it('clears what it said was logged once Log is left', async () => {
    // Given an entry logged and said so, and the sheet closed by its X
    await openLog(await storesOf(OATS));
    const user = userEvent.setup();
    await weigh(user, /^Log Rolled oats/, '80');
    await user.press(screen.getByRole('button', { name: 'Log entry' }));
    await screen.findByText('Logged: Rolled oats');
    await user.press(screen.getByRole('button', { name: 'Cancel' }));
    await screen.findByRole('header', { name: 'Today' });

    // When the user comes back to Log
    await act(() => router.navigate('/log'));

    // Then it says nothing was logged
    expect(await screen.findByRole('header', { name: 'Log' })).toBeOnTheScreen();
    expect(screen.queryByText('Logged: Rolled oats')).not.toBeOnTheScreen();
  });

  it('says foods that could not be read were not, under no heading, and reads them when asked', async () => {
    // Given Log open on foods that could not be read, and now can be
    const stores = await storesOf(OATS);
    stores.foods.unreadable = true;
    await openLog(stores);
    const tryAgain = await screen.findByRole('button', { name: 'Retry' });
    expect(screen.getByText('Couldn’t load your foods')).toBeOnTheScreen();
    expect(screen.queryByText('Build your food catalog')).not.toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'All foods' })).not.toBeOnTheScreen();
    stores.foods.unreadable = false;

    // When the user tries again
    await userEvent.press(tryAgain);

    // Then they are there, under their heading
    expect(await screen.findByRole('button', { name: /^Log Rolled oats/ })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'All foods' })).toBeOnTheScreen();
  });

  it('keeps an estimate when the save fails, says so, and logs one when its button is pressed twice', async () => {
    // Given an estimate that could not be saved, with the store now able to, a while later
    const stores = await storesOf();
    stores.entries.unwritable = true;
    await openLog(stores);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Log an estimate instead' }));
    await user.type(await screen.findByLabelText('Label'), 'pub lunch');
    await user.type(screen.getByLabelText('Calories'), '850');
    await user.press(screen.getByRole('button', { name: 'Log estimated entry' }));
    await screen.findByText('Could not save entry. What you typed is still here.');
    expect(screen.getByLabelText('Label')).toHaveDisplayValue('pub lunch');
    expect(screen.getByLabelText('Calories')).toHaveDisplayValue('850');
    stores.entries.unwritable = false;
    const written = stores.entries.holdWrites();
    await user.press(screen.getByRole('button', { name: 'Log estimated entry' }));

    // When the user presses the button again
    await user.press(screen.getByRole('button', { name: 'Log estimated entry' }));

    // Then it is logged, once
    await act(async () => written());
    expect(await screen.findByText('Logged: Pub lunch')).toBeOnTheScreen();
    expect(await stores.entries.listOn('2026-11-24')).toHaveLength(1);
  });

  it('keeps the grams when the save fails, says so, and logs when tried again', async () => {
    // Given 80 g that could not be saved, with the store now able to
    const stores = await storesOf(OATS);
    stores.entries.unwritable = true;
    await openLog(stores);
    const user = userEvent.setup();
    await weigh(user, /^Log Rolled oats/, '80');
    await user.press(screen.getByRole('button', { name: 'Log entry' }));
    await screen.findByText('Could not save entry. What you typed is still here.');
    expect(screen.getByLabelText('Weight (g)')).toHaveDisplayValue('80');
    stores.entries.unwritable = false;

    // When the user presses the button again
    await user.press(screen.getByRole('button', { name: 'Log entry' }));

    // Then it is logged
    expect(await screen.findByText('Logged: Rolled oats')).toBeOnTheScreen();
  });
});

describe('Logging for tomorrow', () => {
  it('opens a food’s form on today', async () => {
    // Given Log open on a food, on Tuesday 24 November
    await openLog(await storesOf(OATS));
    const user = userEvent.setup();

    // When the food's form opens
    await user.press(await screen.findByRole('button', { name: /^Log Rolled oats/ }));

    // Then today is the day chosen
    expect(await screen.findByRole('radio', { name: 'Today · Tue 24 Nov' })).toBeChecked();
  });

  it('is heard as a choice of two days, with the one chosen', async () => {
    // Given Log open on a food
    await openLog(await storesOf(OATS));
    const user = userEvent.setup();

    // When the food's form opens
    await user.press(await screen.findByRole('button', { name: /^Log Rolled oats/ }));

    // Then a screen reader hears two days to choose from, today chosen and tomorrow not
    expect(await screen.findAllByRole('radio')).toHaveLength(2);
    expect(screen.getByRole('radio', { name: 'Today · Tue 24 Nov' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Tomorrow · Wed 25 Nov' })).not.toBeChecked();
  });

  it('says the entry is for tomorrow once tomorrow is chosen', async () => {
    // Given a food's form open on Tuesday 24 November
    await openLog(await storesOf(OATS));
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: /^Log Rolled oats/ }));

    // When tomorrow is chosen
    await user.press(await screen.findByRole('radio', { name: 'Tomorrow · Wed 25 Nov' }));

    // Then the button says it logs for tomorrow
    expect(await screen.findByRole('button', { name: 'Log for tomorrow' })).toBeOnTheScreen();
  });

  it('logs a food on tomorrow’s date', async () => {
    // Given 80 g typed in a food's form on Tuesday 24 November, and tomorrow chosen
    const stores = await storesOf(OATS);
    await openLog(stores);
    const user = userEvent.setup();
    await weigh(user, /^Log Rolled oats/, '80');
    await user.press(screen.getByRole('radio', { name: 'Tomorrow · Wed 25 Nov' }));

    // When the user logs it
    await user.press(screen.getByRole('button', { name: 'Log for tomorrow' }));

    // Then it is on the 25th, and not on the 24th
    await screen.findByText('80 g, 235 kcal, 10 g protein');
    expect(await stores.entries.listOn('2026-11-25')).toMatchObject([{ grams: 80 }]);
    expect(await stores.entries.listOn('2026-11-24')).toHaveLength(0);
  });

  it('says on Log that it was logged for tomorrow', async () => {
    // Given 80 g typed in a food's form, and tomorrow chosen
    await openLog(await storesOf(OATS));
    const user = userEvent.setup();
    await weigh(user, /^Log Rolled oats/, '80');
    await user.press(screen.getByRole('radio', { name: 'Tomorrow · Wed 25 Nov' }));

    // When the user logs it
    await user.press(screen.getByRole('button', { name: 'Log for tomorrow' }));

    // Then Log says it was logged for tomorrow
    expect(await screen.findByText('Logged for tomorrow: Rolled oats')).toBeOnTheScreen();
  });

  it('is under Tomorrow on Today once it is written, where the user had gone there by then', async () => {
    // Given an entry for tomorrow still being written, with the user gone back and on to Today
    const stores = await storesOf(OATS);
    const written = stores.entries.holdWrites();
    await openLog(stores);
    const user = userEvent.setup();
    await weigh(user, /^Log Rolled oats/, '80');
    await user.press(screen.getByRole('radio', { name: 'Tomorrow · Wed 25 Nov' }));
    await user.press(screen.getByRole('button', { name: 'Log for tomorrow' }));
    await act(() => router.back());
    await act(() => router.navigate('/'));
    expect(await screen.findByText('Nothing logged yet')).toBeOnTheScreen();

    // When it is written
    await act(async () => written());

    // Then Today has it under Tomorrow
    expect(await screen.findByRole('header', { name: 'Tomorrow · Wed 25 Nov' })).toBeOnTheScreen();
    expect(screen.getByText('80 g, 10 g protein')).toBeOnTheScreen();
  });

  it('opens the estimate’s form on today', async () => {
    // Given Log open on Tuesday 24 November
    await openLog(await storesOf());
    const user = userEvent.setup();

    // When the estimate's form opens
    await user.press(await screen.findByRole('button', { name: 'Log an estimate instead' }));

    // Then today is the day chosen
    expect(await screen.findByRole('radio', { name: 'Today · Tue 24 Nov' })).toBeChecked();
  });

  it('says an estimate is for tomorrow once tomorrow is chosen', async () => {
    // Given the estimate's form open on Tuesday 24 November
    await openLog(await storesOf());
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Log an estimate instead' }));

    // When tomorrow is chosen
    await user.press(await screen.findByRole('radio', { name: 'Tomorrow · Wed 25 Nov' }));

    // Then the button says it logs the estimate for tomorrow
    expect(
      await screen.findByRole('button', { name: 'Log estimate for tomorrow' }),
    ).toBeOnTheScreen();
  });

  it('logs an estimate on tomorrow’s date', async () => {
    // Given an estimate filled on Tuesday 24 November, and tomorrow chosen
    const stores = await storesOf();
    await openLog(stores);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Log an estimate instead' }));
    await user.type(await screen.findByLabelText('Label'), 'packed lunch');
    await user.type(screen.getByLabelText('Calories'), '600');
    await user.press(screen.getByRole('radio', { name: 'Tomorrow · Wed 25 Nov' }));

    // When the user logs it
    await user.press(screen.getByRole('button', { name: 'Log estimate for tomorrow' }));

    // Then Log says so, and it is on the 25th, not the 24th
    expect(await screen.findByText('Logged for tomorrow: Packed lunch')).toBeOnTheScreen();
    expect(await stores.entries.listOn('2026-11-25')).toMatchObject([{ label: 'packed lunch' }]);
    expect(await stores.entries.listOn('2026-11-24')).toHaveLength(0);
  });

  it('names the new days once midnight passes with a form open', async () => {
    // Given a food's form open at 23:59:50 on Tuesday 24 November
    const clock = new ScriptedClock();
    clock.advance(Date.UTC(2026, 10, 24, 23, 59, 50));
    await openLog(await storesOf(OATS), clock);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: /^Log Rolled oats/ }));
    await screen.findByRole('radio', { name: 'Tomorrow · Wed 25 Nov' });

    // When midnight passes, and the form looks at the clock again
    await act(async () => clock.advance(20_000));

    // Then today is Wednesday, and tomorrow Thursday
    expect(await screen.findByRole('radio', { name: 'Today · Wed 25 Nov' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Tomorrow · Thu 26 Nov' })).toBeOnTheScreen();
  });

  it('logs for the tomorrow shown at the press, once midnight has passed with the form open', async () => {
    // Given 80 g typed and tomorrow chosen at 23:59:50 on the 24th, and midnight passed since
    const clock = new ScriptedClock();
    clock.advance(Date.UTC(2026, 10, 24, 23, 59, 50));
    const stores = await storesOf(OATS);
    await openLog(stores, clock);
    const user = userEvent.setup();
    await weigh(user, /^Log Rolled oats/, '80');
    await user.press(screen.getByRole('radio', { name: 'Tomorrow · Wed 25 Nov' }));
    await act(async () => clock.advance(20_000));
    await screen.findByRole('radio', { name: 'Tomorrow · Thu 26 Nov' });

    // When the user logs it
    await user.press(screen.getByRole('button', { name: 'Log for tomorrow' }));

    // Then it is on Thursday the 26th, the tomorrow shown
    await screen.findByText('Logged for tomorrow: Rolled oats');
    expect(await stores.entries.listOn('2026-11-26')).toHaveLength(1);
    expect(await stores.entries.listOn('2026-11-25')).toHaveLength(0);
  });
});

describe('Log’s filter', () => {
  it('narrows the list to the foods whose name holds what is typed', async () => {
    // Given Log open on two foods
    await openLog(await storesOf(OATS, COFFEE));
    const user = userEvent.setup();

    // When part of one name is typed in the filter
    await user.type(await screen.findByLabelText('Filter foods'), 'oat');

    // Then that food alone is listed
    expect(await screen.findByRole('button', { name: /^Log Rolled oats/ })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Log Coffee/ })).not.toBeOnTheScreen();
  });

  it('finds a weighed Recipe by its filter, as it finds any Food', async () => {
    // Given Oats, and Chilli of 100 g of it weighed at 250 g cooked
    const foods = new InMemoryFoodStore();
    await foods.add(OATS);
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.weigh(await recipes.keep('Chilli', 1, 100), 250, []);
    const stores = { foods, recipes, entries: new InMemoryEntryStore(await foods.list()) };
    await openLog(stores);
    const user = userEvent.setup();

    // When part of its name is typed in the filter
    await user.type(await screen.findByLabelText('Filter foods'), 'chil');

    // Then it is listed, to be logged in grams
    expect(
      await screen.findByRole('button', { name: /^Log Chilli, 118 calories/ }),
    ).toBeOnTheScreen();
  });

  it('heads a filtered list Matching foods', async () => {
    // Given Log open on two foods
    await openLog(await storesOf(OATS, COFFEE));
    const user = userEvent.setup();

    // When part of a name is typed in the filter
    await user.type(await screen.findByLabelText('Filter foods'), 'oat');

    // Then the list is headed Matching foods, not All foods
    expect(await screen.findByRole('header', { name: 'Matching foods' })).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'All foods' })).not.toBeOnTheScreen();
  });

  it('says no foods match what is typed, when none do', async () => {
    // Given Log open on two foods
    await openLog(await storesOf(OATS, COFFEE));
    const user = userEvent.setup();

    // When a filter no name holds is typed
    await user.type(await screen.findByLabelText('Filter foods'), 'quinoa');

    // Then the list says so, and lists nothing
    expect(await screen.findByText('No foods match “quinoa”.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Log Rolled oats/ })).not.toBeOnTheScreen();
  });

  it('puts the whole list back with one press of Clear filter', async () => {
    // Given Log filtered to one of two foods
    await openLog(await storesOf(OATS, COFFEE));
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Filter foods'), 'oat');

    // When the filter is cleared
    await user.press(await screen.findByRole('button', { name: 'Clear filter' }));

    // Then both foods are listed under All foods, and the field is empty
    expect(await screen.findByRole('button', { name: /^Log Coffee/ })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'All foods' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Filter foods')).toHaveDisplayValue('');
  });

  it('filters nothing for spaces, and offers nothing to clear', async () => {
    // Given Log open on two foods
    await openLog(await storesOf(OATS, COFFEE));
    const user = userEvent.setup();

    // When only spaces are typed in the filter
    await user.type(await screen.findByLabelText('Filter foods'), '   ');

    // Then both foods stay under All foods, with no Clear filter
    expect(screen.getByRole('button', { name: /^Log Coffee/ })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'All foods' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Clear filter' })).not.toBeOnTheScreen();
  });

  it('starts empty each time Log is opened', async () => {
    // Given Log filtered, and closed to Today
    await openLog(await storesOf(OATS, COFFEE));
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Filter foods'), 'oat');
    await user.press(screen.getByRole('button', { name: 'Cancel' }));
    await screen.findByRole('header', { name: 'Today' });

    // When Log is opened again
    await act(() => router.navigate('/log'));

    // Then its filter is empty, and every food is listed
    expect(await screen.findByLabelText('Filter foods')).toHaveDisplayValue('');
    expect(screen.getByRole('button', { name: /^Log Coffee/ })).toBeOnTheScreen();
  });

  it('keeps the filter when a food is logged from the filtered list', async () => {
    // Given Log filtered to one of two foods, and 80 g of it typed
    await openLog(await storesOf(OATS, COFFEE));
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Filter foods'), 'oat');
    await weigh(user, /^Log Rolled oats/, '80');

    // When the user logs it
    await user.press(screen.getByRole('button', { name: 'Log entry' }));

    // Then Log says so, still filtered
    expect(await screen.findByText('Logged: Rolled oats')).toBeOnTheScreen();
    expect(screen.getByLabelText('Filter foods')).toHaveDisplayValue('oat');
    expect(screen.queryByRole('button', { name: /^Log Coffee/ })).not.toBeOnTheScreen();
  });

  it('offers the filter on an empty catalog, with words that a common food is found by typing', async () => {
    // Given no foods kept
    const stores = await storesOf();

    // When Log opens
    await openLog(stores);

    // Then the filter stands, and the words under it say to type a food's name or add one from
    // Foods, in place of the notice that asked for a first food
    expect(await screen.findByLabelText('Filter foods')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'No foods yet. Type a food’s name to find a common food, or add one from Foods.',
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByText('Build your food catalog')).not.toBeOnTheScreen();
  });

  it('says nothing matched a filter on an empty catalog that the catalog has nothing for', async () => {
    // Given Log open with no foods kept
    await openLog(await storesOf());
    const user = userEvent.setup();

    // When "quinoa", which no Common food is named, is typed in the filter
    await user.type(await screen.findByLabelText('Filter foods'), 'quinoa');

    // Then it says no foods match it, in place of the words that there are no foods yet
    expect(await screen.findByText('No foods match “quinoa”.')).toBeOnTheScreen();
    expect(
      screen.queryByText(
        'No foods yet. Type a food’s name to find a common food, or add one from Foods.',
      ),
    ).not.toBeOnTheScreen();
  });

  it('lists the Common foods a filter finds on an empty catalog in place of the words that there are no foods yet', async () => {
    // Given Log open with no foods kept
    await openLog(await storesOf());
    const user = userEvent.setup();

    // When "carrot" is typed in the filter
    await user.type(await screen.findByLabelText('Filter foods'), 'carrot');

    // Then the catalog's Carrot is offered under Common foods, and the words that there are no foods
    // yet are gone
    expect(await screen.findByRole('button', { name: /^Log Carrot, 35/ })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Common foods' })).toBeOnTheScreen();
    expect(
      screen.queryByText(
        'No foods yet. Type a food’s name to find a common food, or add one from Foods.',
      ),
    ).not.toBeOnTheScreen();
  });

  it('offers no filter over foods that could not be read', async () => {
    // Given foods that cannot be read
    const stores = await storesOf(OATS);
    stores.foods.unreadable = true;

    // When Log opens
    await openLog(stores);

    // Then it says so, with no filter above it
    expect(await screen.findByText('Couldn’t load your foods')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Filter foods')).not.toBeOnTheScreen();
  });

  it('says nothing of Frequent foods over foods that could not be read', async () => {
    // Given foods that cannot be read, and nothing logged
    const stores = await storesOf(OATS);
    stores.foods.unreadable = true;

    // When Log opens
    await openLog(stores);

    // Then it says the foods could not be read, and nothing of a rotation of foods it cannot know
    expect(await screen.findByText('Couldn’t load your foods')).toBeOnTheScreen();
    expect(screen.queryByText(/^Nothing logged in the last 30 days/)).not.toBeOnTheScreen();
  });

  it('says foods that could not be read on coming back with a query typed, with Retry', async () => {
    // Given "rolled oats" typed and Rolled oats pressed
    const stores = await storesOf(OATS);
    await openLog(stores);
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Filter foods'), 'rolled oats');
    await user.press(screen.getByRole('button', { name: /^Log Rolled oats/ }));
    await screen.findByLabelText('Weight (g)');

    // When the foods cannot be read as the user cancels back to Log
    stores.foods.unreadable = true;
    await user.press(screen.getByRole('button', { name: 'Cancel' }));

    // Then Log says so, with Retry, and claims nothing about the query
    expect(await screen.findByText('Couldn’t load your foods')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeOnTheScreen();
    expect(screen.queryByText(/^No foods match/)).not.toBeOnTheScreen();
  });

  it('offers no Common foods over foods that could not be read, with a query typed', async () => {
    // Given "carrot" typed, and the catalog's Carrot pressed
    const stores = await storesOf(OATS);
    await openLog(stores);
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Filter foods'), 'carrot');
    await user.press(screen.getByRole('button', { name: /^Log Carrot, 35/ }));
    await screen.findByLabelText('Weight (g)');

    // When the foods cannot be read as the user cancels back to Log
    stores.foods.unreadable = true;
    await user.press(screen.getByRole('button', { name: 'Cancel' }));

    // Then Log says so, and offers no Common food, which may already be one of the user's Foods
    expect(await screen.findByText('Couldn’t load your foods')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Log Carrot, 35/ })).not.toBeOnTheScreen();
  });

  it('shows no Tags on its rows', async () => {
    // Given Skyr carrying Breakfast
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'skyr', macros: { protein: 11, carbohydrate: 4, fat: 0.2 } }, [
      'Breakfast',
    ]);

    // When Log opens
    await openLog({ foods, entries: new InMemoryEntryStore() });

    // Then Skyr's row stands alone, without its Tags
    await screen.findByRole('button', { name: /^Log Skyr, / });
    expect(screen.queryByLabelText(/^Tags on Skyr/)).not.toBeOnTheScreen();
  });
});

describe('Log’s tag chips', () => {
  it('offers All, chosen, then each Tag a food carries, as a group called Filter by tag', async () => {
    // Given Skyr carrying Breakfast
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'skyr', macros: { protein: 11, carbohydrate: 4, fat: 0.2 } }, [
      'Breakfast',
    ]);

    // When Log opens
    await openLog({ foods, entries: new InMemoryEntryStore() });

    // Then the group holds All, chosen, and Breakfast, not
    const group = within(await screen.findByLabelText('Filter by tag'));
    expect(group.getByRole('radio', { name: 'All' })).toBeChecked();
    expect(group.getByRole('radio', { name: 'Breakfast' })).not.toBeChecked();
  });

  it('narrows the list to the foods of a chosen Tag, under its name', async () => {
    // Given Skyr carrying Breakfast, and oats none
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'skyr', macros: { protein: 11, carbohydrate: 4, fat: 0.2 } }, [
      'Breakfast',
    ]);
    await foods.add({ name: 'oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    await openLog({ foods, entries: new InMemoryEntryStore() });
    const user = userEvent.setup();

    // When Breakfast is chosen
    await user.press(await screen.findByRole('radio', { name: 'Breakfast' }));

    // Then Skyr alone is listed, under Breakfast foods, and Breakfast is the chosen chip
    expect(screen.getByRole('radio', { name: 'Breakfast' })).toBeChecked();
    expect(screen.getByRole('button', { name: /^Log Skyr, / })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Log Oats, / })).not.toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Breakfast foods' })).toBeOnTheScreen();
  });

  it('goes back to All when the chosen chip is pressed again', async () => {
    // Given Breakfast chosen, Skyr carrying it and oats not
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'skyr', macros: { protein: 11, carbohydrate: 4, fat: 0.2 } }, [
      'Breakfast',
    ]);
    await foods.add({ name: 'oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    await openLog({ foods, entries: new InMemoryEntryStore() });
    const user = userEvent.setup();
    await user.press(await screen.findByRole('radio', { name: 'Breakfast' }));

    // When Breakfast is pressed again
    await user.press(screen.getByRole('radio', { name: 'Breakfast' }));

    // Then All is chosen, and the oats are back
    expect(screen.getByRole('radio', { name: 'All' })).toBeChecked();
    expect(screen.getByRole('button', { name: /^Log Oats, / })).toBeOnTheScreen();
  });

  it('hides Frequent foods while a Tag is chosen', async () => {
    // Given Skyr carrying Breakfast and weighed today, a tile on Log
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'skyr', macros: { protein: 11, carbohydrate: 4, fat: 0.2 } }, [
      'Breakfast',
    ]);
    const [skyr] = await foods.list();
    const entries = new InMemoryEntryStore([skyr!]);
    await entries.add(weighedEntry(skyr!, 150, '2026-11-24'));
    await openLog({ foods, entries });
    const user = userEvent.setup();
    await screen.findByRole('button', { name: 'Log Skyr' });

    // When Breakfast is chosen
    await user.press(screen.getByRole('radio', { name: 'Breakfast' }));

    // Then the tile is gone, and Skyr is in the list
    expect(screen.queryByRole('button', { name: 'Log Skyr' })).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Log Skyr, / })).toBeOnTheScreen();
  });

  it('narrows by a chip and a query together, and says when no food of the Tag matches', async () => {
    // Given Breakfast chosen, Skyr carrying it and oats not
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'skyr', macros: { protein: 11, carbohydrate: 4, fat: 0.2 } }, [
      'Breakfast',
    ]);
    await foods.add({ name: 'oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    await openLog({ foods, entries: new InMemoryEntryStore() });
    const user = userEvent.setup();
    await user.press(await screen.findByRole('radio', { name: 'Breakfast' }));

    // When "oat" is typed, which only the oats hold
    await user.type(screen.getByLabelText('Filter foods'), 'oat');

    // Then no Breakfast food matches, and the list says so
    expect(screen.getByText('No Breakfast foods match “oat”.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Log Oats, / })).not.toBeOnTheScreen();
  });

  it('starts each visit on All, whatever was chosen the last time', async () => {
    // Given Breakfast chosen, and Log closed by its X
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'skyr', macros: { protein: 11, carbohydrate: 4, fat: 0.2 } }, [
      'Breakfast',
    ]);
    await openLog({ foods, entries: new InMemoryEntryStore() });
    const user = userEvent.setup();
    await user.press(await screen.findByRole('radio', { name: 'Breakfast' }));
    await user.press(screen.getByRole('button', { name: 'Cancel' }));
    await screen.findByRole('header', { name: 'Today' });

    // When Log is opened again
    await act(() => router.navigate('/log'));

    // Then All is chosen
    expect(await screen.findByRole('radio', { name: 'All' })).toBeChecked();
  });

  it('goes back to All when All is pressed, All being off while a Tag is chosen', async () => {
    // Given Breakfast chosen, Skyr carrying it and oats not
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'skyr', macros: { protein: 11, carbohydrate: 4, fat: 0.2 } }, [
      'Breakfast',
    ]);
    await foods.add({ name: 'oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    await openLog({ foods, entries: new InMemoryEntryStore() });
    const user = userEvent.setup();
    await user.press(await screen.findByRole('radio', { name: 'Breakfast' }));
    expect(screen.getByRole('radio', { name: 'All' })).not.toBeChecked();

    // When All is pressed
    await user.press(screen.getByRole('radio', { name: 'All' }));

    // Then All is chosen, and the oats are back
    expect(screen.getByRole('radio', { name: 'All' })).toBeChecked();
    expect(screen.getByRole('button', { name: /^Log Oats, / })).toBeOnTheScreen();
  });

  it('offers no chips while no food carries a Tag', async () => {
    // Given Skyr with no Tags
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'skyr', macros: { protein: 11, carbohydrate: 4, fat: 0.2 } });

    // When Log opens
    await openLog({ foods, entries: new InMemoryEntryStore() });

    // Then the list is there, and no chips
    await screen.findByRole('button', { name: /^Log Skyr, / });
    expect(screen.queryByLabelText('Filter by tag')).not.toBeOnTheScreen();
  });
});
