import { SymbolView, type AndroidSymbol, type SFSymbol } from 'expo-symbols';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { BarButton, CANCEL_SIGN } from './BarButton';
import { Button } from './Button';
import { Text } from './Text';
import { useTint } from './useTint';

/**
 * A card above Today's day card that tells something of the day's targets (DESIGN.md, *Asking and
 * telling*): on `surface`, a sign in `ink-mid`, neither a fault nor a standing, the title in bold `ink`,
 * its lines in `ink-mid`, centred, and its way on as a secondary button; closable where `onClose` is
 * given, by an X at its top right heard as *Close*.
 */
export function TellingCard({
  sign,
  title,
  children,
  action,
  onAction,
  then,
  onClose,
}: {
  sign: { ios: SFSymbol; android: AndroidSymbol };
  title: string;
  children: ReactNode;
  action: string;
  onAction: () => void;
  /** A second way on, under the first. */
  then?: { label: string; onPress: () => void };
  onClose?: () => void;
}) {
  const tint = useTint();
  return (
    <View className="items-center gap-grid-1 rounded-card bg-surface p-grid-2">
      {onClose ? (
        <View className="self-end">
          <BarButton label="Close" sign={CANCEL_SIGN} onPress={onClose} tint={tint['ink-mid']} />
        </View>
      ) : null}
      <SymbolView name={sign} size={32} tintColor={tint['ink-mid']} />
      <Text className="text-center font-language-bold text-body text-ink">{title}</Text>
      {children}
      <Button label={action} onPress={onAction} secondary />
      {then ? <Button label={then.label} onPress={then.onPress} secondary /> : null}
    </View>
  );
}

/** One of a telling card's lines. */
export function TellingLine({ children }: { children: string }) {
  return <Text className="text-center font-language text-label text-ink-mid">{children}</Text>;
}
