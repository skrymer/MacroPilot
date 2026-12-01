import { DRIFT_WORDS } from './driftWords';

describe('DRIFT_WORDS', () => {
  it('names each Drift and gives its line in the PRD’s words, never that the budget will adjust', () => {
    // Given each Drift the domain judges

    // When each is put in words
    const words = (['holding', 'drifting up', 'drifting down', 'gathering data'] as const).map(
      (d) => DRIFT_WORDS[d],
    );

    // Then the names and lines of PRD #218's *Drift's words*
    expect(words).toEqual([
      { name: 'Holding', line: 'Holding steady at your trend weight.' },
      {
        name: 'Drifting up',
        line: 'Trending up over the last four weeks. Set a goal to bring it back down.',
      },
      { name: 'Drifting down', line: 'Trending down over the last four weeks.' },
      {
        name: 'Gathering data',
        line: 'Gathering data — a couple more readings to read your trend.',
      },
    ]);
  });
});
