import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';

import { useScanner } from '@/components/ScannerContext';

/**
 * Development builds only: `macropilot://scanned?barcode=…` hands the open scan that barcode, as the
 * camera would, for the flows that cannot show the emulator's camera one.
 */
export default function Scanned() {
  const scanner = useScanner();
  const { barcode } = useLocalSearchParams<{ barcode?: string }>();
  useEffect(() => {
    scanner.settle(barcode);
    router.dismissTo('/add-food');
  }, [scanner, barcode]);
  return null;
}
