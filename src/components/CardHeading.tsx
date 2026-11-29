import { SymbolView, type AndroidSymbol, type SFSymbol } from 'expo-symbols';
import { View } from 'react-native';

import { Text } from './Text';
import { useTint } from './useTint';

/**
 * A section's heading, as its card's first row (DESIGN.md, *Pages*): an icon in `accent-edge`, then
 * the title, which alone is read out as the heading.
 */
export function CardHeading({
  title,
  icon,
}: {
  title: string;
  icon: { ios: SFSymbol; android: AndroidSymbol };
}) {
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
