import type { PressableAndroidRippleConfig } from 'react-native';

import { useTint } from './useTint';

/** Material 3's pressed state layer: the content's colour at 10%, as a hex alpha. */
const PRESSED = '1A';

/** The token a control holds, its label's colour: DESIGN.md (*Controls*) names which control holds which. */
type Holds = 'on-accent' | 'accent-edge' | 'ground' | 'ink';

/**
 * Android's press (DESIGN.md, *Controls*): Material's state layer, in the colour of what the control
 * holds. The system's own is dark over a filled control in light, and shows nothing; at full strength
 * it hides the label. iOS dims instead, by the control's `ios:active:opacity-60`.
 */
export function useRipple(holds: Holds): PressableAndroidRippleConfig {
  const tint = useTint();
  return { color: `${tint[holds]}${PRESSED}`, foreground: true };
}
