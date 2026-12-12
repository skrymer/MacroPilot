import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect } from 'react-native-svg';

import type { WindowEntry } from '@/domain/adaptive';
import type { Review } from '@/domain/review';
import { intakeOn, weightTimeline, type TimelineDay } from '@/domain/timeline';
import type { WeighIn } from '@/domain/weighIn';

import { CardHeading, HEADING_ICON } from './CardHeading';
import { dayWords, monthDayWords } from './dayWords';
import { kcalOfBudget } from './entryWords';
import { kg, talliedKcal } from './figures';
import { Segments } from './Segments';
import { Text } from './Text';
import { intakePlot } from './intakePlot';
import { timelinePlot } from './timelinePlot';
import { useTint } from './useTint';
import { useWidth } from './useWidth';

/** The windows *Days shown* offers, in days ending today. */
const DAYS_SHOWN = [
  { label: '28 days', value: '28' },
  { label: '90 days', value: '90' },
] as const;

/** The chart's height, in dp. */
const HEIGHT = 180;
/** Room at each edge for a weigh-in's dot, in dp. */
const INSET = 4;
/** The budget's dashes and gaps, in dp. */
const BUDGET_DASH = '3,3';
/** The height the weight takes at the top of the chart above the bars, in dp. */
const WEIGHT_BAND = HEIGHT * 0.55;
/** The height the tallest bar rises from the chart's foot, in dp. */
const BAR_BAND = HEIGHT * 0.4;

/**
 * A day read under the chart: the day, its Weigh-in or *no weigh-in*, the trend, and its Calories
 * against the budget that held it.
 */
const readout = (
  { day, kg: weight, trend }: TimelineDay,
  intake: { calories?: number; budgetKcal?: number } | undefined,
) =>
  [
    dayWords(day),
    weight === undefined ? 'no weigh-in' : kg(weight),
    `trend ${kg(trend)}`,
    intake === undefined
      ? undefined
      : intake.calories === undefined
        ? 'not logged'
        : intake.budgetKcal === undefined
          ? talliedKcal(intake.calories)
          : kcalOfBudget(intake.calories, intake.budgetKcal),
  ]
    .filter((words) => words !== undefined)
    .join(' · ');

/** The longest window *Days shown* offers, in days. */
export const LONGEST_WINDOW_DAYS = 90;

/**
 * Progress's *Your weight*: the Weight Timeline (CONTEXT.md), from weigh-ins oldest first, drawn from
 * the second Weigh-in. The trend is a line in `accent-edge`, each weigh-in a dot in `ink-dim`; a tap
 * reads the nearest day under the chart, and today is read before one.
 */
export function WeightTimeline({
  weighIns,
  today,
  intake,
}: {
  weighIns: readonly WeighIn[];
  today: string;
  /** The entries' days and kcal, and the Weekly Reviews, for one who counts calories. */
  intake?: { entries: readonly WindowEntry[]; reviews: readonly Review[] };
}) {
  const tint = useTint();
  const [daysShown, setDaysShown] = useState<'28' | '90'>('28');
  const [width, onLayout] = useWidth();
  // The tapped day by its date, so a midnight that moves the window on still reads it.
  const [tapped, setTapped] = useState<string>();
  const days = weightTimeline(weighIns, today, Number(daysShown));
  if (days === undefined) {
    return (
      <Card>
        <Text className="font-language text-body text-ink-mid">
          Your weight over time appears here after your next weigh-in.
        </Text>
      </Card>
    );
  }
  const intakes = intake && days.map(({ day }) => intakeOn(day, intake.entries, intake.reviews));
  // The weight keeps the top of the chart, and the bars the foot.
  const plot = timelinePlot(days, {
    width,
    height: intakes ? WEIGHT_BAND : HEIGHT,
    inset: INSET,
  });
  const bars =
    intakes && intakePlot(intakes, { width, inset: INSET, foot: HEIGHT, band: BAR_BAND });
  // A day's bar in its standing's hue; before the first review, judged by none; unlogged, a tick.
  const hue = ({ calories, standing }: (typeof intakes & {})[number]) =>
    calories === undefined
      ? tint.line
      : standing === 'over budget'
        ? tint.over
        : standing === 'slightly over'
          ? tint['slightly-over']
          : standing === 'within'
            ? tint.within
            : tint['ink-mid'];
  const [first] = days;
  // Today until a tap, and once the tapped day has left the window.
  const tappedAt = days.findIndex(({ day }) => day === tapped);
  const shown = tappedAt < 0 ? days.length - 1 : tappedAt;
  const words = readout(days[shown] as TimelineDay, intakes?.[shown]);
  return (
    <Card>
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
        accessibilityLabel={`Your weight over ${days.length} days. ${words}`}
        onLayout={onLayout}
        onPress={(event) => setTapped(days[plot.nearest(event.nativeEvent.locationX)]?.day)}
        className="min-h-target min-w-target"
        style={{ height: HEIGHT }}
      >
        {width > 0 ? (
          <Svg width={width} height={HEIGHT}>
            {intakes && bars
              ? bars.bars.map(({ x, width: barWidth, top }, i) => (
                  <Rect
                    key={x}
                    x={x}
                    y={top}
                    width={barWidth}
                    height={HEIGHT - top}
                    rx={1}
                    fill={hue(intakes[i] as (typeof intakes)[number])}
                  />
                ))
              : null}
            {bars?.budget.map(({ x1, x2, y }) => (
              <Line
                key={x1}
                x1={x1}
                x2={x2}
                y1={y}
                y2={y}
                stroke={tint['ink-mid']}
                strokeWidth={1}
                strokeDasharray={BUDGET_DASH}
              />
            ))}
            {tapped === undefined ? null : (
              <Line
                x1={plot.x(shown)}
                x2={plot.x(shown)}
                y1={0}
                y2={HEIGHT}
                stroke={tint.ink}
                strokeWidth={1}
              />
            )}
            {plot.weighIns.map(({ x, y }) => (
              <Circle key={x} cx={x} cy={y} r={days.length > 40 ? 2 : 3} fill={tint['ink-dim']} />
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
        <Text className="font-language text-label text-ink-mid">{monthDayWords(first.day)}</Text>
        <Text className="font-language text-label text-ink-mid">{monthDayWords(today)}</Text>
      </View>
      <Text className="font-language text-label text-ink">{words}</Text>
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
        {intakes ? (
          <>
            <View className="flex-row items-center gap-1">
              <Svg width={16} height={10}>
                <Rect x={5} y={0} width={6} height={10} rx={1} fill={tint.within} />
              </Svg>
              <Text className="font-language text-label text-ink-mid">Calories</Text>
            </View>
            <View className="flex-row items-center gap-1">
              <Svg width={16} height={10}>
                <Line
                  x1={0}
                  x2={16}
                  y1={5}
                  y2={5}
                  stroke={tint['ink-mid']}
                  strokeWidth={1}
                  strokeDasharray={BUDGET_DASH}
                />
              </Svg>
              <Text className="font-language text-label text-ink-mid">Budget</Text>
            </View>
          </>
        ) : null}
      </View>
      {intakes ? (
        <Text className="font-language text-label text-ink-mid">
          {`${intakes.filter(({ calories }) => calories !== undefined).length} of ${days.length} days logged`}
        </Text>
      ) : null}
    </Card>
  );
}

/** The card Your weight stands in, under its heading. */
function Card({ children }: { children: ReactNode }) {
  return (
    <View className="gap-grid-1 rounded-card bg-surface p-grid-2">
      <CardHeading title="Your weight" icon={HEADING_ICON.weight} />
      {children}
    </View>
  );
}
