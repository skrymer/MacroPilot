import { tileWidth } from './tileWidth';

describe('tileWidth', () => {
  it('grows a tile with the text size, and stops at double as its text does', () => {
    // Given the default text size, one and a half, double, and three times
    const scales = [1, 1.5, 2, 3];

    // When each tile's width is found
    const widths = scales.map(tileWidth);

    // Then it is 144 dp, grown in step, and held at double's 288
    expect(widths).toEqual([144, 216, 288, 288]);
  });
});
