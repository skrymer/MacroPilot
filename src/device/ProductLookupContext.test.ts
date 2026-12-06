import { renderHook } from '@testing-library/react-native';

import { useProductLookup } from './ProductLookupContext';

describe('useProductLookup', () => {
  it('refuses to run without a provider, rather than looking up with nothing', async () => {
    // Given no ProductLookupProvider above the caller, and React's error report kept quiet
    jest.spyOn(console, 'error').mockImplementation(() => {});

    // When a component asks for the product lookup
    const rendering = renderHook(() => useProductLookup());

    // Then it is refused, naming what is missing
    await expect(rendering).rejects.toThrow('useProductLookup needs a ProductLookupProvider');
  });
});
