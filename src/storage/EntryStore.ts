import type { WindowEntry } from '@/domain/adaptive';
import type { Entry } from '@/domain/entry';
import type { Tally } from '@/domain/frequent';

/** An entry as it is kept, under its food's name now or its own label. */
export type LoggedEntry = Entry & { id: number; name: string };

/** What the user has eaten. A call that fails rejects, and has changed nothing. */
export interface EntryStore {
  add(entry: Entry): Promise<void>;
  /**
   * Rewrites an entry's grams (or label), calories and protein. Its day and its food are never
   * written; one that is not there is gone already.
   */
  update(id: number, entry: Entry): Promise<void>;
  /** One that is not there is gone already. */
  delete(id: number): Promise<void>;
  /** Oldest first. */
  listOn(day: string): Promise<LoggedEntry[]>;
  /** Dated `from` to `to`, both kept, oldest first. */
  listBetween(from: string, to: string): Promise<LoggedEntry[]>;
  /** The day and calories of every entry dated on or after `from`, as `2026-11-15`. */
  listCaloriesFrom(from: string): Promise<WindowEntry[]>;
  /** The days from `from` to `to`, both kept, with an entry, each once, oldest first. */
  daysLoggedBetween(from: string, to: string): Promise<string[]>;
  /** Each food's count of Weighed Entries dated `from` to `to`, both kept, and its latest day. */
  tallyWeighedBetween(from: string, to: string): Promise<Tally[]>;
}
