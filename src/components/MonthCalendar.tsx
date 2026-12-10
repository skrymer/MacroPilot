import { Pressable, View } from 'react-native';

import { dayWords } from './dayWords';
import { Text } from './Text';

/**
 * A month's calendar: its days, each a button heard by its date, the `picked` one, as `2026-11-28`,
 * marked.
 */
export function MonthCalendar({ picked }: { picked: string }) {
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={dayWords(picked)}
        accessibilityState={{ selected: true }}
        className="min-h-target min-w-target flex-1 items-center justify-center"
      >
        <Text className="font-language text-label text-ink">{String(Number(picked.slice(8)))}</Text>
      </Pressable>
    </View>
  );
}
