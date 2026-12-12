import { whole } from './figures';

/**
 * How a chart of `count` values, oldest first, from `lowest` to `highest`, sits in a box of `width`
 * by `height` dp with `inset` at each edge: the x of the value at an index, the y of a value, the
 * highest at the top inset and the lowest at the foot, and the index nearest an x.
 */
export function chartScale(
  count: number,
  { lowest, highest }: { lowest: number; highest: number },
  { width, height, inset }: { width: number; height: number; inset: number },
): { x: (index: number) => number; y: (value: number) => number; nearest: (x: number) => number } {
  const last = count - 1;
  const step = (width - 2 * inset) / last;
  return {
    // One value stands in the middle rather than on an edge.
    x: (index) => (count === 1 ? width / 2 : inset + index * step),
    // A flat line stands in the middle rather than on an edge.
    y: (value) =>
      highest === lowest
        ? height / 2
        : inset + ((highest - value) / (highest - lowest)) * (height - 2 * inset),
    nearest: (x) => Math.min(Math.max(whole((x - inset) / step), 0), last),
  };
}
