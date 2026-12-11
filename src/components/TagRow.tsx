import { foodCount } from './foodCount';
import { PageRow } from './PageRow';

/**
 * A Tag on Manage tags: its name over how many foods carry it, and a chevron, pressed to rename it; a
 * screen reader's *Delete* in place of the swipe it cannot make (DESIGN.md, *Lists and rows*).
 */
export function TagRow({
  name,
  foods,
  onPress,
  onDelete,
}: {
  name: string;
  foods: number;
  onPress: () => void;
  onDelete: () => void;
}) {
  return <PageRow name={name} detail={foodCount(foods)} onPress={onPress} onDelete={onDelete} />;
}
