import { createContext, useContext, type ReactNode } from 'react';

import type { Scanner } from './Scanner';

const ScannerContext = createContext<Scanner | null>(null);

/** Hands screens their `Scanner`, so a test can read a barcode for the camera. */
export function ScannerProvider({ scanner, children }: { scanner: Scanner; children: ReactNode }) {
  return <ScannerContext.Provider value={scanner}>{children}</ScannerContext.Provider>;
}

export function useScanner(): Scanner {
  const scanner = useContext(ScannerContext);
  if (scanner === null) throw new Error('useScanner needs a ScannerProvider');
  return scanner;
}
