import { screen, userEvent } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { TestProviders } from '@/components/TestProviders';
import { InMemoryFoodStore } from '@/storage/InMemoryFoodStore';

import Foods from './(tabs)/(foods)/foods';
import AddFood from './add-food';
import CommonFoods from './common-foods';

/** Opens the app at `initialUrl`, over `foods`. */
const openApp = (initialUrl: string, foods: InMemoryFoodStore) =>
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
        <TestProviders foods={foods}>{children}</TestProviders>
      ),
    },
  );

/** The catalog's Carrot, as the AFCD states it (commonFoods.json). */
const CARROT_KEY = 'F002276';
const CARROT = { name: 'Carrot', macros: { protein: 0.6, carbohydrate: 6.6, fat: 0, fibre: 3.2 } };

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
});
