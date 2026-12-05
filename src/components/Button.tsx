import { SymbolView, type AndroidSymbol, type SFSymbol } from 'expo-symbols';
import { Pressable, View } from 'react-native';

import { Text } from './Text';
import { useRipple } from './useRipple';
import { useTint } from './useTint';

/** An action, named for what it does, and outlined where it is not the page's first (DESIGN.md, *Controls*). */
export function Button({
  label,
  onPress,
  secondary = false,
  sign,
}: {
  label: string;
  onPress: () => void;
  secondary?: boolean;
  /** Drawn before the label in its colour, a decoration that is not read. */
  sign?: { ios: SFSymbol; android: AndroidSymbol };
}) {
  const tint = useTint();
  const words = `text-center font-language-bold text-body ${secondary ? 'text-accent-edge' : 'text-on-accent'}`;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      android_ripple={useRipple(secondary ? 'accent-edge' : 'on-accent')}
      className={`min-h-target min-w-target items-center justify-center overflow-hidden rounded-full border px-5 ios:active:opacity-60 ${secondary ? 'border-accent-edge' : 'border-accent bg-accent'}`}
    >
      {sign ? (
        <View className="flex-row items-center justify-center gap-grid-1 self-stretch">
          <SymbolView
            name={sign}
            size={20}
            tintColor={secondary ? tint['accent-edge'] : tint['on-accent']}
          />
          <Text className={`shrink ${words}`}>{label}</Text>
        </View>
      ) : (
        // The button's width, not its own: a label measured in the system's face and drawn in B612,
        // which is wider, broke onto a line the button does not show (#167).
        <Text className={`self-stretch ${words}`}>{label}</Text>
      )}
    </Pressable>
  );
}
