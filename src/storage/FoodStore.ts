import type { Food, NewFood } from '@/domain/food';

/** The foods the user keeps. A call that fails rejects, and has changed nothing. */
export interface FoodStore {
  /** With the names of its Tags: a new name is made a Tag, and one a Tag has in any case is that Tag. */
  add(food: NewFood, tagNames?: readonly string[]): Promise<void>;
  /** One that is not there is gone already. One with entries, which take its name, is kept. */
  delete(id: number): Promise<'deleted' | 'logged'>;
  /** In order of name. */
  list(): Promise<Food[]>;
  /** The Food that carries `barcode`, with its Tags; undefined when none does. */
  findByBarcode(barcode: string): Promise<Food | undefined>;
}
