import type { Food, NewFood } from '@/domain/food';

/** The foods the user keeps. A call that fails rejects, and has changed nothing. */
export interface FoodStore {
  /** With the names of its Tags: a new name is made a Tag, and one a Tag has in any case is that Tag. */
  /** Gives back the kept food's id. */
  add(food: NewFood, tagNames?: readonly string[]): Promise<number>;
  /**
   * Rewrites a kept Food's name and Macros, and with `tagNames` its Tags, as `add` makes them: its
   * barcode and id stay. One that is not there, or is Retired, rejects.
   */
  update(id: number, food: NewFood, tagNames?: readonly string[]): Promise<void>;
  /**
   * Retires it (ADR 0018): no list or Lookup offers it again, and its Entries keep its name. One that
   * is not there is gone already.
   */
  delete(id: number): Promise<void>;
  /** In order of name, Retired Foods left out. */
  list(): Promise<Food[]>;
  /** The Food that carries `barcode`, with its Tags; undefined when none does. */
  findByBarcode(barcode: string): Promise<Food | undefined>;
}
