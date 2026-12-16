import type { WindowEntry } from '@/domain/adaptive';
import type { CommonFood } from '@/domain/commonFood';
import { isEstimated, weighedEntry, type Entry } from '@/domain/entry';
import type { Food } from '@/domain/food';
import type { Tally } from '@/domain/frequent';

import type { EntryStore, LoggedEntry } from './EntryStore';
import { held } from './held';
import { InMemoryFoodStore } from './InMemoryFoodStore';

/** For tests: an `EntryStore` that forgets, over the foods its entries are of. */
export class InMemoryEntryStore implements EntryStore {
  unreadable = false;
  unwritable = false;
  private writable: Promise<void> = Promise.resolve();
  private readable: Promise<void> = Promise.resolve();
  private entries: LoggedEntry[] = [];
  private lastId = 0;
  private foodsNow?: () => readonly Food[];
  private madeIn = new InMemoryFoodStore();

  constructor(private readonly foods: readonly Food[] = []) {}

  /** Every write waits from here until what this gives back is called. */
  holdWrites(): () => void {
    const { until, release } = held();
    this.writable = until;
    return release;
  }

  async add(entry: Entry): Promise<void> {
    await this.writable;
    if (this.unwritable) throw new Error('The entry cannot be written');
    this.entries.push({ ...entry, id: ++this.lastId, name: this.nameOf(entry) });
  }

  async update(id: number, entry: Entry): Promise<void> {
    await this.writable;
    if (this.unwritable) throw new Error('The entry cannot be written');
    // Its day and its food stay, as the table keeps them.
    this.entries = this.entries.map((kept) => {
      if (kept.id !== id) return kept;
      if (isEstimated(entry)) return { ...entry, day: kept.day, id, name: entry.label };
      // A weighed entry stays of its own food, whatever the entry given says.
      return {
        ...entry,
        day: kept.day,
        foodId: 'foodId' in kept ? kept.foodId : entry.foodId,
        id,
        name: kept.name,
      };
    });
  }

  async delete(id: number): Promise<void> {
    await this.writable;
    if (this.unwritable) throw new Error('The entry cannot be deleted');
    this.entries = this.entries.filter((entry) => entry.id !== id);
  }

  /** The Foods a Common food logged here is made in, as the phone's two stores are tables of one database. */
  makesFoodsIn(foods: InMemoryFoodStore): void {
    this.madeIn = foods;
  }

  async addOfCommonFood(common: CommonFood, grams: number, day: string): Promise<LoggedEntry> {
    await this.writable;
    // Refused before the Food is made, as the store's transaction keeps neither.
    if (this.unwritable) throw new Error('The entry cannot be written');
    const { key, name, macros } = common;
    // The Food already made from it, as the store's look finds it; Retired ones are gone from `kept`.
    const made = this.madeIn.kept().find(({ commonKey }) => commonKey === key);
    const food = made ?? {
      name,
      macros,
      id: await this.madeIn.add({ name, macros, commonKey: key }),
    };
    const logged = {
      ...weighedEntry(food, grams, day),
      id: ++this.lastId,
      name: food.name,
    };
    this.entries.push(logged);
    return logged;
  }

  /** Its weighed entries take their food's name as it stands in `foods` now, as the table's join gives it. */
  namesFrom(foods: () => readonly Food[]): void {
    this.foodsNow = foods;
  }

  /** An estimate's label, or its food's name now; a food gone from the list leaves the name it was given. */
  private nameOf(entry: Entry, given?: string): string {
    if (isEstimated(entry)) return entry.label;
    const food = (this.foodsNow?.() ?? this.foods).find(({ id }) => id === entry.foodId);
    if (food !== undefined) return food.name;
    if (given === undefined) throw new Error('A weighed entry is of a food that is kept');
    return given;
  }

  /** The next read waits until what this gives back is called, and then says what it would have. */
  holdNextRead(): () => void {
    const { until, release } = held();
    this.readable = until;
    return release;
  }

  /** Held by `holdNextRead`, as `listOn` is, and unreadable as it was when asked. */
  async tallyWeighedBetween(from: string, to: string): Promise<Tally[]> {
    const { unreadable, readable } = this;
    this.readable = Promise.resolve();
    await readable;
    if (unreadable) throw new Error('The entries cannot be read');
    const tallies = new Map<number, Tally>();
    for (const entry of this.entries) {
      if (isEstimated(entry) || entry.day < from || entry.day > to) continue;
      const was = tallies.get(entry.foodId);
      tallies.set(entry.foodId, {
        foodId: entry.foodId,
        count: (was?.count ?? 0) + 1,
        latestDay: was && was.latestDay > entry.day ? was.latestDay : entry.day,
      });
    }
    return [...tallies.values()];
  }

  async daysLoggedBetween(from: string, to: string): Promise<string[]> {
    if (this.unreadable) throw new Error('The entries cannot be read');
    const days = this.entries.map(({ day }) => day).filter((day) => day >= from && day <= to);
    return [...new Set(days)].sort();
  }

  /** For a fake's own use: the entries dated on or after `from`, as the phone's window reads them. */
  async listCaloriesFrom(from: string): Promise<WindowEntry[]> {
    if (this.unreadable) throw new Error('The entries cannot be read');
    return this.entries.filter((entry) => entry.day >= from);
  }

  async listOn(day: string): Promise<LoggedEntry[]> {
    return this.listBetween(day, day);
  }

  /** Held by `holdNextRead`, and unreadable as it was when asked, as the phone's read would be. */
  async listBetween(from: string, to: string): Promise<LoggedEntry[]> {
    const { unreadable, readable } = this;
    const read = this.entries
      .filter((entry) => entry.day >= from && entry.day <= to)
      .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.id - b.id))
      .map((entry) => ({ ...entry, name: this.nameOf(entry, entry.name) }));
    this.readable = Promise.resolve();
    await readable;
    if (unreadable) throw new Error('The day cannot be read');
    return read;
  }
}
