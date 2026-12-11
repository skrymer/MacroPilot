import { SymbolView } from 'expo-symbols';
import { Pressable } from 'react-native';

import { deleteAction } from './deleteAction';
import { NameAndDetail } from './NameAndDetail';
import { CHEVRONS } from './ShowAll';
import { useRipple } from './useRipple';
import { useTint } from './useTint';

/**
 * A row that opens a page of its own: its name over what the page holds, and a chevron, read out as
 * one thing; a screen reader's *Delete* where it can be deleted, in place of the swipe it cannot make
 * (DESIGN.md, *Lists and rows*).
 */
export function PageRow({
  name,
  detail,
  onPress,
  onDelete,
}: {
  name: string;
  detail: string;
  onPress: () => void;
  onDelete?: () => void;
}) {
  const tint = useTint();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${detail}`}
      {...deleteAction(onDelete)}
      onPress={onPress}
      android_ripple={useRipple('ink')}
      className="min-h-two-line min-w-target flex-row items-center gap-x-grid-2 px-grid-2 py-3 ios:active:opacity-60"
    >
      <NameAndDetail name={name} detail={detail} />
      <SymbolView name={CHEVRONS.right} size={16} tintColor={tint['ink-mid']} />
    </Pressable>
  );
}
