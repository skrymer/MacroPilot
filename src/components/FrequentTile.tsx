import { Pressable, useWindowDimensions } from 'react-native';

import type { Food } from '@/domain/food';
import { shownName } from '@/domain/shownName';

import { per100gWords } from './per100gWords';
import { Text } from './Text';
import { tileWidth } from './tileWidth';
import { useRipple } from './useRipple';

/** A frequent food as a tile, heard as *Log* it. */
export function FrequentTile({
  food,
  onLog,
  verb = 'Log',
}: {
  food: Food;
  onLog: () => void;
  verb?: string;
}) {
  const name = shownName(food.name);
  const words = per100gWords(food.macros);
  // DESIGN.md, Controls: the platform's press, a ripple of `ink` on Android and a dim on iOS.
  const ripple = useRipple('ink');
  // At a fixed 144 dp and double text, the kcal took two lines, parted from its unit, and the name
  // broke inside a word (measured on the emulator, #284).
  const { fontScale } = useWindowDimensions();
  const width = tileWidth(fontScale);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${verb} ${name}`}
      onPress={onLog}
      android_ripple={ripple}
      style={{ width }}
      className="min-h-target min-w-target overflow-hidden rounded-card bg-surface p-grid-2 ios:active:opacity-60"
    >
      <Text numberOfLines={2} className="font-language-bold text-body text-ink">
        {name}
      </Text>
      <Text className="font-weighed text-label text-ink">{words.figure}</Text>
      <Text className="font-language text-label text-ink-mid">{words.detail}</Text>
    </Pressable>
  );
}
