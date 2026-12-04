import { renderHook } from '@testing-library/react-native';

import { useTagStore } from './TagStoreContext';

describe('useTagStore', () => {
  it('refuses to run without a provider, rather than handing a screen no store', async () => {
    // Given no TagStoreProvider above the caller, and React's error report kept quiet
    jest.spyOn(console, 'error').mockImplementation(() => {});

    // When a component asks for the store
    const rendering = renderHook(() => useTagStore());

    // Then it is refused, naming what is missing
    await expect(rendering).rejects.toThrow('useTagStore needs a TagStoreProvider');
  });
});
