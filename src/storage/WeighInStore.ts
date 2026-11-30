import type { WeighIn } from '@/domain/weighIn';

/**
 * The user's weigh-ins, to read: one is saved through `ReviewingStore`, with the review it causes. A
 * call that fails rejects.
 */
export interface WeighInStore {
  /** Oldest first. */
  list(): Promise<WeighIn[]>;
}
