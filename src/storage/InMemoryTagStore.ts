import { inTagOrder, type Tag } from '@/domain/tag';

import type { InMemoryFoodStore } from './InMemoryFoodStore';
import type { CountedTag, TagStore } from './TagStore';

/**
 * For tests: a `TagStore` over the Tags `InMemoryFoodStore` keeps, as `SqliteTagStore` and
 * `SqliteFoodStore` share one database, so Foods and Log see a change made here.
 */
export class InMemoryTagStore implements TagStore {
  constructor(private readonly foods: InMemoryFoodStore) {}

  async list(): Promise<CountedTag[]> {
    return inTagOrder(this.foods.countedTags());
  }

  async add(_name: string): Promise<Tag> {
    throw new Error('Not yet');
  }

  async rename(_id: number, _name: string): Promise<void> {
    throw new Error('Not yet');
  }

  async delete(_id: number): Promise<void> {
    throw new Error('Not yet');
  }
}
