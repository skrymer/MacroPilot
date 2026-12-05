import { act, fireEvent, screen, userEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';

import { Text } from '@/components/Text';

import FoodsStack from './(tabs)/(foods)/_layout';
import Foods from './(tabs)/(foods)/foods';
import ManageTags from './(tabs)/(foods)/manage-tags';
import ProfileStack from './(tabs)/(profile)/_layout';
import Profile from './(tabs)/(profile)/profile';
import TodayStack from './(tabs)/(today)/_layout';
import Today from './(tabs)/(today)/index';
import TabsLayout from './(tabs)/_layout';
import Developer from './(tabs)/developer';
import NotFound from './+not-found';
import RootLayout from './_layout';
import AddFood from './add-food';
import Design from './design';
import Details from './details';
import Log from './log';
import LogFood from './log-food';
import LogWeight from './log-weight';
import RenameTag from './rename-tag';
import Scanned from './scanned';
import Seed from './seed';

// NativeWind compiles the stylesheet in Metro; Jest has no CSS loader, and the classes reach the
// rendered elements as `className` without it.
jest.mock('../global.css', () => ({}));

// The storage boundary (ADR 0001). expo-sqlite is native, and only an adapter's own test touches SQL
// (ADR 0008), so the fake of the port stands where the layout makes the real one.
jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: () => {
    throw new Error('The app opened its database before anything was read from it');
  },
}));
jest.mock('@/storage/SqliteEntryStore', () => ({
  SqliteEntryStore: class
    extends jest.requireActual('@/storage/InMemoryEntryStore').InMemoryEntryStore
  {
    constructor() {
      // The layout's stores outlive a test, so whichever id the food was given is this one.
      super([1, 2, 3].map((id) => ({ id, name: 'muesli' })));
    }
  },
}));
jest.mock('@/storage/SqliteFoodStore', () => ({
  SqliteFoodStore: class
    extends jest.requireActual('@/storage/InMemoryFoodStore').InMemoryFoodStore
  {
    static last: unknown;
    constructor() {
      super();
      jest.requireMock('@/storage/SqliteFoodStore').SqliteFoodStore.last = this;
    }
  },
}));
// The Tags are a table of the foods' database on the phone, so here they are the food store's.
jest.mock('@/storage/SqliteTagStore', () => ({
  SqliteTagStore: class extends jest.requireActual('@/storage/InMemoryTagStore').InMemoryTagStore {
    constructor() {
      super(jest.requireMock('@/storage/SqliteFoodStore').SqliteFoodStore.last);
    }
  },
}));
/** The in-memory store a mocked module's class made last: the one the layout made. */
const lastMade = (store: string) => {
  const Made = class extends jest.requireActual(`@/storage/InMemory${store}`)[`InMemory${store}`] {
    static last: unknown;
    constructor() {
      super();
      Made.last = this;
    }
  };
  return Made;
};
jest.mock('@/storage/SqliteGoalStore', () => ({ SqliteGoalStore: lastMade('GoalStore') }));
jest.mock('@/storage/SqliteReviewStore', () => ({ SqliteReviewStore: lastMade('ReviewStore') }));
jest.mock('@/storage/SqliteWeighInStore', () => ({ SqliteWeighInStore: lastMade('WeighInStore') }));
jest.mock('@/storage/SqliteProfileStore', () => ({ SqliteProfileStore: lastMade('ProfileStore') }));
// The saves that write a review with them are tables of the same database on the phone, so here
// they write to the stores the layout made just before.
jest.mock('@/storage/SqliteReviewingStore', () => ({
  SqliteReviewingStore: class
    extends jest.requireActual('@/storage/InMemoryReviewingStore').InMemoryReviewingStore
  {
    constructor() {
      const made = (module: string) =>
        jest.requireMock(`@/storage/Sqlite${module}`)[`Sqlite${module}`].last;
      super({
        profile: made('ProfileStore'),
        weighIns: made('WeighInStore'),
        reviews: made('ReviewStore'),
        goals: made('GoalStore'),
      });
    }
  },
}));

/** React Native's development flag, which a test sets to stand for a release build. */
const build = globalThis as unknown as { __DEV__: boolean };

const openAt = (initialUrl: string) =>
  renderRouter(
    {
      _layout: RootLayout,
      '(tabs)/_layout': TabsLayout,
      '(tabs)/(today)/_layout': TodayStack,
      '(tabs)/(today)/index': Today,
      log: Log,
      '(tabs)/(foods)/_layout': FoodsStack,
      '(tabs)/(foods)/foods': Foods,
      '(tabs)/(foods)/manage-tags': ManageTags,
      'rename-tag': RenameTag,
      '(tabs)/(profile)/_layout': ProfileStack,
      '(tabs)/(profile)/profile': Profile,
      details: Details,
      'log-weight': LogWeight,
      'log-food': LogFood,
      '(tabs)/developer': Developer,
      'add-food': AddFood,
      design: Design,
      seed: Seed,
      scanned: Scanned,
      '+not-found': NotFound,
      // A prototype, as the prototype skill puts one under app/prototype/: none is kept in the app.
      'prototype/x': () => <Text accessibilityRole="header">Prototype</Text>,
    },
    { initialUrl },
  );

