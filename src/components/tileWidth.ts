import { FONT_SCALE_CAPS } from './fontScaleCaps';

/** A tile's width at the default text size, in dp: three to a phone's width, the third cut. */
const TILE_WIDTH = 144;

/**
 * A Frequent foods tile's width for the phone's text size: it grows as its text does, to the same cap
 * (ADR 0007), so a name breaks only between words and the kcal keeps its unit.
 */
export const tileWidth = (fontScale: number) =>
  TILE_WIDTH * Math.min(fontScale, FONT_SCALE_CAPS.body!);
