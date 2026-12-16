import { SymbolView, type AndroidSymbol, type SFSymbol } from 'expo-symbols';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { CardSlice } from './CardSlice';
import { Text } from './Text';
import { useTint } from './useTint';

type Icon = { ios: SFSymbol; android: AndroidSymbol };

/** Each heading's icon, an SF Symbol and its Material Symbol (DESIGN.md, *Pages*). */
export const HEADING_ICON = {
  day: { ios: 'sun.max.fill', android: 'wb_sunny' },
  tomorrow: { ios: 'sunrise.fill', android: 'wb_twilight' },
  foods: { ios: 'fork.knife', android: 'restaurant' },
  tags: { ios: 'tag.fill', android: 'sell' },
  goal: { ios: 'flag.fill', android: 'flag' },
  weight: { ios: 'chart.xyaxis.line', android: 'show_chart' },
  details: { ios: 'person.fill', android: 'person' },
  reviews: { ios: 'clock.arrow.circlepath', android: 'history' },
  breakdown: { ios: 'chart.bar.fill', android: 'bar_chart' },
  common: { ios: 'leaf.fill', android: 'eco' },
} as const satisfies Record<string, Icon>;

/**
 * A section's heading, as its card's first row (DESIGN.md, *Pages*): an icon in `accent-edge`, then
 * the title, which alone is read out as the heading.
 */
export function CardHeading({ title, icon }: { title: string; icon: Icon }) {
  const tint = useTint();
  return (
    <View className="flex-row items-center gap-grid-1">
      <SymbolView name={icon} size={20} tintColor={tint['accent-edge']} />
      <Text accessibilityRole="header" className="shrink font-language-bold text-body text-ink">
        {title}
      </Text>
    </View>
  );
}

/**
 * The heading of a list's card, as the card's first slice, with what the caller sets beside it (a
 * tally); the rows below it begin no card of their own.
 */
export function ListHeading({
  title,
  icon,
  children,
}: {
  title: string;
  icon: Icon;
  children?: ReactNode;
}) {
  return (
    <CardSlice first last={false}>
      <View className="flex-row flex-wrap items-center justify-between gap-x-grid-2 px-grid-2 pb-grid-1 pt-grid-2">
        <CardHeading title={title} icon={icon} />
        {children}
      </View>
    </CardSlice>
  );
}
