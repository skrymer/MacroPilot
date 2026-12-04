import type { Tag } from '@/domain/tag';

/** A Tag with how many foods carry it. */
export type CountedTag = Tag & { foods: number };

/** The user's Tags, apart from the foods that carry them. A call that fails rejects, and has changed nothing. */
export interface TagStore {
  /** In alphabetical order, each with its count; one no food carries at 0. */
  list(): Promise<CountedTag[]>;
  /** The Tag of that name: a new one, or the one already holding it in any case. */
  add(name: string): Promise<Tag>;
  /**
   * Its name changed, on every food that carries it. A name another Tag holds in any case is a merge
   * into that Tag (`mergeTarget`), in one transaction.
   */
  rename(id: number, name: string): Promise<void>;
  /** Off every food that carries it; the foods stay. One that is not there is gone already. */
  delete(id: number): Promise<void>;
}
