import { SymbolView } from 'expo-symbols';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { CHEVRONS } from './ShowAll';
import { useRipple } from './useRipple';
import { useTint } from './useTint';

/**
 * A row of one line that opens in place to say more, and closes again: a chevron says which it will
 * do (DESIGN.md, *Lists and rows*). `opened` is read as part of the row; `below` stands under its
 * button, for what has controls of its own or is too long to be the row's name.
 */
export function OpeningRow({
  children,
  opened,
  below,
}: {
  children: ReactNode;
  opened?: ReactNode;
  below?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const tint = useTint();
  return (
    // One child to its parent, open or closed: a parent's gap would otherwise part the row from what
    // stands below it.
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        android_ripple={useRipple('ink')}
        className="min-h-target min-w-target gap-1 px-grid-2 py-grid-1 ios:active:opacity-60"
      >
        <View className="flex-row items-center gap-grid-1">
          <View className="flex-1">{children}</View>
          <SymbolView name={CHEVRONS[open ? 'up' : 'down']} size={14} tintColor={tint['ink-mid']} />
        </View>
        {open ? opened : null}
      </Pressable>
      {open ? below : null}
    </View>
  );
}
