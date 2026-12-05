import { SymbolView } from 'expo-symbols';
import { View } from 'react-native';

import type { Food } from '@/domain/food';
import { shownName } from '@/domain/shownName';

import { per100gWords } from './per100gWords';
import { VALID_SIGN } from './signs';
import { Text } from './Text';
import { useTint } from './useTint';

/** A scanned barcode a Food already carries: that food, with its figures per 100 g. */
export function AlreadyInFoods({ food }: { food: Food }) {
  const tint = useTint();
  const words = per100gWords(food.macros);
  return (
    <View>
      <View className="flex-row items-center gap-grid-1">
        <SymbolView name={VALID_SIGN} size={20} tintColor={tint.valid} />
        <Text className="flex-1 font-language-bold text-body text-ink">Already in your foods</Text>
      </View>
      <Text className="font-language text-body text-ink">{shownName(food.name)}</Text>
      <Text accessibilityLabel={words.spoken} className="font-language text-label text-ink-mid">
        {`${words.figure} · ${words.detail}`}
      </Text>
    </View>
  );
}
