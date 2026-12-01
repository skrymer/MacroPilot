import { SymbolView } from 'expo-symbols';

import type { Drift } from '@/domain/progress';

import { HEADING_ICON } from './CardHeading';
import { DayCardRow } from './DayCardRow';
import { DRIFT_WORDS } from './driftWords';
import { kg, spokenKg } from './figures';
import { useTint } from './useTint';

/**
 * The day card's last row in Maintenance Mode, under the weight: the Goal's sign, the Trend Weight
 * held, and its Drift's line, told and never acted on, opening Progress (the `today-goal`
 * prototype's verdict C).
 */
export function MaintainingRow({
  trendKg,
  drift,
  onPress,
}: {
  trendKg: number;
  drift: Drift;
  onPress: () => void;
}) {
  const tint = useTint();
  const { name, line } = DRIFT_WORDS[drift];
  return (
    <DayCardRow
      sign={<SymbolView name={HEADING_ICON.goal} size={24} tintColor={tint['accent-edge']} />}
      first={`Maintaining · ${kg(trendKg)}`}
      second={line}
      spoken={`Maintaining, ${spokenKg(trendKg)}, ${name.toLowerCase()}. ${line}`}
      onPress={onPress}
    />
  );
}