describe('RootLayout', () => {
  afterEach(() => {
    build.__DEV__ = true;
  });

  it('opens on the Today tab with everything it needs provided', async () => {
    // Given the app's real root layout over the real tab group

    // When the app starts
    await openAt('/');

    // Then Today is showing, rather than a missing provider having crashed it
    expect(await screen.findByRole('header', { name: 'Today' })).toBeOnTheScreen();
  });

  it('gives Foods the phone’s own store', async () => {
    // Given a phone with nothing stored on it

    // When the app opens on Foods
    await openAt('/foods');

    // Then Foods has read it, rather than a missing provider having crashed it
    expect(await screen.findByText('Build your food catalog')).toBeOnTheScreen();
  });

  it('gives Manage tags the phone’s own store of Tags', async () => {
    // Given a phone with nothing stored on it

    // When the app opens on Manage tags
    await openAt('/manage-tags');

    // Then it has read it, rather than a missing provider having crashed it
    expect(await screen.findByText('No tags yet.')).toBeOnTheScreen();
  });

  it('keeps a food added on Add food where Foods reads it', async () => {
    // Given Add food filled, over the store the root layout makes
    await openAt('/foods');
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Add your first food' }));
    await user.type(await screen.findByLabelText('Name'), 'rolled oats');
    await user.type(screen.getByLabelText('Protein per 100 g'), '13');
    await user.type(screen.getByLabelText('Carbohydrate per 100 g'), '56');
    await user.type(screen.getByLabelText('Fat per 100 g'), '0');

    // When it is saved
    await user.press(screen.getByRole('button', { name: 'Save food' }));

    // Then Foods shows it
    expect(await screen.findByText('Rolled oats')).toBeOnTheScreen();
    expect(screen.getByText('276 kcal')).toBeOnTheScreen();
  });

  it('keeps details saved on the details form where Profile reads them', async () => {
    // Given Profile's way in to the details form, over the store the root layout makes
    await openAt('/profile');
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Add your details' }));
    await user.press(await screen.findByRole('radio', { name: 'Male' }));
    await user.press(screen.getByRole('button', { name: /^Birth date, / }));
    // The system's wheels, turned as a finger would (ADR 0001).
    fireEvent(screen.getByLabelText('Birth date'), 'change', {
      nativeEvent: { timestamp: Date.UTC(1984, 2, 14) },
    });
    await user.type(screen.getByLabelText('Height (cm)'), '181');

    // When they are saved
    await user.press(screen.getByRole('button', { name: 'Save profile' }));

    // Then Profile shows them
    expect(await screen.findByLabelText('Sex, Male')).toBeOnTheScreen();
  });

  it('keeps a weight logged on the weight form where Today reads it', async () => {
    // Given Today's way in to the weight form, over the store the root layout makes
    await openAt('/');
    const user = userEvent.setup();
    // The setup line offers it too where an earlier test left a profile: the layout's stores outlive one.
    const [logWeight] = await screen.findAllByRole('button', { name: 'Log weight' });
    await user.press(logWeight as NonNullable<typeof logWeight>);
    await user.type(await screen.findByLabelText('Weight (kg)'), '82');

    // When it is saved
    await user.press(screen.getByRole('button', { name: 'Save weight' }));

    // Then Today shows it
    expect(await screen.findByLabelText('Weight today, 82.0 kilograms')).toBeOnTheScreen();
  });

  it('keeps an entry logged on Log where Today reads it', async () => {
    // Given a food kept, and 100 g of it typed on Log
    await openAt('/add-food');
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Name'), 'muesli');
    await user.type(screen.getByLabelText('Protein per 100 g'), '13');
    await user.type(screen.getByLabelText('Carbohydrate per 100 g'), '56');
    await user.type(screen.getByLabelText('Fat per 100 g'), '0');
    await user.press(screen.getByRole('button', { name: 'Save food' }));
    await act(() => router.navigate('/log'));
    await user.press(await screen.findByRole('button', { name: /^Log Muesli/ }));
    await user.type(await screen.findByLabelText('Weight (g)'), '100');
    await user.press(screen.getByRole('button', { name: 'Log entry' }));
    await screen.findByText('Logged: Muesli');

    // When the user goes to Today
    await act(() => router.navigate('/'));

    // Then it is there
    expect(await screen.findByLabelText(/^Muesli, 100 grams, 276 calories/)).toBeOnTheScreen();
  });

  it('opens the design reference in a development build', async () => {
    // Given a development build, as Jest's is

    // When the app opens on the design reference, as a deep link would
    await openAt('/design');

    // Then it is showing
    expect(await screen.findByRole('header', { name: 'Trim' })).toBeOnTheScreen();
  });

  it('sends a release build that opens the design reference to Today', async () => {
    // Given a release build
    build.__DEV__ = false;

    // When the app opens on the design reference, as a deep link would
    await openAt('/design');

    // Then Today is showing, and the design reference is not
    expect(await screen.findByRole('header', { name: 'Today' })).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'Trim' })).not.toBeOnTheScreen();
  });

  it('opens a prototype in a development build', async () => {
    // Given a development build, as Jest's is

    // When the app opens on a prototype, as a deep link would
    await openAt('/prototype/x');

    // Then it is showing
    expect(await screen.findByRole('header', { name: 'Prototype' })).toBeOnTheScreen();
  });

  it('sends a release build that opens a prototype to Today', async () => {
    // Given a release build
    build.__DEV__ = false;

    // When the app opens on a prototype, as a deep link would
    await openAt('/prototype/x');

    // Then Today is showing, and the prototype is not
    expect(await screen.findByRole('header', { name: 'Today' })).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'Prototype' })).not.toBeOnTheScreen();
  });

  it('sends a release build that opens the seed link to Today, keeping no sample food', async () => {
    // Given a release build
    build.__DEV__ = false;

    // When the app opens on the seed link, as a flow would
    await openAt('/seed?foods=3');

    // Then Today is showing, and Foods has no sample food
    expect(await screen.findByRole('header', { name: 'Today' })).toBeOnTheScreen();
    await act(() => router.navigate('/foods'));
    expect(await screen.findByRole('header', { name: 'Foods' })).toBeOnTheScreen();
    expect(screen.queryByText('Sample 01')).not.toBeOnTheScreen();
  });

  it('sends a release build that opens the scanned link to Today', async () => {
    // Given a release build
    build.__DEV__ = false;

    // When the app opens on the scanned link, as a flow would
    await openAt('/scanned?barcode=5711953068881');

    // Then Today is showing
    expect(await screen.findByRole('header', { name: 'Today' })).toBeOnTheScreen();
  });

  it('shows the router’s own page for a link to no page in a development build', async () => {
    // Given a development build, as Jest's is

    // When the app opens on a link that matches no page
    await openAt('/no-such-page');

    // Then the router says so
    expect(await screen.findByText('Unmatched Route')).toBeOnTheScreen();
  });

  it('sends a release build that opens a link to no page to Today', async () => {
    // Given a release build
    build.__DEV__ = false;

    // When the app opens on a link that matches no page
    await openAt('/no-such-page');

    // Then Today is showing, and not the router's own page for an unmatched route
    expect(await screen.findByRole('header', { name: 'Today' })).toBeOnTheScreen();
    expect(screen.queryByText('Unmatched Route')).not.toBeOnTheScreen();
  });

  it('leaves no second Today to go back to when a release build already open is sent away', async () => {
    // Given a release build open on Today
    build.__DEV__ = false;
    await openAt('/');

    // When a link opens the design reference
    await act(() => router.push('/design'));

    // Then Today is showing, and going back leaves the app
    expect(await screen.findByRole('header', { name: 'Today' })).toBeOnTheScreen();
    expect(router.canGoBack()).toBe(false);
  });

  // Last, since the Tag it adds stays in the layout's stores.
  it('presents Rename tag as a form, under its title, with Cancel', async () => {
    // Given a food carrying Breakfast
    const foods = jest.requireMock('@/storage/SqliteFoodStore').SqliteFoodStore.last;
    await foods.add({ name: 'skyr', macros: { protein: 11, carbohydrate: 4, fat: 0 } }, [
      'Breakfast',
    ]);

    // When Rename tag opens on it
    await openAt(`/rename-tag?id=${foods.tagNamed('Breakfast').id}`);

    // Then the form's bar names it and offers Cancel
    expect(await screen.findByRole('header', { name: 'Rename tag' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeOnTheScreen();
  });

  it('leaves Rename tag by Cancel when its Tags could not be read', async () => {
    // Given Manage tags open on a Tag, and then the database unreadable
    const foods = jest.requireMock('@/storage/SqliteFoodStore').SqliteFoodStore.last;
    await openAt('/manage-tags');
    const user = userEvent.setup();
    const id = foods.tagNamed('Breakfast').id;
    foods.unreadable = true;
    await act(() => router.push(`/rename-tag?id=${id}`));
    expect(await screen.findByText('Couldn’t load your tags')).toBeOnTheScreen();

    // When Cancel is pressed
    await user.press(screen.getByRole('button', { name: 'Cancel' }));

    // Then Rename tag is gone
    foods.unreadable = false;
    expect(screen.queryByRole('header', { name: 'Rename tag' })).not.toBeOnTheScreen();
  });
});
