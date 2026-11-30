import { SymbolView } from 'expo-symbols';
import { View } from 'react-native';

import type { targetsChanged } from '@/domain/review';

import { BarButton } from './BarButton';
import { Button } from './Button';
import { Text } from './Text';
import { useTint } from './useTint';

type Changed = NonNullable<ReturnType<typeof targetsChanged>>;

const CLOSE_SIGN = { ios: 'xmark', android: 'close' } as const;

/**
 * Above Today's day card when a review changed the targets: in the Reduced Deficit card's look, each
 * figure that moved from what to what, the way to the review, and the card's own close.
 */
export function ChangedCard({
  changed,
  onSee,
  onClose,
}: {
  changed: Changed;
  onSee: () => void;
  onClose: () => void;
}) {
  const tint = useTint();
  return (
    <View className="items-center gap-grid-1 rounded-card bg-surface p-grid-2">
      <View className="self-end">
        <BarButton label="Close" sign={CLOSE_SIGN} onPress={onClose} tint={tint['ink-mid']} />
      </View>
      <SymbolView
        name={{ ios: 'arrow.up.arrow.down.circle', android: 'swap_vert' }}
        size={32}
        tintColor={tint['ink-mid']}
      />
      <Text className="text-center font-language-bold text-body text-ink">
        Your weekly review changed your targets
      </Text>
      {changed.budgetKcal ? (
        <Text className="text-center font-language text-label text-ink-mid">
          {`Calorie Budget: ${changed.budgetKcal.from} → ${changed.budgetKcal.to} kcal`}
        </Text>
      ) : null}
      {changed.proteinFloorG ? (
        <Text className="text-center font-language text-label text-ink-mid">
          {`Protein Floor: ${changed.proteinFloorG.from} → ${changed.proteinFloorG.to} g`}
        </Text>
      ) : null}
      <Button label="See your review" onPress={onSee} secondary />
    </View>
  );
}
