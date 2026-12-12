import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect } from 'react-native-svg';

import type { WindowEntry } from '@/domain/adaptive';
import type { Goal } from '@/domain/goal';
import type { Review } from '@/domain/review';
import {
  caloriesOver,
  LONGEST_TIMELINE_DAYS,
  weightTimeline,
  type DayCalories,
  type TimelineDay,
} from '@/domain/timeline';
import type { WeighIn } from '@/domain/weighIn';

import { CardHeading, HEADING_ICON } from './CardHeading';
import { dayWords, monthDayWords } from './dayWords';
import { heldCaloriesWords } from './entryWords';
import { kg } from './figures';
import { Segments } from './Segments';
import { Text } from './Text';
import { barHue, intakePlot } from './intakePlot';
import { timelinePlot } from './timelinePlot';
import { useTint } from './useTint';
import { useWidth } from './useWidth';

/**
 * The windows *Days shown* offers, in days ending today: the longest is the domain's, so the Calories
 * Progress reads always reach back as far as the chart draws.
 */
const DAYS_SHOWN = [
  { label: '28 days', value: '28' },
  { label: `${LONGEST_TIMELINE_DAYS} days`, value: `${LONGEST_TIMELINE_DAYS}` },
] as const;

/** The chart's height, in dp. */
const HEIGHT = 180;
/** Room at each edge for a weigh-in's dot, in dp. */
const INSET = 4;
/** The budget's dashes and gaps, in dp. */
const BUDGET_DASH = '3,3';
/** The plan's dashes and gaps, in dp: longer than the budget's, so the two are told apart. */
const PLAN_DASH = '6,4';
/** The height the weight takes at the top of the chart above the bars, in dp. */
const WEIGHT_BAND = HEIGHT * 0.55;
/** The height the tallest bar rises from the chart's foot, in dp. */
const BAR_BAND = HEIGHT * 0.4;

/**
 * A day's Calories as the readout says them, with *about* for estimates alone: against its budget,
 * alone before the first review.
 */
function caloriesWords({ calories, budgetKcal, estimated }: DayCalories) {
  if (calories === undefined) return 'not logged';
  return heldCaloriesWords(calories, estimated === true, budgetKcal);
}

/**
 * A day read under the chart: the day, its Weigh-in or *no weigh-in*, the trend, its Calories
 * against the budget that held it, and its Planned Weight.
 */
const readout = (
  { day, kg: weight, trend, plan }: TimelineDay,
  calories: DayCalories | undefined,
) =>
  [
    dayWords(day),
    weight === undefined ? 'no weigh-in' : kg(weight),
    `trend ${kg(trend)}`,
    ...(calories ? [caloriesWords(calories)] : []),
    ...(plan === undefined ? [] : [`plan ${kg(plan)}`]),
  ].join(' · ');

/**
 * Progress's *Your weight*: the Weight Timeline (CONTEXT.md), from weigh-ins oldest first, drawn from
 * the second Weigh-in. The trend is a line in `accent-edge`, each weigh-in a dot in `ink-dim`; a tap
 * reads the nearest day under the chart, and today is read before one.
 */
export function WeightTimeline({
  weighIns,
  today,
  intake,
  goal,
}: {
  weighIns: readonly WeighIn[];
  today: string;
  /** The running Goal, whose Planned Weight the chart reads. */
  goal?: Goal;
  /** The entries' days and kcal, and the Weekly Reviews, for one who counts calories. */
  intake?: { entries: readonly WindowEntry[]; reviews: readonly Review[] };
}) {
  const tint = useTint();
  const [daysShown, setDaysShown] = useState<(typeof DAYS_SHOWN)[number]['value']>('28');
  const [width, onLayout] = useWidth();
  // The tapped day by its date, so a midnight that moves the window on still reads it.
  const [tapped, setTapped] = useState<string>();
  const days = weightTimeline(weighIns, today, Number(daysShown), goal);
  if (days === undefined) {
    return (
      <Card>
        <Text className="font-language text-body text-ink-mid">
          Your weight over time appears here after your next weigh-in.
        </Text>
      </Card>
    );
  }
  const counted =
    intake &&
    caloriesOver(
      days.map(({ day }) => day),
      intake.entries,
      intake.reviews,
    );
  const intakes = counted?.days;
  // The weight keeps the top of the chart, and the bars the foot.
  const plot = timelinePlot(days, {
    width,
    height: intakes ? WEIGHT_BAND : HEIGHT,
    inset: INSET,
  });
  const bars =
    intakes && intakePlot(intakes, { width, inset: INSET, foot: HEIGHT, band: BAR_BAND });
  const budgetStroke = {
    stroke: tint['ink-mid'],
    strokeWidth: 1,
    strokeDasharray: BUDGET_DASH,
  };
  const planStroke = {
    stroke: tint['ink-mid'],
    strokeWidth: 1.5,
    strokeDasharray: PLAN_DASH,
  };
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
            {bars?.bars.map(({ x, width: barWidth, top, day }) => (
              <Rect
                key={x}
                x={x}
                y={top}
                width={barWidth}
                height={HEIGHT - top}
                rx={1}
                fill={tint[barHue(day)]}
              />
            ))}
            {bars?.budget.map(({ x1, x2, y }) => (
              <Line key={x1} x1={x1} x2={x2} y1={y} y2={y} {...budgetStroke} />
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
            <Polyline points={svgPoints(plot.plan)} fill="none" {...planStroke} />
            <Polyline
              points={svgPoints(plot.trend)}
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
        <KeyItem label="Trend">
          <KeyLine stroke={tint['accent-edge']} strokeWidth={3} />
        </KeyItem>
        <KeyItem label="Weigh-ins">
          <Circle cx={8} cy={5} r={3} fill={tint['ink-dim']} />
        </KeyItem>
        {intakes ? (
          <>
            <KeyItem label="Calories">
              <Rect x={5} y={0} width={6} height={10} rx={1} fill={tint.within} />
            </KeyItem>
            <KeyItem label="Budget">
              <KeyLine {...budgetStroke} />
            </KeyItem>
          </>
        ) : null}
        {days.some(({ plan }) => plan !== undefined) ? (
          <KeyItem label="Plan">
            <KeyLine {...planStroke} />
          </KeyItem>
        ) : null}
      </View>
      {counted ? (
        <Text className="font-language text-label text-ink-mid">
          {`${counted.loggedDays} of ${days.length} days logged`}
        </Text>
      ) : null}
    </Card>
  );
}

/** A line's points as SVG writes them, `x,y` a point. */
const svgPoints = (points: readonly { x: number; y: number }[]) =>
  points.map(({ x, y }) => `${x},${y}`).join(' ');

/** A line across the key's swatch, in the stroke of the line it names. */
function KeyLine(stroke: { stroke: string; strokeWidth: number; strokeDasharray?: string }) {
  return <Line x1={0} x2={16} y1={5} y2={5} {...stroke} />;
}

/** One mark of the chart's key, drawn in a 16 by 10 dp swatch, beside its name. */
function KeyItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View className="flex-row items-center gap-1">
      <Svg width={16} height={10}>
        {children}
      </Svg>
      <Text className="font-language text-label text-ink-mid">{label}</Text>
    </View>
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
