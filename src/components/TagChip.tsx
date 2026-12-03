import { SymbolView } from 'expo-symbols';
import { Pressable } from 'react-native';

import { CHOSEN_SIGN } from './signs';
import { Text } from './Text';
import { useRipple } from './useRipple';
import { useTint } from './useTint';

/**
 * A Tag that is on or off: on, filled in `accent` with a tick and its name in `on-accent`; off,
 * outlined in `edge` with its name in `ink`; with the platform's press (DESIGN.md, *Forms*). Add
 * food's Tags field and Log's chips share it, so that they look alike.
 */
export function TagChip({
  name,
  on,
  onPress,
  role = 'checkbox',
}: {
  name: string;
  on: boolean;
  onPress: () => void;
  /** A radio where one of a group is chosen at a time, as on Log. */
  role?: 'checkbox' | 'radio';
}) {
  const tint = useTint();
  const ripple = useRipple(on ? 'on-accent' : 'ink');
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityState={{ checked: on }}
      accessibilityLabel={name}
      onPress={onPress}
      android_ripple={ripple}
      className={`min-h-target min-w-target flex-row items-center gap-1 overflow-hidden rounded-full px-3 ios:active:opacity-60 ${
        on ? 'bg-accent' : 'border border-edge'
      }`}
    >
      {on ? <SymbolView name={CHOSEN_SIGN} size={14} tintColor={tint['on-accent']} /> : null}
      <Text className={`font-language text-label ${on ? 'text-on-accent' : 'text-ink'}`}>
        {name}
      </Text>
    </Pressable>
  );
}
