import type { Profile } from '@/domain/profile';

/**
 * The user's one Profile, to read: it is saved through `ReviewingStore`, with the review it causes. A
 * call that fails rejects.
 */
export interface ProfileStore {
  /** Undefined until one is saved. */
  read(): Promise<Profile | undefined>;
}
