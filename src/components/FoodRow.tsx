import type { Food } from '@/domain/food';
import { shownName } from '@/domain/shownName';

import { per100gWords } from './per100gWords';
import { Row } from './Row';

/** A food and its figures per 100 g, and the way to log it where `onLog` is given. */
export function FoodRow({
  food: { name, macros },
  onLog,
  onDelete,
}: {
  food: Food;
  onLog?: () => void;
  /** A screen reader's *Delete*, in place of the swipe it cannot make. */
  onDelete?: () => void;
}) {
  const shown = shownName(name);
  const words = per100gWords(macros);
  const spoken = `${shown}, ${words.spoken}`;
  return (
    <Row
      name={shown}
      detail={words.detail}
      figure={words.figure}
      spoken={onLog ? `Log ${spoken}` : spoken}
      onPress={onLog}
      onDelete={onDelete}
    />
  );
}
