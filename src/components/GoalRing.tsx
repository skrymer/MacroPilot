import { View } from 'react-native';
import Svg from 'react-native-svg';

import { Arc } from './DayRing';
import { goalArc } from './goalArc';
import { useTint } from './useTint';

/**
 * A Goal's one arc in `within` over its track, at `percent` of the way, as the day ring's arcs are
 * drawn: none at 0 (DESIGN.md, *Signature: the rings*).
 */
export function GoalRing({ percent, size }: { percent: number; size: number }) {
  const tint = useTint();
  const { share, width, radius, centre } = goalArc(percent, size);
  return (
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Svg width={size} height={size}>
        <Arc
          radius={radius}
          width={width}
          share={share}
          stroke={tint.within}
          track={tint.line}
          centre={centre}
        />
      </Svg>
    </View>
  );
}
