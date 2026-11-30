import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';

import { useFoodStore } from '@/storage/FoodStoreContext';

/**
 * Test data for a flow or a walk-through, by a link in a development build:
 * `macropilot://seed?foods=12` keeps that many sample foods through the app's own store, named in
 * order (*Sample 01*, *Sample 02*, …), then shows Today. A release build sends the link to Today
 * (the root layout), so nothing here ships.
 */
export default function Seed() {
  const router = useRouter();
  const store = useFoodStore();
  const { foods } = useLocalSearchParams<{ foods?: string }>();
  useEffect(() => {
    void (async () => {
      for (let n = 1; n <= Number(foods); n++) {
        await store.add({
          name: `Sample ${String(n).padStart(2, '0')}`,
          macros: { protein: 10, carbohydrate: 20, fat: 5 },
        });
      }
      router.dismissTo('/');
    })();
  }, [store, foods, router]);
  return null;
}
