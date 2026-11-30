import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Polyline } from 'react-native-svg';

import { budgetSpan } from '@/domain/ledger';
import type { Review } from '@/domain/review';

import { dayWords } from './DateField';
import { kcal } from './figures';
import { Text } from './Text';
import { useTint } from './useTint';

/** The line's height, in dp. */
const HEIGHT = 120;
/** Room at each end of the line for the newest point's dot, in dp. */
const INSET = 6;

/**
 * The Calorie Budget across every review, oldest first, as a step line in `ink-mid`: each budget holds
 * until the next review sets another. The newest point is in `accent-edge`; the highest and lowest
 * budgets and the first and last dates label it. A screen reader hears it as one sentence.
 */
export function BudgetChart({ reviews }: { reviews: readonly Review[] }) {
  const tint = useTint();
  const [width, setWidth] = useState(0);
  const budgets = reviews.map(({ budgetKcal }) => budgetKcal);
  const { lowestKcal, highestKcal } = budgetSpan(budgets);
  const first = reviews[0];
  const last = reviews[reviews.length - 1];
  if (first === undefined || last === undefined) return null;
  // A flat line stands in the middle rather than on an edge.
  const range = highestKcal - lowestKcal || 1;
  const x = (i: number) =>
    reviews.length === 1 ? width / 2 : INSET + (i / (reviews.length - 1)) * (width - 2 * INSET);
  const y = (budget: number) =>
    highestKcal === lowestKcal
      ? HEIGHT / 2
      : INSET + ((highestKcal - budget) / range) * (HEIGHT - 2 * INSET);
  const points = budgets
    .flatMap((budget, i) => {
      const held = budgets[i - 1];
      return held === undefined
        ? [`${x(i)},${y(budget)}`]
        : [`${x(i)},${y(held)}`, `${x(i)},${y(budget)}`];
    })
    .join(' ');
  return (
    <View
      accessible
      accessibilityLabel={
        reviews.length === 1
          ? `Budget of ${Math.round(last.budgetKcal)} calories, from 1 review`
          : `Budget over ${reviews.length} reviews, from ${Math.round(first.budgetKcal)} to ${Math.round(last.budgetKcal)} calories`
      }
      className="gap-1 px-grid-2 pb-grid-2"
    >
      <Text className="font-language text-label text-ink-mid">{kcal(highestKcal)}</Text>
      <View
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        style={{ height: HEIGHT }}
      >
        {width > 0 ? (
          <Svg width={width} height={HEIGHT}>
            <Polyline points={points} fill="none" stroke={tint['ink-mid']} strokeWidth={2} />
            <Circle
              cx={x(reviews.length - 1)}
              cy={y(last.budgetKcal)}
              r={4}
              fill={tint['accent-edge']}
            />
          </Svg>
        ) : null}
      </View>
      <Text className="font-language text-label text-ink-mid">{kcal(lowestKcal)}</Text>
      <View className="flex-row flex-wrap justify-between gap-x-grid-2">
        <Text className="font-language text-label text-ink-mid">{dayWords(first.day)}</Text>
        <Text className="font-language text-label text-ink-mid">{dayWords(last.day)}</Text>
      </View>
    </View>
  );
}
