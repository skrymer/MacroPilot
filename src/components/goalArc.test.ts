import { goalArc } from './goalArc';

describe('goalArc', () => {
  it('draws the percent as a share of the way round, 6 dp wide, just inside a box of its size', () => {
    // Given a Goal 55% of the way, in a box of 44 dp

    // When its arc is laid out
    const arc = goalArc(55, 44);

    // Then 0.55 of the way round, centred in the box, its outer edge 1 dp in from the box's
    expect(arc).toEqual({ share: 0.55, width: 6, radius: 18, centre: 22 });
  });
});
