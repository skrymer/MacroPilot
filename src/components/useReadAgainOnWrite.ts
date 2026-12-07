import { useNavigation } from 'expo-router';
import { useEffect, useEffectEvent } from 'react';

import { useCorrected, useLogged } from './LoggedContext';

/**
 * Reads a list again when an entry was written after the user came here from its form, as Today
 * does: an entry logged or corrected on a page over it, once this page is the one in front.
 */
export function useReadAgainOnWrite(readAgain: () => Promise<unknown>) {
  const [logged] = useLogged();
  const [corrections] = useCorrected();
  const navigation = useNavigation();
  const readIt = useEffectEvent(() => {
    if (navigation.isFocused()) void readAgain();
  });
  useEffect(() => {
    if (logged || corrections > 0) readIt();
  }, [logged, corrections]);
}
