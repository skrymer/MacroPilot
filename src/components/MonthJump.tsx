import { Pressable, View } from 'react-native';

import { monthWords } from './dayWords';
import { Text } from './Text';

/**
 * A month and year jump: the twelve months of the year holding `month`, as `2026-11`; the one
 * pressed is handed to `onChoose`.
 */
export function MonthJump({
  month,
  onChoose,
}: {
  month: string;
  onChoose: (month: string) => void;
}) {
  const year = month.slice(0, 4);
  return (
    <View className="flex-row flex-wrap">
      {Array.from({ length: 12 }, (_, n) => {
        const each = `${year}-${String(n + 1).padStart(2, '0')}`;
        return (
          <Pressable
            key={each}
            accessibilityRole="button"
            accessibilityLabel={monthWords(each)}
            onPress={() => onChoose(each)}
            className="min-h-target min-w-target basis-1/4 items-center justify-center"
          >
            <Text className="font-language text-body text-ink">{monthWords(each)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
