import { useColorScheme } from 'react-native';

import TOKENS from '../../design-tokens';

/**
 * The palette in force, as values: for what takes a colour and not a class, such as a symbol's tint
 * or Android's ripple.
 */
export const useTint = () => TOKENS[useColorScheme() === 'dark' ? 'dark' : 'light'];
