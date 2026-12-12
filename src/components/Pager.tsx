import type { ReactNode } from 'react';
import { View } from 'react-native';

import { TextAction } from './TextAction';

/**
 * A row that pages: ‹ heard as `previous`, the title centred, and › heard as `next` while there is
 * somewhere to go; without one its space is kept, so the title does not move.
 */
export function Pager({
  previous,
  next,
  onPrevious,
  onNext,
  children,
}: {
  previous: string;
  next?: string;
  onPrevious: () => void;
  onNext: () => void;
  children: ReactNode;
}) {
  return (
    <View className="flex-row items-center justify-between">
      <TextAction label="‹" spoken={previous} onPress={onPrevious} />
      {children}
      {next ? (
        <TextAction label="›" spoken={next} onPress={onNext} />
      ) : (
        <View className="min-w-target" />
      )}
    </View>
  );
}
