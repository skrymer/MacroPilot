import { View } from 'react-native';

import type { GoalProgress } from '@/domain/progress';

import { CardHeading, HEADING_ICON } from './CardHeading';
import { dateWords } from './DateField';
import { FIGURE_SET } from './figureSet';
import { kg, kgAWeek } from './figures';
import { PACE_WORDS } from './paceWords';
import { Text } from './Text';

/** A stop on the way from the start to the target, its label over its weight. */
function Stop({ label, weight }: { label: string; weight: number }) {
  return (
    <View className="flex-1 items-center">
      <Text className="font-language text-label text-ink-mid">{label}</Text>
      <Text className={`text-body ${FIGURE_SET.weighed}`}>{kg(weight)}</Text>
    </View>
  );
}

/**
 * Progress's Goal card: the percent of the way, start, now and target on the Trend Weight, then the
 * planned finish and the observed one, or the wait for it (PRD #218, *Progress*).
 */
export function GoalCard({
  progress,
  startKg,
  nowKg,
  targetKg,
  rateKgPerWeek,
}: {
  progress: GoalProgress;
  startKg: number;
  nowKg: number;
  targetKg: number;
  rateKgPerWeek: number;
}) {
  return (
    <View className="gap-grid-1 rounded-card bg-surface p-grid-2">
      <View className="flex-row flex-wrap items-center justify-between gap-x-grid-2">
        <CardHeading title="Goal" icon={HEADING_ICON.goal} />
        {/* A quiet outlined pill, as the basis's: a pace is told, not judged in a hue. */}
        {progress.pace ? (
          <View className="rounded-full border border-edge px-2">
            <Text className="font-language text-label text-ink-mid">
              {PACE_WORDS[progress.pace]}
            </Text>
          </View>
        ) : null}
      </View>
      <Text className={`text-figure ${FIGURE_SET.weighed}`}>
        {`${Math.round(progress.percent)}%`}
      </Text>
      {/* The way from the start to the target, filled in `within` as far as the trend has come. */}
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel="Goal completion"
        accessibilityValue={{ min: 0, max: 100, now: Math.round(progress.percent) }}
        className="h-2 overflow-hidden rounded-full bg-line"
      >
        <View className="h-full rounded-full bg-within" style={{ width: `${progress.percent}%` }} />
      </View>
      <View className="flex-row gap-grid-1 pt-grid-1">
        <Stop label="Start" weight={startKg} />
        <Stop label="Now" weight={nowKg} />
        <Stop label="Target" weight={targetKg} />
      </View>
      <Text className="text-center font-language text-label text-ink-mid">
        Tracked on your smoothed trend weight
      </Text>
      <View className="flex-row gap-grid-2 pt-grid-1">
        <View className="flex-1 border-t border-line pt-grid-1">
          <Text className="font-language text-label text-ink-mid">Planned finish</Text>
          <Text className="font-language text-body text-ink">
            {dateWords(progress.plannedFinish)}
          </Text>
          <Text className="font-language text-label text-ink-mid">{kgAWeek(rateKgPerWeek)}</Text>
        </View>
        <View className="flex-1 border-t border-line pt-grid-1">
          <Text className="font-language text-label text-ink-mid">Observed finish</Text>
          {progress.observedRate === undefined ? (
            <Text className="font-language text-label text-ink-mid">
              Pace available after 2 weeks of readings
            </Text>
          ) : (
            <>
              {/* A trend that is not falling reaches no target: words, never a dash. */}
              <Text className="font-language text-body text-ink">
                {progress.observedFinish ? dateWords(progress.observedFinish) : 'None at this pace'}
              </Text>
              <Text className="font-language text-label text-ink-mid">
                {kgAWeek(progress.observedRate)}
              </Text>
            </>
          )}
        </View>
      </View>
    </View>
  );
}
