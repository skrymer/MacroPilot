import type { Pace } from '@/domain/progress';

/** A Pace in the reference's words. */
export const PACE_WORDS: Record<Pace, string> = {
  stalled: 'Stalled',
  behind: 'Behind',
  'on pace': 'On pace',
  ahead: 'Ahead',
};
