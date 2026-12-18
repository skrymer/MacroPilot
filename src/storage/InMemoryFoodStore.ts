import { foodOf, type CommonFood } from '@/domain/commonFood';
import { inNameOrder, newFood, type Food, type NewFood } from '@/domain/food';
import { inTagOrder, mergeTarget, sameTagName, tagName, type Tag } from '@/domain/tag';

import type { FoodStore } from './FoodStore';
import { held } from './held';
import type { CountedTag } from './TagStore';

/** For tests: a `FoodStore` that forgets, and can be made to fail or wait as a phone's storage would. */
export class InMemoryFoodStore implements FoodStore {
  unreadable = false;
  unwritable = false;
  private writable: Promise<void> = Promise.resolve();
  private readable: Promise<void> = Promise.resolve();
  private foods: Food[] = [];
  private lastId = 0;
  private tags: Tag[] = [];
  private lastTagId = 0;
  /** The Foods of Recipes Not weighed yet, which no read offers, as SqliteFoodStore's leaves them out (#394). */
  private withheld = new Set<number>();

  /** For the recipe fake: what each correction of a Food also rewrites, as SqliteFoodStore's update does. */
  private corrected: (id: number) => void = () => {};

  /** For the recipe fake: called with each Food corrected, to work its Recipes out again (#395). */
  whenCorrected(rework: (id: number) => void) {
    this.corrected = rework;
  }

  /** For the recipe fake: a weighed Recipe's Food at the Macros worked out again, nothing else changed. */
  rewrite(id: number, macros: Food['macros']) {
    this.foods = this.foods.map((kept) => (kept.id === id ? { ...kept, macros } : kept));
  }

  /** For the recipe fake: the Food of a Recipe is offered, or not, as its Recipe is weighed, or not. */
  offer(id: number, offered: boolean) {
    if (offered) this.withheld.delete(id);
    else this.withheld.add(id);
  }

  // jscpd:ignore-start: every fake holds its writes and reads so, from before Recipes; the copy counts
  // as this branch's only because `add` below changed beside it (#392).
  /** Every write waits from here until what this gives back is called. */
  holdWrites(): () => void {
    const { until, release } = held();
    this.writable = until;
    return release;
  }

  /** The next read waits until what this gives back is called, and then says what it would have. */
  holdNextRead(): () => void {
    const { until, release } = held();
    this.readable = until;
    return release;
  }
  // jscpd:ignore-end

  /** Keeps the food's Tags as `SqliteFoodStore` does: each once, the first spelling of a name kept (#283). */
  async add(food: NewFood, tagNames: readonly string[] = []): Promise<number> {
    await this.writable;
    if (this.unwritable) throw new Error('The foods cannot be written');
    // A barcode is on at most one Food, as SqliteFoodStore's unique index holds it.
    if (food.barcode !== undefined && this.foods.some(({ barcode }) => barcode === food.barcode)) {
      throw new Error('A food carries that barcode already');
    }
    const tags = tagNames.map((name) => this.tagNamed(name));
    this.foods.push({
      id: ++this.lastId,
      ...newFood(food),
      barcode: food.barcode,
      tags: inTagOrder(tags),
    });
    return this.lastId;
  }

  /**
   * For the entry and recipe fakes: the Food made from a Common food, as SqliteFoodStore's `foodMadeFrom`
   * finds it, or one made from it now. Retired ones are gone from the list, so they are not found.
   */
  async madeFrom(common: CommonFood): Promise<Food> {
    const made = this.foods.find(({ commonKey }) => commonKey === common.key);
    if (made) return made;
    const toMake = foodOf(common);
    return { ...toMake, id: await this.add(toMake) };
  }

  /** The Tag of that name: a new one, or the one already holding it in any case, spelt as it was first. */
  tagNamed(given: string): Tag {
    const name = tagName(given);
    const kept = this.tags.find((tag) => sameTagName(tag.name, name));
    if (kept) return kept;
    const added = { id: ++this.lastTagId, name };
    this.tags.push(added);
    return added;
  }

  /** The Foods as they stand, Retired ones gone: for the entry fake, which reads its names from them. */
  kept(): readonly Food[] {
    return this.foods;
  }

  async update(id: number, food: NewFood, tagNames?: readonly string[]): Promise<void> {
    await this.writable;
    if (this.unwritable) throw new Error('The foods cannot be written');
    // A Retired Food is already gone from the list, so one list answers both refusals.
    if (!this.foods.some((kept) => kept.id === id)) throw new Error('The food is not kept');
    const { name, macros } = newFood(food);
    const tags = tagNames && inTagOrder(tagNames.map((given) => this.tagNamed(given)));
    this.foods = this.foods.map((kept) =>
      kept.id === id ? { ...kept, name, macros, ...(tags && { tags }) } : kept,
    );
    this.corrected(id);
  }

  // jscpd:ignore-start: every fake's delete waits on its writes and drops one row; nothing to share.
  async delete(id: number): Promise<void> {
    await this.writable;
    if (this.unwritable) throw new Error('The foods cannot be written');
    // Retired, as SqliteFoodStore retires it: no read here offers it again, and entries keep its name.
    this.foods = this.foods.filter((food) => food.id !== id);
  }
  // jscpd:ignore-end

  async list(): Promise<Food[]> {
    const { unreadable, readable } = this;
    const read = inNameOrder(this.foods.filter(({ id }) => !this.withheld.has(id)));
    this.readable = Promise.resolve();
    await readable;
    if (unreadable) throw new Error('The foods cannot be read');
    return read;
  }

  /** As SqliteFoodStore finds one: through the list, so a held or unreadable read holds it too. */
  async findByBarcode(barcode: string): Promise<Food | undefined> {
    return (await this.list()).find((food) => food.barcode === barcode);
  }

  /**
   * The Tag's name changed, on every food that carries it; or, for a name another Tag holds, merged
   * into that one, which each of its foods carries once.
   */
  renameTag(id: number, given: string): void {
    const name = tagName(given);
    const into = mergeTarget(this.tags, id, name);
    if (into) {
      this.foods = this.foods.map((food) => ({
        ...food,
        tags: food.tags?.some((tag) => tag.id === id)
          ? inTagOrder([...food.tags.filter((tag) => tag.id !== id && tag.id !== into.id), into])
          : food.tags,
      }));
      this.tags = this.tags.filter((tag) => tag.id !== id);
      return;
    }
    const renamed = (tag: Tag) => (tag.id === id ? { id, name } : tag);
    this.tags = this.tags.map(renamed);
    this.foods = this.foods.map((food) => ({ ...food, tags: food.tags?.map(renamed) }));
  }

  /** The Tag gone, off every food that carried it; the foods stay. */
  deleteTag(id: number): void {
    this.tags = this.tags.filter((tag) => tag.id !== id);
    this.foods = this.foods.map((food) => ({
      ...food,
      tags: food.tags?.filter((tag) => tag.id !== id),
    }));
  }

  /** Each Tag with how many foods carry it, as the tags table and its links hold them. */
  countedTags(): CountedTag[] {
    return this.tags.map((tag) => ({
      ...tag,
      foods: this.foods.filter((food) => food.tags?.some(({ id }) => id === tag.id)).length,
    }));
  }
}
