import { SymbolView } from 'expo-symbols';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { useRipple } from './useRipple';
import { useTint } from './useTint';

const CHEVRONS = {
  closed: { ios: 'chevron.down', android: 'expand_more' },
  open: { ios: 'chevron.up', android: 'expand_less' },
} as const;

/**
 * A row of one line that opens in place to say more, and closes again: a chevron says which it will
 * do (DESIGN.md, *Lists and rows*).
 */
export function OpeningRow({ children, opened }: { children: ReactNode; opened: ReactNode }) {
  const [open, setOpen] = useState(false);
  const tint = useTint();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      onPress={() => setOpen(!open)}
      android_ripple={useRipple('ink')}
      className="min-h-target min-w-target gap-1 px-grid-2 py-grid-1 ios:active:opacity-60"
    >
      <View className="flex-row items-center gap-grid-1">
        <View className="flex-1">{children}</View>
        <SymbolView
          name={CHEVRONS[open ? 'open' : 'closed']}
          size={14}
          tintColor={tint['ink-mid']}
        />
      </View>
      {open ? opened : null}
    </Pressable>
  );
}
