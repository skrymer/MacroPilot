import type { Review } from './review';

/** The review `day`, as `2026-11-24`, is held to: the latest dated on or before it, if any. */
export const reviewFor = (reviews: readonly Review[], day: string): Review | undefined =>
  reviews
    .filter((review) => review.day <= day)
    .reduce<Review | undefined>(
      (latest, review) => (latest === undefined || review.day > latest.day ? review : latest),
      undefined,
    );
