import type { PressableAndroidRippleConfig } from 'react-native';

import { useTint } from './useTint';

/** Material 3's pressed state layer: the content's colour at 10%, as a hex alpha. */
const PRESSED = '1A';

/** What each kind of control holds, by what it is: filled in `ink` or `accent`, outlined in `accent-edge`, or on the page. */
const HOLDS = {
  ink: 'ground',
  accent: 'on-accent',
  outline: 'accent-edge',
  page: 'ink',
} as const;

/**
 * Android's press (DESIGN.md, *Controls*): Material's state layer, in the colour of what the control
 * holds. The system's own is dark over a filled control in light, and shows nothing; at full strength
 * it hides the label. iOS dims instead, by the control's `ios:active:opacity-60`.
 */
export function useRipple(over: keyof typeof HOLDS): PressableAndroidRippleConfig {
  const tint = useTint();
  return { color: `${tint[HOLDS[over]]}${PRESSED}`, foreground: true };
}
