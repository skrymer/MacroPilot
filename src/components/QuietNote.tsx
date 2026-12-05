import { SymbolView } from 'expo-symbols';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import type { Sign } from './signs';
import { useTint } from './useTint';

/**
 * A note that tells and does not warn (DESIGN.md, *Asking and telling*): on `surface-lift`, its sign
 * in `ink-mid` before its title, and what follows under them.
 */
export function QuietNote({
  sign,
  title,
  children,
}: {
  sign: Sign;
  title: ReactNode;
  children?: ReactNode;
}) {
  const tint = useTint();
  return (
    <View className="gap-grid-1 rounded-card bg-surface-lift p-grid-2">
      <View className="flex-row items-center gap-grid-1">
        <SymbolView name={sign} size={20} tintColor={tint['ink-mid']} />
        {title}
      </View>
      {children}
    </View>
  );
}
