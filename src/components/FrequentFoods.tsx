import { ScrollView, View } from 'react-native';

import type { Food } from '@/domain/food';

import { FrequentTile } from './FrequentTile';
import { Text } from './Text';
import { Unreadable } from './Unreadable';

/**
 * Log's Frequent foods: one row of tiles under their heading, scrolled sideways to the screen's edge
 * (DESIGN.md, *Lists and rows*); words in their place when nothing was logged in the window, with
 * foods kept; or why they could not be read, with *Retry*.
 */
export function FrequentFoods({
  frequent,
  unreadable,
  nothingLogged,
  onLog,
  onRetry,
}: {
  frequent: readonly Food[];
  unreadable: boolean;
  /** There are foods to log, and none was logged by weight in the window. */
  nothingLogged: boolean;
  onLog: (id: number) => void;
  onRetry: () => void;
}) {
  if (unreadable) return <Unreadable words="Couldn’t load your frequent foods" onRetry={onRetry} />;
  if (nothingLogged) {
    return (
      <Text className="font-language text-body text-ink-mid">
        Nothing logged in the last 30 days, so there is no rotation to show yet.
      </Text>
    );
  }
  if (frequent.length === 0) return null;
  return (
    <View className="gap-grid-1">
      <Text accessibilityRole="header" className="font-language-bold text-body text-ink">
        Frequent foods
      </Text>
      <ScrollView
        // As Log's list: with the filter's keyboard up, a press on a tile acts at once, rather than
        // only closing the keyboard (measured on the emulator with the real keyboard, #284).
        keyboardShouldPersistTaps="handled"
        horizontal
        showsHorizontalScrollIndicator={false}
        className="-mx-page"
        contentContainerClassName="gap-grid-1 px-page"
      >
        {frequent.map((food) => (
          <FrequentTile key={food.id} food={food} onLog={() => onLog(food.id)} />
        ))}
      </ScrollView>
    </View>
  );
}
