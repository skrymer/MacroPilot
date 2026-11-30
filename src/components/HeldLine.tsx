import type { HeldReason } from '@/domain/adaptive';

import { heldLine } from './heldWords';
import { Text } from './Text';

/** The quiet line under Today's verdict while the budget is held (DESIGN.md, *Asking and telling*). */
export function HeldLine({ reason }: { reason: HeldReason }) {
  return (
    <Text className="mt-grid-1 text-center font-language text-label text-ink-mid">
      {heldLine(reason)}
    </Text>
  );
}
