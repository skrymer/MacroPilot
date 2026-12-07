import { View } from 'react-native';

import type { Food } from '@/domain/food';

import { FrequentTile } from './FrequentTile';
import { SidewaysRow } from './SidewaysRow';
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
  verb,
  onRetry,
}: {
  frequent: readonly Food[];
  unreadable: boolean;
  /** There are foods to log, and none was logged by weight in the window. */
  nothingLogged: boolean;
  onLog: (id: number) => void;
  /** What pressing a tile does, said first to a screen reader (`FrequentTile`'s default is *Log*). */
  verb?: string;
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
      <SidewaysRow>
        {frequent.map((food) => (
          <FrequentTile key={food.id} food={food} onLog={() => onLog(food.id)} verb={verb} />
        ))}
      </SidewaysRow>
    </View>
  );
}
