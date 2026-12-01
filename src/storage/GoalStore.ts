import type { Goal } from '@/domain/goal';

/**
 * The user's one Goal, to read: it is set through `ReviewingStore`, with the review it causes. A call
 * that fails rejects.
 */
export interface GoalStore {
  /** The running Goal: undefined until one is set, and in Maintenance Mode. */
  read(): Promise<Goal | undefined>;
  /** The Goals a later one or a switch to maintenance ended, newest first. */
  listPast(): Promise<Goal[]>;
}
