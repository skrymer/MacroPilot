import { act, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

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
});
