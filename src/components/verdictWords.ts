import type { DayStanding } from '@/domain/verdict';

/** Each standing of a day in words, as Today and History say it (CONTEXT.md, *Day's verdict*). */
export const VERDICT_WORDS = {
  'over budget': 'Over budget',
  'slightly over': 'Slightly over',
  'on target': 'On target',
  'in progress': 'In progress',
  'protein short': 'Protein short',
  'nothing logged': 'Nothing logged',
  'nothing logged yet': 'Nothing logged yet',
} as const satisfies Record<DayStanding, string>;
