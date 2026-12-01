import type { Drift } from '@/domain/progress';

/** A Drift's name, and its line in the reference's words, corrected (PRD #218, *Drift's words*). */
export const DRIFT_WORDS: Record<Drift, { name: string; line: string }> = {
  holding: { name: 'Holding', line: 'Holding steady at your trend weight.' },
  'drifting up': {
    name: 'Drifting up',
    line: 'Trending up over the last four weeks. Set a goal to bring it back down.',
  },
  'drifting down': { name: 'Drifting down', line: 'Trending down over the last four weeks.' },
  'gathering data': {
    name: 'Gathering data',
    line: 'Gathering data — a couple more readings to read your trend.',
  },
};
