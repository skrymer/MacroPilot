/** A line's points as an SVG polyline writes them: `x,y` a point, a space between. */
export const svgPoints = (points: readonly { x: number; y: number }[]) =>
  points.map(({ x, y }) => `${x},${y}`).join(' ');
