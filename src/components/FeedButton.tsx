import { SymbolView, type AndroidSymbol, type SFSymbol } from 'expo-symbols';
import { Pressable } from 'react-native';

import TOKENS from '../../design-tokens';

type Sign = { ios: SFSymbol; android: AndroidSymbol };

/** The scanner page's close. */
export const CLOSE_SIGN: Sign = { ios: 'xmark', android: 'close' };
/** The scanner page's torch, off and on. */
export const TORCH_OFF: Sign = { ios: 'flashlight.off.fill', android: 'flashlight_off' };
export const TORCH_ON: Sign = { ios: 'flashlight.on.fill', android: 'flashlight_on' };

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
      className="min-h-target min-w-target items-center justify-center rounded-full bg-ground/60 ios:active:opacity-60"
    >
      <SymbolView name={sign} size={22} tintColor={TOKENS.dark.ink} />
    </Pressable>
  );
}
