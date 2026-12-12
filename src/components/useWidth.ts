import { useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';

/** A box's laid-out width in dp, 0 until it is laid out, and the `onLayout` that measures it. */
export function useWidth(): [number, (event: LayoutChangeEvent) => void] {
  const [width, setWidth] = useState(0);
  return [width, (event) => setWidth(event.nativeEvent.layout.width)];
}
