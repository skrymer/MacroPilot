import { SymbolView } from 'expo-symbols';
import { Pressable, View } from 'react-native';

import { foodCount } from './foodCount';
import { CHEVRONS } from './ShowAll';
import { Text } from './Text';
import { useRipple } from './useRipple';
import { useTint } from './useTint';

/**
 * A Tag on Manage tags: its name over how many foods carry it, and a chevron, pressed to rename it; a
 * screen reader's *Delete* in place of the swipe it cannot make (DESIGN.md, *Lists and rows*).
 */
export function TagRow({
  name,
  foods,
  onPress,
  onDelete,
}: {
  name: string;
  foods: number;
  onPress: () => void;
  onDelete: () => void;
}) {
  const tint = useTint();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${foodCount(foods)}`}
      accessibilityActions={[{ name: 'delete', label: 'Delete' }]}
      onAccessibilityAction={({ nativeEvent }) => {
        if (nativeEvent.actionName === 'delete') onDelete();
      }}
      onPress={onPress}
      android_ripple={useRipple('ink')}
      className="min-h-two-line min-w-target flex-row items-center gap-x-grid-2 px-grid-2 py-3 ios:active:opacity-60"
    >
      <View className="min-w-name flex-1">
        <Text className="font-language text-body text-ink">{name}</Text>
        <Text className="font-language text-label text-ink-mid">{foodCount(foods)}</Text>
      </View>
      <SymbolView name={CHEVRONS.right} size={16} tintColor={tint['ink-mid']} />
    </Pressable>
  );
}
