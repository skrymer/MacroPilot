import { InMemoryFoodStore } from '@/storage/InMemoryFoodStore';

import { lookUp } from './lookUp';
import { ScriptedProductLookup } from './ScriptedProductLookup';

const MACROS = { protein: 11, carbohydrate: 4, fat: 0.2 };

describe('lookUp', () => {
  it('gives the Food that carries the barcode, before Open Food Facts is asked', async () => {
    // Given Skyr kept with its barcode, and Open Food Facts that would know it otherwise
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Skyr', macros: MACROS, barcode: '5711953068881' });
    const products = new ScriptedProductLookup();

    // When Skyr's barcode is looked up
    const outcome = await lookUp('5711953068881', {
      foods,
      products,
      signal: new AbortController().signal,
    });

    // Then it is already a Food: Skyr
    expect(outcome).toEqual({
      kind: 'already',
      food: { id: 1, name: 'Skyr', macros: MACROS, barcode: '5711953068881', tags: [] },
    });
  });

  it('gives what Open Food Facts says of a barcode no Food carries', async () => {
    // Given no Food kept, and Open Food Facts that knows Nutella
    const nutella = {
      name: 'Nutella',
      barcode: '3017620422003',
      protein: 6.3,
      source: 'Open Food Facts' as const,
    };
    const products = new ScriptedProductLookup();
    products.answer = { kind: 'found', product: nutella };

    // When Nutella's barcode is looked up
    const outcome = await lookUp('3017620422003', {
      foods: new InMemoryFoodStore(),
      products,
      signal: new AbortController().signal,
    });

    // Then Nutella is found
    expect(outcome).toEqual({ kind: 'found', product: nutella });
  });
});
