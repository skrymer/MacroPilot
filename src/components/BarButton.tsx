import { SymbolView, type AndroidSymbol, type SFSymbol } from 'expo-symbols';
import { Pressable, type ColorValue } from 'react-native';

import { useRipple } from './useRipple';

type Sign = { ios: SFSymbol; android: AndroidSymbol };

/** Today's +, which opens Log. */
export const LOG_SIGN: Sign = { ios: 'plus', android: 'add' };
/** Foods' tag, which opens Manage tags. */
export const TAG_SIGN: Sign = { ios: 'tag', android: 'sell' };
/** A form's X, which cancels it. */
export const CANCEL_SIGN: Sign = { ios: 'xmark', android: 'close' };

/**
 * A sign in Material's top app bar on Android, heard by its label: a form's close X, Today's +. iOS
 * draws its own round glass buttons from the header's items (`barButton`). Its ink is the bar's,
 * which the bar hands to what it draws.
 */
export function BarButton({
  label,
  sign,
  onPress,
  tint,
}: {
  label: string;
  sign: Sign;
  onPress: () => void;
  tint?: ColorValue;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      android_ripple={useRipple('ink')}
      className="min-h-target min-w-target items-center justify-center"
    >
      <SymbolView name={sign} size={24} tintColor={tint} />
    </Pressable>
  );
}

/**
 * A button on one side of the system's bar, as header options: on iOS the system's own round glass
 * button, since a button of ours is wrapped in a glass pill that does not fit it; on Android a
 * `BarButton`. Both are heard by `label` and take the bar's ink.
 */
export function barButton(
  side: 'left' | 'right',
  { label, sign, onPress }: { label: string; sign: Sign; onPress: () => void },
) {
  const android = ({ tintColor }: { tintColor?: ColorValue }) => (
    <BarButton label={label} sign={sign} onPress={onPress} tint={tintColor} />
  );
  const ios = ({ tintColor }: { tintColor?: ColorValue }) => [
    {
      type: 'button' as const,
      label,
      icon: { type: 'sfSymbol' as const, name: sign.ios },
      onPress,
      tintColor,
    },
  ];
  return side === 'left'
    ? { headerLeft: android, unstable_headerLeftItems: ios }
    : { headerRight: android, unstable_headerRightItems: ios };
}
