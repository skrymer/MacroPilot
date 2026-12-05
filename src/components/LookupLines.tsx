import { SymbolView } from 'expo-symbols';
import { ActivityIndicator, View } from 'react-native';

import { grams, kcal } from './figures';
import { Text } from './Text';
import { useTint } from './useTint';

/** Where *Scan barcode* stands while Open Food Facts is asked: a spinner and its words, heard as one. */
export function LookingUp() {
  const tint = useTint();
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Looking up…"
      className="min-h-target flex-row items-center justify-center gap-grid-1"
    >
      <ActivityIndicator color={tint['ink-mid']} />
      <Text className="font-language text-body text-ink-mid">Looking up…</Text>
    </View>
  );
}

/** Add food's quiet note once Open Food Facts filled it: the source, and the ask to review it. */
export function FilledNote() {
  const tint = useTint();
  return (
    <View className="gap-grid-1 rounded-card bg-surface-lift p-grid-2">
      <View className="flex-row items-center gap-grid-1">
        <SymbolView
          name={{ ios: 'sparkles', android: 'auto_awesome' }}
          size={20}
          tintColor={tint['ink-mid']}
        />
        <Text className="flex-1 font-language-bold text-body text-ink">
          Filled from Open Food Facts
        </Text>
      </View>
      <Text className="font-language text-label text-ink-mid">
        Review the values and edit anything that’s off.
      </Text>
    </View>
  );
}

/** The kcal a label states, under the fields: a cross-check, never stored (CONTEXT.md, Calories). */
export function StatedKcal({ calories }: { calories: number }) {
  return (
    <Text className="font-language text-label text-ink-mid">
      {`Stated on the label: ${kcal(calories)} per ${grams(100)}. Calories are worked out from the macros above.`}
    </Text>
  );
}
