import { View } from 'react-native';
import Svg from 'react-native-svg';

import { Arc } from './DayRing';
import { useTint } from './useTint';

/**
 * A Goal's one arc in `within` over its track, `share` of the way round, as the day ring's arcs are
 * drawn: none at 0 (DESIGN.md, *Signature: the rings*).
 */
export function GoalRing({ share, size }: { share: number; size: number }) {
  const tint = useTint();
  const width = 6;
  return (
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Svg width={size} height={size}>
        <Arc
          radius={size / 2 - width / 2 - 1}
          width={width}
          share={share}
          stroke={tint.within}
          track={tint.line}
          centre={size / 2}
        />
      </Svg>
    </View>
  );
}
