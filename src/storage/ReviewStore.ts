import type { Review } from '@/domain/review';

/**
 * The Weekly Reviews, to read: each is run through `ReviewingStore`, in one transaction with what
 * caused it. A call that fails rejects.
 */
export interface ReviewStore {
  /** Oldest first. */
  list(): Promise<Review[]>;
}
