/** A Goal's arc's width, in dp: the day ring's protein arc's, small. */
const WIDTH = 6;

/**
 * How a Goal's arc is laid out in a box `size` dp square, at `percent` of the way, 0 to 100: its
 * share of the way round, width, radius and centre, its outer edge 1 dp in from the box's.
 */
export const goalArc = (percent: number, size: number) => ({
  share: percent / 100,
  width: WIDTH,
  radius: size / 2 - WIDTH / 2 - 1,
  centre: size / 2,
});
