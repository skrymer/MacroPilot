import { Pressable, useWindowDimensions } from 'react-native';

import type { Food } from '@/domain/food';
import { shownName } from '@/domain/shownName';

import { FONT_SCALE_CAPS } from './fontScaleCaps';
import { per100gWords } from './per100gWords';
import { Text } from './Text';
import { useRipple } from './useRipple';

/** A tile's width at the default text size, in dp: three to a phone's width, the third cut. */
const TILE_WIDTH = 144;

/** A frequent food as a tile, heard as *Log* it. */
export function FrequentTile({ food, onLog }: { food: Food; onLog: () => void }) {
  const name = shownName(food.name);
  const words = per100gWords(food.macros);
  // DESIGN.md, Controls: the platform's press, a ripple of `ink` on Android and a dim on iOS.
  const ripple = useRipple('ink');
  // The tile grows as its text does, to the same cap (ADR 0007): at a fixed 144 dp and double text,
  // the kcal took two lines, parted from its unit, and the name broke inside a word (measured on the
  // emulator, #284).
  const { fontScale } = useWindowDimensions();
  const width = TILE_WIDTH * Math.min(fontScale, FONT_SCALE_CAPS.body!);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Log ${name}`}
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
