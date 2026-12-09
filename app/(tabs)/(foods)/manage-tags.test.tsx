import { act, fireEvent, screen, userEvent } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { ScriptedAsk } from '@/components/ScriptedAsk';
import { TestProviders } from '@/components/TestProviders';
import { InMemoryFoodStore } from '@/storage/InMemoryFoodStore';

import { startSwipe } from '../../../tests/swipe';

import FoodsStack from './_layout';
import RenameTag from '../../rename-tag';
import Foods from './foods';
import ManageTags from './manage-tags';

const MACROS = { protein: 11, carbohydrate: 4, fat: 0.2 };

/** Opens Manage tags in Foods' stack, over `foods`. */
const openManageTags = (foods: InMemoryFoodStore, ask?: ScriptedAsk) =>
  renderRouter(
    { '(tabs)/(foods)/_layout': FoodsStack, '(tabs)/(foods)/manage-tags': ManageTags },
    {
      initialUrl: '/manage-tags',
      wrapper: ({ children }: { children: ReactNode }) => (
        <TestProviders foods={foods} ask={ask}>
          {children}
        </TestProviders>
      ),
    },
  );

/** Deletes a Tag the way a screen reader does, in place of the swipe: the row's Delete action. */
const deleteFrom = async (name: string) => {
  const row = await screen.findByLabelText(new RegExp(`^${name}, `));
  await act(async () => {
    fireEvent(row, 'accessibilityAction', { nativeEvent: { actionName: 'delete' } });
  });
};

