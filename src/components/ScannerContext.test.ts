import { renderHook } from '@testing-library/react-native';

import { useScanner } from './ScannerContext';

describe('useScanner', () => {
  it('refuses to run without a provider, rather than scanning with nothing', async () => {
    // Given no ScannerProvider above the caller, and React's error report kept quiet
    jest.spyOn(console, 'error').mockImplementation(() => {});

    // When a component asks for the scanner
    const rendering = renderHook(() => useScanner());

    // Then it is refused, naming what is missing
    await expect(rendering).rejects.toThrow('useScanner needs a ScannerProvider');
  });
});
