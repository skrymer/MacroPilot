/** The frame's height in dp: an EAN-13's shape, wider than high. */
const HEIGHT = 150;
/** Its width at most, in dp, and the room it keeps each side on a narrower screen. */
const MOST = 340;
const SIDE = 32;

/**
 * Where the scanner page's frame stands on a screen of `width` by `height` dp: centred across, its
 * middle at 42% of the height, a little above the middle, where a hand holds a packet.
 */
export function scanFrame(width: number, height: number) {
  return {
    width: Math.min(width - 2 * SIDE, MOST),
    height: HEIGHT,
    top: height * 0.42 - HEIGHT / 2,
  };
}
