import { View } from 'react-native';

import { whole } from './figures';

/**
 * Trim's bar: a track in `line` filled as far as `percent`, 0 to 100, unrounded, and heard as a
 * progress bar at its whole percent.
 */
export function Bar({
  percent,
  fill,
  label,
}: {
  percent: number;
  /** `within` for the way to a goal; `ink` where the bar judges nothing. */
  fill: 'bg-within' | 'bg-ink';
  label?: string;
}) {
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: whole(percent) }}
      className="h-grid-1 overflow-hidden rounded-full bg-line"
    >
      <View className={`h-full rounded-full ${fill}`} style={{ width: `${percent}%` }} />
    </View>
  );
}
