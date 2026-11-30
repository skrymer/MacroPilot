import type { Goal } from '@/domain/goal';

/**
 * The user's one Goal, to read: it is set through `ReviewingStore`, with the review it causes. A call
 * that fails rejects.
 */
export interface GoalStore {
  /** Undefined until one is set. */
  read(): Promise<Goal | undefined>;
}
