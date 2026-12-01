import { PACE_WORDS } from './paceWords';

describe('PACE_WORDS', () => {
  it('says each Pace in the reference’s words', () => {
    // Given each Pace the domain judges

    // When each is put in words
    const words = (['stalled', 'behind', 'on pace', 'ahead'] as const).map((p) => PACE_WORDS[p]);

    // Then the reference's badge labels
    expect(words).toEqual(['Stalled', 'Behind', 'On pace', 'Ahead']);
  });
});
