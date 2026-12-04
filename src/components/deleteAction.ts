/**
 * A screen reader's *Delete* among a row's actions, in place of the swipe it cannot make; none when
 * the row cannot be deleted.
 */
export function deleteAction(onDelete: (() => void) | undefined) {
  return {
    accessibilityActions: onDelete ? [{ name: 'delete', label: 'Delete' }] : undefined,
    onAccessibilityAction: ({ nativeEvent }: { nativeEvent: { actionName: string } }) => {
      if (nativeEvent.actionName === 'delete') onDelete?.();
    },
  };
}
