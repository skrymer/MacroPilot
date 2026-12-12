/** A point in a chart's box, in dp from its top left. */
export type Point = { x: number; y: number };

/** A line's points as an SVG polyline writes them: `x,y` a point, a space between. */
export const svgPoints = (points: readonly Point[]) =>
  points.map(({ x, y }) => `${x},${y}`).join(' ');
