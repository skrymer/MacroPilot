import { inTagOrder, type Tag } from '@/domain/tag';

import type { InMemoryFoodStore } from './InMemoryFoodStore';
import type { CountedTag, TagStore } from './TagStore';

/**
 * For tests: a `TagStore` over the Tags `InMemoryFoodStore` keeps, as `SqliteTagStore` and
 * `SqliteFoodStore` share one database, so Foods and Log see a change made here.
 */
export class InMemoryTagStore implements TagStore {
  constructor(private readonly foods: InMemoryFoodStore) {}

  /** Unreadable when the foods are: the two are tables of one database. */
  async list(): Promise<CountedTag[]> {
    if (this.foods.unreadable) throw new Error('The tags cannot be read');
    return inTagOrder(this.foods.countedTags());
  }

  async add(name: string): Promise<Tag> {
    if (this.foods.unwritable) throw new Error('The tags cannot be written');
    return this.foods.tagNamed(name);
  }

  async rename(id: number, name: string): Promise<void> {
    if (this.foods.unwritable) throw new Error('The tags cannot be written');
    this.foods.renameTag(id, name);
  }

  /** Unwritable when the foods are, as `list` is unreadable. */
  async delete(id: number): Promise<void> {
    if (this.foods.unwritable) throw new Error('The tags cannot be written');
    this.foods.deleteTag(id);
  }
}
