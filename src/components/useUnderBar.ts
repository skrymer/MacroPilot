import { useHeaderHeight } from 'expo-router/react-navigation';
import { Platform } from 'react-native';

/**
 * How far the system's bar lies over the page: on iOS the glass bar stands over what is under it, so
 * its height; Android's bar is above the page, so none.
 */
export function useUnderBar() {
  const header = useHeaderHeight();
  return Platform.OS === 'ios' ? header : 0;
}
