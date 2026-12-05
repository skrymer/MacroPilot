import { SymbolView } from 'expo-symbols';
import { Pressable } from 'react-native';

import TOKENS from '../../design-tokens';

import type { Sign } from './signs';

/**
 * A round control over the camera's feed, heard by its label: its sign in `ink` on a translucent
 * `ground`. The page stands in the dark appearance whatever the phone's, so its tint is the dark one.
 */
export function FeedButton({
  label,
  sign,
  selected,
  onPress,
}: {
  label: string;
  sign: Sign;
  /** Given, it is a switch, on or off. */
  selected?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole={selected === undefined ? 'button' : 'switch'}
      accessibilityLabel={label}
      accessibilityState={selected === undefined ? undefined : { checked: selected }}
      onPress={onPress}
      className={`min-h-target min-w-target items-center justify-center rounded-full ios:active:opacity-60 ${selected ? 'bg-accent' : 'bg-ground/60'}`}
    >
      <SymbolView
        name={sign}
        size={22}
        tintColor={selected ? TOKENS.dark['on-accent'] : TOKENS.dark.ink}
      />
    </Pressable>
  );
}
