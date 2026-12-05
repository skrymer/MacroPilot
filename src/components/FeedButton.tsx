import { SymbolView, type AndroidSymbol, type SFSymbol } from 'expo-symbols';
import { Pressable } from 'react-native';

import TOKENS from '../../design-tokens';

type Sign = { ios: SFSymbol; android: AndroidSymbol };

/** The scanner page's close. */
export const CLOSE_SIGN: Sign = { ios: 'xmark', android: 'close' };

/**
 * A round control over the camera's feed, heard by its label: its sign in `ink` on a translucent
 * `ground`. The page stands in the dark appearance whatever the phone's, so its tint is the dark one.
 */
export function FeedButton({
  label,
  sign,
  onPress,
}: {
  label: string;
  sign: Sign;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="min-h-target min-w-target items-center justify-center rounded-full bg-ground/60 ios:active:opacity-60"
    >
      <SymbolView name={sign} size={22} tintColor={TOKENS.dark.ink} />
    </Pressable>
  );
}
