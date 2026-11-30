import type { WindowEntry } from '@/domain/adaptive';
import type { Entry } from '@/domain/entry';

/** An entry as it is kept, under its food's name now or its own label. */
export type LoggedEntry = Entry & { id: number; name: string };

/** What the user has eaten. A call that fails rejects, and has changed nothing. */
export interface EntryStore {
  add(entry: Entry): Promise<void>;
  /** One that is not there is gone already. */
  delete(id: number): Promise<void>;
  /** Oldest first. */
  listOn(day: string): Promise<LoggedEntry[]>;
  /** The day and calories of every entry dated on or after `from`, as `2026-11-15`. */
  listCaloriesFrom(from: string): Promise<WindowEntry[]>;
}
