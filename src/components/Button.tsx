import { Pressable } from 'react-native';

import { Text } from './Text';
import { useRipple } from './useRipple';

/** An action, named for what it does, and outlined where it is not the page's first (DESIGN.md, *Controls*). */
export function Button({
  label,
  onPress,
  secondary = false,
}: {
  label: string;
  onPress: () => void;
  secondary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      android_ripple={useRipple(secondary ? 'accent-edge' : 'on-accent')}
      className={`min-h-target min-w-target items-center justify-center overflow-hidden rounded-full border px-5 ios:active:opacity-60 ${secondary ? 'border-accent-edge' : 'border-accent bg-accent'}`}
    >
      {/* The button's width, not its own: a label measured in the system's face and drawn in B612,
          which is wider, broke onto a line the button does not show (#167). */}
      <Text
        className={`self-stretch text-center font-language-bold text-body ${secondary ? 'text-accent-edge' : 'text-on-accent'}`}
      >
        {label}
      </Text>
    </Pressable>
  );
}
