import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';

import { weightTimeline, type TimelineDay } from '@/domain/timeline';
import type { WeighIn } from '@/domain/weighIn';

import { CardHeading, HEADING_ICON } from './CardHeading';
import { dayWords, monthDayWords } from './dayWords';
import { kg } from './figures';
import { Segments } from './Segments';
import { Text } from './Text';
import { timelinePlot } from './timelinePlot';
import { useTint } from './useTint';

/** The windows *Days shown* offers, in days ending today. */
const DAYS_SHOWN = [
  { label: '28 days', value: '28' },
  { label: '90 days', value: '90' },
] as const;

/** The chart's height, in dp. */
const HEIGHT = 180;
/** Room at each edge for a weigh-in's dot, in dp. */
const INSET = 4;

/** A day read under the chart: the day, its Weigh-in or *no weigh-in*, and the trend. */
const readout = ({ day, kg: weight, trend }: TimelineDay) =>
  `${dayWords(day)} · ${weight === undefined ? 'no weigh-in' : kg(weight)} · trend ${kg(trend as number)}`;

/**
 * Progress's *Your weight*: the Weight Timeline (CONTEXT.md), from weigh-ins oldest first, drawn from
 * the second Weigh-in. The trend is a line in `accent-edge`, each weigh-in a dot in `ink-dim`; a tap
 * reads the nearest day under the chart, and today is read before one.
 */
export function WeightTimeline({
  weighIns,
  today,
}: {
  weighIns: readonly WeighIn[];
  today: string;
}) {
  const tint = useTint();
  const [daysShown, setDaysShown] = useState<'28' | '90'>('28');
  const [width, setWidth] = useState(0);
  const [tapped, setTapped] = useState<number>();
  const days = weightTimeline(weighIns, today, Number(daysShown));
  if (days === undefined) {
    return (
      <View className="gap-grid-1 rounded-card bg-surface p-grid-2">
        <CardHeading title="Your weight" icon={HEADING_ICON.weight} />
        <Text className="font-language text-body text-ink-mid">
          Your weight over time appears here after your next weigh-in.
        </Text>
      </View>
    );
  }
  const plot = timelinePlot(days, { width, height: HEIGHT, inset: INSET });
  const shown = days[tapped ?? days.length - 1] as TimelineDay;
  return (
    <View className="gap-grid-1 rounded-card bg-surface p-grid-2">
      <CardHeading title="Your weight" icon={HEADING_ICON.weight} />
      {(

        <>
          <Segments
            label="Days shown"
            options={DAYS_SHOWN}
            value={daysShown}
            onChange={(value) => {
              setDaysShown(value);
              setTapped(undefined);
            }}
          />
          <Text className="font-language text-label text-ink-mid">{kg(plot.heaviest)}</Text>
          <Pressable
            accessibilityRole="adjustable"
            accessibilityLabel={`Your weight over ${days.length} days. ${readout(shown)}`}
            onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
            onPress={(event) => setTapped(plot.nearest(event.nativeEvent.locationX))}
            className="min-h-target min-w-target"
            style={{ height: HEIGHT }}
          >
            {width > 0 ? (
              <Svg width={width} height={HEIGHT}>
                {tapped === undefined ? null : (
                  <Line
                    x1={INSET + (tapped * (width - 2 * INSET)) / (days.length - 1)}
                    x2={INSET + (tapped * (width - 2 * INSET)) / (days.length - 1)}
                    y1={0}
                    y2={HEIGHT}
                    stroke={tint.ink}
                    strokeWidth={1}
                  />
                )}
                {plot.weighIns.map(({ x, y }) => (
                  <Circle
                    key={x}
                    cx={x}
                    cy={y}
                    r={days.length > 40 ? 2 : 3}
                    fill={tint['ink-dim']}
                  />
                ))}
                <Polyline
                  points={plot.trend.map(({ x, y }) => `${x},${y}`).join(' ')}
                  fill="none"
                  stroke={tint['accent-edge']}
                  strokeWidth={2.5}
                />
              </Svg>
            ) : null}
          </Pressable>
          <View className="flex-row justify-between">
            <Text className="font-language text-label text-ink-mid">
              {monthDayWords((days[0] as TimelineDay).day)}
            </Text>
            <Text className="font-language text-label text-ink-mid">{monthDayWords(today)}</Text>
          </View>
          <Text className="font-language text-label text-ink">{readout(shown)}</Text>
          <View className="flex-row flex-wrap gap-x-grid-2">
            <View className="flex-row items-center gap-1">
              <Svg width={16} height={10}>
                <Line x1={0} x2={16} y1={5} y2={5} stroke={tint['accent-edge']} strokeWidth={3} />
              </Svg>
              <Text className="font-language text-label text-ink-mid">Trend</Text>
            </View>
            <View className="flex-row items-center gap-1">
              <Svg width={16} height={10}>
                <Circle cx={8} cy={5} r={3} fill={tint['ink-dim']} />
              </Svg>
              <Text className="font-language text-label text-ink-mid">Weigh-ins</Text>
            </View>
          </View>
        </>
      )}
    </View>
  );
}