describe('Manage tags', () => {
  it('opens from Foods’ bar, under its own title', async () => {
    // Given Foods open, with a food carrying Breakfast
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'skyr', macros: MACROS }, ['Breakfast']);
    const user = userEvent.setup();
    await renderRouter(
      {
        '(tabs)/(foods)/_layout': FoodsStack,
        '(tabs)/(foods)/foods': Foods,
        '(tabs)/(foods)/manage-tags': ManageTags,
      },
      {
        initialUrl: '/foods',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods}>{children}</TestProviders>
        ),
      },
    );

    // When Manage tags is pressed in the bar
    await user.press(await screen.findByRole('button', { name: 'Manage tags' }));

    // Then the page is Manage tags, listing Breakfast
    expect(await screen.findByRole('header', { name: 'Manage tags' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Breakfast, 1 food' })).toBeOnTheScreen();
  });

  it('lists each Tag with how many foods carry it, alphabetically', async () => {
    // Given Breakfast on Skyr and oats, and Snack on oats
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'skyr', macros: MACROS }, ['Breakfast']);
    await foods.add({ name: 'oats', macros: MACROS }, ['Snack', 'Breakfast']);

    // When Manage tags opens
    await openManageTags(foods);

    // Then Breakfast on 2 foods, then Snack on 1
    const rows = await screen.findAllByRole('button', { name: /^(Breakfast|Snack), / });
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveAccessibleName('Breakfast, 2 foods');
    expect(rows[1]).toHaveAccessibleName('Snack, 1 food');
  });

  it('adds a new Tag in its place, and a name a Tag holds in any case as none', async () => {
    // Given Breakfast and Snack on foods, on Manage tags
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'oats', macros: MACROS }, ['Breakfast', 'Snack']);
    const user = userEvent.setup();
    await openManageTags(foods);
    await screen.findByRole('button', { name: 'Breakfast, 1 food' });

    // When Lunch is added, then " SNACK "
    await user.type(screen.getByLabelText('New tag'), 'Lunch');
    await user.press(screen.getByRole('button', { name: 'Add' }));
    await screen.findByRole('button', { name: 'Lunch, 0 foods' });
    await user.type(screen.getByLabelText('New tag'), ' SNACK ');
    await user.press(screen.getByRole('button', { name: 'Add' }));

    // Then Lunch stands between Breakfast and Snack, the field is cleared, and there is one Snack
    const rows = screen.getAllByRole('button', { name: /, \d+ foods?$/ });
    expect(rows).toHaveLength(3);
    expect(rows[1]).toHaveAccessibleName('Lunch, 0 foods');
    expect(screen.getByLabelText('New tag')).toHaveDisplayValue('');
  });

  it('says No tags yet. with none, and lists none', async () => {
    // Given a food with no Tags
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'oats', macros: MACROS });

    // When Manage tags opens
    await openManageTags(foods);

    // Then the card says so, with no row
    expect(await screen.findByText('No tags yet.')).toBeOnTheScreen();
    expect(screen.queryAllByRole('button', { name: /, \d+ foods?$/ })).toHaveLength(0);
  });

  it('says it could not load the Tags, claiming none, and lists them on Retry', async () => {
    // Given Breakfast on a food, in a database that cannot be read, on Manage tags
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'oats', macros: MACROS }, ['Breakfast']);
    foods.unreadable = true;
    const user = userEvent.setup();
    await openManageTags(foods);
    expect(await screen.findByText('Couldn’t load your tags')).toBeOnTheScreen();
    expect(screen.queryByText('No tags yet.')).not.toBeOnTheScreen();

    // When Retry is pressed once it can be read
    foods.unreadable = false;
    await user.press(screen.getByRole('button', { name: 'Retry' }));

    // Then Breakfast is listed
    expect(await screen.findByRole('button', { name: 'Breakfast, 1 food' })).toBeOnTheScreen();
  });

  it('deletes the Tag it asked about off its foods, once told to, and keeps the foods', async () => {
    // Given Breakfast on Skyr and oats, Snack on oats, and Breakfast asked to be deleted
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'skyr', macros: MACROS }, ['Breakfast']);
    await foods.add({ name: 'oats', macros: MACROS }, ['Breakfast', 'Snack']);
    const ask = new ScriptedAsk();
    await openManageTags(foods, ask);
    await deleteFrom('Breakfast');
    expect(ask.question).toEqual({
      title: 'Delete “Breakfast”?',
      message: 'It comes off 2 foods. The foods stay in your catalog.',
      loses: 'Delete',
    });

    // When the user says to
    await act(async () => ask.answer(true));

    // Then Snack alone is listed, and both foods stay, oats still carrying Snack
    expect(await screen.findByRole('button', { name: 'Snack, 1 food' })).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Breakfast, /)).not.toBeOnTheScreen();
    expect((await foods.list()).map(({ name, tags }) => [name, tags?.map((t) => t.name)])).toEqual([
      ['oats', ['Snack']],
      ['skyr', []],
    ]);
  });

  it('asks about a Tag no food carries in its own words, and keeps it on Cancel', async () => {
    // Given Lunch, carried by no food, asked to be deleted
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'cake', macros: MACROS }, ['Lunch']);
    await foods.delete((await foods.list())[0]!.id);
    const ask = new ScriptedAsk();
    await openManageTags(foods, ask);
    await deleteFrom('Lunch');
    expect(ask.question?.message).toBe('No foods carry it.');

    // When the user cancels
    await act(async () => ask.answer(false));

    // Then Lunch is still listed
    expect(screen.getByRole('button', { name: 'Lunch, 0 foods' })).toBeOnTheScreen();
  });

  it('says a delete that failed above the row, and keeps the Tag', async () => {
    // Given Breakfast on a food, in a database that cannot be written, asked to be deleted
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'oats', macros: MACROS }, ['Breakfast']);
    foods.unwritable = true;
    const ask = new ScriptedAsk();
    await openManageTags(foods, ask);
    await deleteFrom('Breakfast');

    // When the user says to
    await act(async () => ask.answer(true));

    // Then it says so, and Breakfast is still listed and still on oats
    expect(await screen.findByText('Could not delete tag')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Breakfast, 1 food' })).toBeOnTheScreen();
    foods.unwritable = false;
    expect((await foods.list())[0]!.tags).toEqual([{ id: 1, name: 'Breakfast' }]);
  });

  it('opens a Tag in Rename tag, and lists it renamed once saved', async () => {
    // Given Breakfast on a food, on Manage tags
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'oats', macros: MACROS }, ['Breakfast']);
    const user = userEvent.setup();
    await renderRouter(
      {
        _layout: () => <Stack />,
        '(tabs)/(foods)/_layout': FoodsStack,
        '(tabs)/(foods)/manage-tags': ManageTags,
        'rename-tag': RenameTag,
      },
      {
        initialUrl: '/manage-tags',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods}>{children}</TestProviders>
        ),
      },
    );

    // When Breakfast is pressed, and saved as Brunch
    await user.press(await screen.findByRole('button', { name: 'Breakfast, 1 food' }));
    const name = await screen.findByLabelText('Name');
    expect(name).toHaveDisplayValue('Breakfast');
    await user.clear(name);
    await user.type(name, 'Brunch');
    await user.press(screen.getByRole('button', { name: 'Save' }));

    // Then Manage tags lists Brunch in its place
    expect(await screen.findByRole('button', { name: 'Brunch, 1 food' })).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Breakfast, /)).not.toBeOnTheScreen();
  });

  it('opens no Rename tag when the touch that pressed a Tag swiped it', async () => {
    // Given Breakfast on a food, on Manage tags, and a touch on its row that has begun to swipe it
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'oats', macros: MACROS }, ['Breakfast']);
    const user = userEvent.setup();
    await renderRouter(
      {
        '(tabs)/(foods)/_layout': FoodsStack,
        '(tabs)/(foods)/manage-tags': ManageTags,
        'rename-tag': RenameTag,
      },
      {
        initialUrl: '/manage-tags',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods}>{children}</TestProviders>
        ),
      },
    );
    const breakfast = await screen.findByRole('button', { name: 'Breakfast, 1 food' });
    await startSwipe(breakfast);

    // When the row is pressed as the touch lifts
    await user.press(breakfast);

    // Then Manage tags stays open
    expect(screen).toHavePathname('/manage-tags');
  });

  it('shows Foods a Tag deleted on Manage tags, once back', async () => {
    // Given Skyr carrying Breakfast and Snack, Foods open, and Manage tags pressed
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'skyr', macros: MACROS }, ['Breakfast', 'Snack']);
    const ask = new ScriptedAsk();
    const user = userEvent.setup();
    await renderRouter(
      {
        '(tabs)/(foods)/_layout': FoodsStack,
        '(tabs)/(foods)/foods': Foods,
        '(tabs)/(foods)/manage-tags': ManageTags,
      },
      {
        initialUrl: '/foods',
        wrapper: ({ children }: { children: ReactNode }) => (
          <TestProviders foods={foods} ask={ask}>
            {children}
          </TestProviders>
        ),
      },
    );
    expect(await screen.findByLabelText('Tags on Skyr: Breakfast, Snack')).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: 'Manage tags' }));

    // When Breakfast is deleted, and Foods is gone back to
    await deleteFrom('Breakfast');
    await act(async () => ask.answer(true));
    await screen.findByRole('button', { name: 'Snack, 1 food' });
    await act(async () => router.back());

    // Then Skyr's pills say Snack alone
    expect(await screen.findByLabelText('Tags on Skyr: Snack')).toBeOnTheScreen();
  });

  it('says nothing of no tags while there are some', async () => {
    // Given Breakfast on a food
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'oats', macros: MACROS }, ['Breakfast']);

    // When Manage tags opens and lists it
    await openManageTags(foods);
    await screen.findByRole('button', { name: 'Breakfast, 1 food' });

    // Then No tags yet. is not said beside it
    expect(screen.queryByText('No tags yet.')).not.toBeOnTheScreen();
  });

  it('claims no tags while they are still being read', async () => {
    // Given a food with no Tags, whose read waits
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'oats', macros: MACROS });
    const release = foods.holdNextRead();

    // When Manage tags opens, before the read comes in
    await openManageTags(foods);

    // Then No tags yet. is not said, until it has been read
    expect(screen.queryByText('No tags yet.')).not.toBeOnTheScreen();
    await act(async () => release());
    expect(await screen.findByText('No tags yet.')).toBeOnTheScreen();
  });

  it('offers a screen reader Delete among a row’s actions, and asks only for that one', async () => {
    // Given Breakfast on a food, on Manage tags
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'oats', macros: MACROS }, ['Breakfast']);
    const ask = new ScriptedAsk();
    await openManageTags(foods, ask);
    const row = await screen.findByRole('button', { name: 'Breakfast, 1 food' });

    // When a screen reader performs another action on the row
    await act(async () => {
      fireEvent(row, 'accessibilityAction', { nativeEvent: { actionName: 'magicTap' } });
    });

    // Then nothing is asked, and Delete is the action it offers
    expect(ask.question).toBeUndefined();
    expect(row).toHaveProp('accessibilityActions', [{ name: 'delete', label: 'Delete' }]);
  });

  it('says an add that failed under its field, keeping the name typed', async () => {
    // Given Manage tags open over a database that cannot be written
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'oats', macros: MACROS }, ['Breakfast']);
    const user = userEvent.setup();
    await openManageTags(foods);
    await screen.findByRole('button', { name: 'Breakfast, 1 food' });
    foods.unwritable = true;

    // When Lunch is added
    await user.type(screen.getByLabelText('New tag'), 'Lunch');
    await user.press(screen.getByRole('button', { name: 'Add' }));

    // Then it says so, Lunch is still typed, and no Lunch row stands
    expect(await screen.findByText('Could not add tag')).toBeOnTheScreen();
    expect(screen.getByLabelText('New tag')).toHaveDisplayValue('Lunch');
    expect(screen.queryByLabelText(/^Lunch, /)).not.toBeOnTheScreen();
  });

  it('refuses a blank name with what is wrong, and adds no Tag', async () => {
    // Given Breakfast on a food, on Manage tags
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'oats', macros: MACROS }, ['Breakfast']);
    const user = userEvent.setup();
    await openManageTags(foods);
    await screen.findByRole('button', { name: 'Breakfast, 1 food' });

    // When Add is pressed with only spaces typed
    await user.type(screen.getByLabelText('New tag'), '   ');
    await user.press(screen.getByRole('button', { name: 'Add' }));

    // Then it says so, and Breakfast is still the only Tag
    expect(await screen.findByText('Enter a name for this tag')).toBeOnTheScreen();
    expect(screen.getAllByRole('button', { name: /, \d+ foods?$/ })).toHaveLength(1);
  });
});
