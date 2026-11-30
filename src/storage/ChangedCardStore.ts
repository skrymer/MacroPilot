/**
 * Which reviews' changed cards the user has closed, by the review's day. A call that fails rejects, and
 * has changed nothing.
 */
export interface ChangedCardStore {
  /** The days, as `2026-11-28`, of the reviews whose card was closed. */
  closed(): Promise<string[]>;
  /** Keeps that the card of the review dated `day` was closed. */
  close(day: string): Promise<void>;
}
