import type { ReactNode } from 'react';
import { View } from 'react-native';

/**
 * One row's part of the card a list stands in, rounded where the card begins or ends. Slices stacked in
 * a plain `View`, not a `FlatList`'s rows, stand on a wrapper carrying the card's surface
 * (`rounded-card bg-surface`), or a pixel of ground shows between two slices at fractional heights
 * (on #281, tomorrow's card).
 */
export function CardSlice({
  first,
  last,
  children,
}: {
  first: boolean;
  last: boolean;
  children: ReactNode;
}) {
  return (
    <View
      className={`overflow-hidden bg-surface ${first ? 'rounded-t-card' : ''} ${last ? 'rounded-b-card' : ''}`}
    >
      {children}
    </View>
  );
}
