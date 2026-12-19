import { View } from 'react-native';

import { HEADING_ICON, ListHeading } from '@/components/CardHeading';
import { CardSlice } from '@/components/CardSlice';
import { FoodRow } from '@/components/FoodRow';
import { Hairline } from '@/components/Hairline';
import type { CommonFood } from '@/domain/commonFood';

/**
 * Log's Common foods, in a card of their own below the user's Foods (DESIGN.md, *Lists and rows*).
 * The card's surface stands behind its slices: laid out at fractional heights, they left a pixel of
 * ground between two of them, which a FlatList's rows do not.
 */
export function CommonFoodsCard({
  title = 'Common foods',
  foods,
  onPick,
  verb,
}: {
  /** The card's heading: *Common foods* below Log's Foods. */
  title?: string;
  foods: readonly CommonFood[];
  /** What pressing one does, by its AFCD key. */
  onPick: (key: string) => void;
  verb?: string;
}) {
  return (
    <View className="rounded-card bg-surface">
      <ListHeading title={title} icon={HEADING_ICON.common} />
      {foods.map((food, index) => (
        <CardSlice key={food.key} first={false} last={index === foods.length - 1}>
          {index > 0 ? <Hairline /> : null}
          <FoodRow food={food} onLog={() => onPick(food.key)} verb={verb} />
        </CardSlice>
      ))}
    </View>
  );
}
