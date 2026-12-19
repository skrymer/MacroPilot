import { act, screen, userEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';
import { Linking } from 'react-native';

import { TestProviders } from '@/components/TestProviders';

// The layout's module whole, so the router reads its unstable_settings as the app's does.
import * as profileLayout from './_layout';
import About from './about';

/** Opens the app on the About page. */
const openAbout = () =>
  renderRouter(
    {
      '(profile)/_layout': profileLayout,
      '(profile)/profile': () => null,
      '(profile)/about': About,
    },
    {
      initialUrl: '/about',
      wrapper: ({ children }: { children: ReactNode }) => <TestProviders>{children}</TestProviders>,
    },
  );

// Each test's spy on the browser starts with no calls of an earlier test's.
afterEach(() => jest.restoreAllMocks());

describe('About', () => {
  it('is titled About', async () => {
    // Given the app

    // When the user opens About
    await openAbout();

    // Then its bar says About
    expect(await screen.findByRole('header', { name: 'About' })).toBeOnTheScreen();
  });

  it('goes back to Profile, which stands under it', async () => {
    // Given About open
    await openAbout();
    await screen.findByRole('header', { name: 'About' });

    // When the user goes back
    await act(() => router.back());

    // Then Profile is shown
    expect(screen).toHavePathname('/profile');
  });

  it('credits the Australian Food Composition Database for the Common foods', async () => {
    // Given the app

    // When the user opens About
    await openAbout();

    // Then a card headed Common foods gives the AFCD's credit, word for word
    expect(await screen.findByRole('header', { name: 'Common foods' })).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Australian Food Composition Database, Release 3. © Food Standards Australia New Zealand. Licensed under CC BY-SA 3.0 AU.',
      ),
    ).toBeOnTheScreen();
  });

  it('opens the AFCD’s licence in the browser from The licence', async () => {
    // Given About open, the system's browser standing by
    const browser = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await openAbout();

    // When the user presses The licence
    await userEvent.press(await screen.findByRole('link', { name: 'The licence' }));

    // Then the browser is given Creative Commons' page for CC BY-SA 3.0 AU (ADR 0019)
    expect(browser).toHaveBeenCalledWith('https://creativecommons.org/licenses/by-sa/3.0/au/');
  });

  it('credits Open Food Facts for the product lookups', async () => {
    // Given the app

    // When the user opens About
    await openAbout();

    // Then a card headed Product lookups gives Open Food Facts' credit, word for word
    expect(await screen.findByRole('header', { name: 'Product lookups' })).toBeOnTheScreen();
    expect(
      screen.getByText('Open Food Facts, available under the Open Database License.'),
    ).toBeOnTheScreen();
  });

  it('opens Open Food Facts in the browser from its link', async () => {
    // Given About open, the system's browser standing by
    const browser = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await openAbout();

    // When the user presses Open Food Facts
    await userEvent.press(await screen.findByRole('link', { name: 'Open Food Facts' }));

    // Then the browser is given Open Food Facts' own site
    expect(browser).toHaveBeenCalledWith('https://world.openfoodfacts.org');
  });
});
