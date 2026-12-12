import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Svg, { Circle, Line, Path, Polyline, Rect } from 'react-native-svg';

import { CardHeading, HEADING_ICON } from '@/components/CardHeading';
import { monthDayWords, dayWords } from '@/components/dayWords';
import { FIGURE_SET } from '@/components/figureSet';
import {
  grams,
  kcal,
  kg,
  percent,
  talliedKcal,
  toATenth,
  whole,
  wholeDown,
} from '@/components/figures';
import { Hairline } from '@/components/Hairline';
import { Pill } from '@/components/Pill';
import { Row } from '@/components/Row';
import { Segments } from '@/components/Segments';
import { ShowAll } from '@/components/ShowAll';
import { Text } from '@/components/Text';
import { TextAction } from '@/components/TextAction';
import { useRipple } from '@/components/useRipple';
import { useTint } from '@/components/useTint';
import { totalsOf } from '@/domain/dailyLog';
import { daysAfter, daysBefore, daysBetween } from '@/domain/day';
import { dayVerdict } from '@/domain/verdict';

// PROTOTYPE (throwaway): the look-back on Progress. Fake data; nothing is stored, no clock is read.

const TODAY = '2026-12-10';
const TOMORROW = daysAfter(TODAY, 1);
/** The first weigh-in: 120 days of history. */
const FIRST = daysBefore(TODAY, 119);
const GOAL = { setOn: '2026-10-01', startKg: 91.2, rateKgPerWeek: 0.5, targetKg: 82 };

// ---------- Fake history ----------

type Eaten = { name: string; detail: string; kcal: number; protein?: number; estimated?: boolean };

const FOOD = {
  oats: { name: 'Porridge oats', detail: grams(60), kcal: 228, protein: 8 },
  milk: { name: 'Skim milk', detail: grams(250), kcal: 88, protein: 9 },
  banana: { name: 'Banana', detail: grams(120), kcal: 107, protein: 1.3 },
  yoghurt: { name: 'Greek yoghurt', detail: grams(200), kcal: 146, protein: 20 },
  shake: { name: 'Whey protein', detail: grams(35), kcal: 135, protein: 27 },
  chicken: { name: 'Chicken breast', detail: grams(250), kcal: 275, protein: 58 },
  rice: { name: 'Basmati rice, cooked', detail: grams(220), kcal: 286, protein: 6 },
  broccoli: { name: 'Broccoli', detail: grams(150), kcal: 51, protein: 4 },
  chilli: { name: 'Chilli con carne', detail: grams(450), kcal: 495, protein: 41 },
  sourdough: { name: 'Sourdough', detail: grams(90), kcal: 234, protein: 8 },
  pb: { name: 'Peanut butter', detail: grams(25), kcal: 158, protein: 6 },
  salmon: { name: 'Salmon fillet', detail: grams(180), kcal: 374, protein: 37 },
  cheddar: { name: 'Cheddar', detail: grams(40), kcal: 161, protein: 10 },
  apple: { name: 'Apple', detail: grams(180), kcal: 94, protein: 0.5 },
  pub: { name: 'Pub lunch', detail: 'Estimate', kcal: 950, estimated: true },
  flatWhite: { name: 'Flat white', detail: 'Estimate', kcal: 120, protein: 7, estimated: true },
  cake: { name: 'Birthday cake', detail: 'Estimate', kcal: 450, estimated: true },
} satisfies Record<string, Eaten>;

const F = FOOD;
const MENUS: readonly (readonly Eaten[])[] = [
  [F.oats, F.milk, F.banana, F.chicken, F.rice, F.broccoli, F.yoghurt, F.shake, F.pb],
  [F.sourdough, F.pb, F.flatWhite, F.chilli, F.rice, F.apple, F.yoghurt, F.shake],
  [F.oats, F.milk, F.pub, F.salmon, F.broccoli, F.cake, F.flatWhite],
  [F.sourdough, F.cheddar, F.chilli, F.rice, F.banana, F.yoghurt, F.shake, F.pb, F.apple],
  [F.oats, F.milk, F.yoghurt, F.salmon, F.rice, F.broccoli, F.shake, F.apple],
];
/** Which menu a day ate, by its index from the first day; `-1` is a day nothing was logged. */
const PATTERN = [0, 1, 0, 3, 1, 4, 2, 0, -1, 1, 4, 3, 0, -1];

const indexOf = (day: string) => daysBetween(FIRST, day);
const eatenOn = (day: string, counting: boolean): readonly Eaten[] => {
  if (!counting || day > TOMORROW) return [];
  if (day === TOMORROW) return [F.oats, F.milk, F.chilli];
  if (day === TODAY) return [F.oats, F.milk, F.banana, F.flatWhite];
  const menu = PATTERN[indexOf(day) % PATTERN.length]!;
  return menu < 0 ? [] : MENUS[menu]!;
};

/** The weight that morning, falling a little faster than the plan at first, then stalling. */
const kgOn = (day: string) => {
  const i = indexOf(day);
  const noise = (Math.sin(i * 1.7) + Math.sin(i * 0.43)) * 0.35;
  return 93.1 - 0.075 * i + (i > 95 ? (i - 95) * 0.05 : 0) + noise;
};
/** Days without a weigh-in: every fourth, and a week away in November. */
const weighed = (day: string) => {
  const i = indexOf(day);
  return i % 4 !== 2 && !(day >= '2026-11-05' && day <= '2026-11-11');
};

const budgetOn = (day: string) => (day < '2026-10-01' ? 2650 : day < '2026-11-19' ? 2050 : 1950);
const floorOn = (day: string) => (day < '2026-11-19' ? 180 : 174);

type Day = {
  day: string;
  kg?: number;
  trend?: number;
  calories?: number;
  budget: number;
  plan?: number;
};

/** Every day from the first weigh-in to today, the trend carried across days without one. */
function history(counting: boolean, one: boolean): Day[] {
  const days: Day[] = [];
  let trend: number | undefined;
  let last: string | undefined;
  for (let day = one ? TODAY : FIRST; day <= TODAY; day = daysAfter(day, 1)) {
    const reading = one || weighed(day) ? toATenth(kgOn(day)) : undefined;
    if (reading !== undefined) {
      trend =
        trend === undefined || last === undefined
          ? reading
          : reading + (trend - reading) * 0.9 ** daysBetween(last, day);
      last = day;
    }
    const eaten = eatenOn(day, counting);
    const plan =
      day >= GOAL.setOn
        ? Math.max(
            GOAL.startKg - (GOAL.rateKgPerWeek * daysBetween(GOAL.setOn, day)) / 7,
            GOAL.targetKg,
          )
        : undefined;
    days.push({
      day,
      kg: reading,
      trend,
      calories: eaten.length > 0 ? eaten.reduce((sum, e) => sum + e.kcal, 0) : undefined,
      budget: budgetOn(day),
      plan,
    });
  }
  return days;
}

const verdictOf = (eaten: readonly Eaten[], day: string) =>
  dayVerdict(totalsOf(eaten.map((e) => ({ calories: e.kcal, protein: e.protein }))), {
    budgetKcal: budgetOn(day),
    proteinFloorG: floorOn(day),
  });

// ---------- The bar ----------

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const ripple = useRipple(on ? 'on-accent' : 'ink');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={label}
      onPress={onPress}
      android_ripple={ripple}
      className={`min-h-target min-w-target items-center justify-center overflow-hidden rounded-full px-3 ios:active:opacity-60 ${
        on ? 'bg-accent' : 'border border-edge'
      }`}
    >
      <Text className={`font-language text-label ${on ? 'text-on-accent' : 'text-ink'}`}>
        {label}
      </Text>
    </Pressable>
  );
}

function Choice<T extends string>({
  title,
  options,
  value,
  onChange,
}: {
  title: string;
  options: readonly [T, string][];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View className="flex-row flex-wrap items-center gap-grid-1">
      <Text className="font-language text-label text-ink-mid">{title}</Text>
      {options.map(([option, label]) => (
        <Chip key={option} label={label} on={value === option} onPress={() => onChange(option)} />
      ))}
    </View>
  );
}

// ---------- The weight timeline ----------

const ICON = {
  timeline: { ios: 'chart.xyaxis.line', android: 'show_chart' },
  history: { ios: 'calendar', android: 'calendar_month' },
  breakdown: { ios: 'chart.bar.fill', android: 'bar_chart' },
} as const;

const CHART = 180;
const STRIP = 64;

function useWidth() {
  const [width, setWidth] = useState(0);
  return [
    width,
    (event: { nativeEvent: { layout: { width: number } } }) =>
      setWidth(event.nativeEvent.layout.width),
  ] as const;
}

function WeightTimeline({
  days: all,
  counting,
  goal,
  layered,
}: {
  days: Day[];
  counting: boolean;
  goal: boolean;
  layered: boolean;
}) {
  const tint = useTint();
  const [span, setSpan] = useState<'28' | '90'>('28');
  const [width, onLayout] = useWidth();
  const [tapped, setTapped] = useState<number>();
  const weighIns = all.filter((d) => d.kg !== undefined);
  if (weighIns.length < 2) {
    return (
      <View className="gap-grid-1 rounded-card bg-surface p-grid-2">
        <CardHeading title="Your weight" icon={ICON.timeline} />
        <Text className="font-language text-body text-ink-mid">
          Your weight over time appears here after your next weigh-in.
        </Text>
      </View>
    );
  }
  const days = all.slice(-Number(span));
  const n = days.length;
  const x = (i: number) => (n === 1 ? width / 2 : 4 + (i * (width - 8)) / (n - 1));
  const plans = goal ? days.map((d) => d.plan) : [];
  const kgs = [...days.flatMap((d) => [d.kg, d.trend]), ...plans].filter(
    (v): v is number => v !== undefined,
  );
  const lo = Math.min(...kgs) - 0.3;
  const hi = Math.max(...kgs) + 0.3;
  const intake = counting;
  const weightBand = layered && intake ? CHART * 0.55 : CHART - 8;
  const y = (v: number) => 4 + ((hi - v) / (hi - lo)) * weightBand;
  const kcalTop = Math.max(...days.map((d) => Math.max(d.calories ?? 0, d.budget))) * 1.05;
  const barBand = layered ? CHART * 0.4 : STRIP - 4;
  const barBase = layered ? CHART : STRIP;
  const barY = (v: number) => barBase - (v / kcalTop) * barBand;
  const hue = (d: Day) =>
    d.calories === undefined
      ? tint.line
      : d.calories > d.budget * 1.1
        ? tint.over
        : d.calories > d.budget
          ? tint['slightly-over']
          : tint.within;
  const barWidth = Math.max(1, (width - 8) / n - (n > 40 ? 1 : 2));
  const line = (values: (number | undefined)[]) =>
    values
      .map((v, i) => (v === undefined ? undefined : `${x(i)},${y(v)}`))
      .filter(Boolean)
      .join(' ');
  const budgetPath = (scaleY: (v: number) => number) =>
    days
      .map(
        (d, i) =>
          `${i === 0 ? 'M' : 'L'}${x(i) - barWidth / 2},${scaleY(d.budget)} L${x(i) + barWidth / 2},${scaleY(d.budget)}`,
      )
      .join(' ');
  const bars = (scaleY: (v: number) => number) =>
    days.map((d, i) => {
      const top = d.calories === undefined ? barBase - barBand * 0.04 : scaleY(d.calories);
      return (
        <Rect
          key={d.day}
          x={x(i) - barWidth / 2}
          y={top}
          width={barWidth}
          height={barBase - top}
          fill={hue(d)}
          rx={1}
        />
      );
    });
  const picked = tapped === undefined ? days[n - 1]! : days[tapped]!;
  const readout = [
    dayWords(picked.day),
    picked.kg === undefined ? 'no weigh-in' : kg(picked.kg),
    picked.trend === undefined ? undefined : `trend ${kg(picked.trend)}`,
    intake
      ? picked.calories === undefined
        ? 'not logged'
        : `${talliedKcal(picked.calories)} of ${talliedKcal(picked.budget)}`
      : undefined,
    goal && picked.plan !== undefined ? `plan ${kg(picked.plan)}` : undefined,
  ]
    .filter(Boolean)
    .join(' · ');
  const tap = (locationX: number) =>
    setTapped(Math.max(0, Math.min(n - 1, whole(((locationX - 4) / (width - 8)) * (n - 1)))));
  const cursor = tapped === undefined ? undefined : x(tapped);
  return (
    <View className="gap-grid-1 rounded-card bg-surface p-grid-2">
      <CardHeading title="Your weight" icon={ICON.timeline} />
      <Segments
        label="Days shown"
        options={[
          { label: '28 days', value: '28' },
          { label: '90 days', value: '90' },
        ]}
        value={span}
        onChange={(value) => {
          setSpan(value);
          setTapped(undefined);
        }}
      />
      <View className="flex-row justify-between">
        <Text className="font-language text-label text-ink-mid">{kg(hi - 0.3)}</Text>
      </View>
      <View onLayout={onLayout}>
        {width > 0 ? (
          <Pressable
            accessibilityRole="adjustable"
            accessibilityLabel={`Your weight over ${n} days. ${readout}`}
            onPress={(event) => tap(event.nativeEvent.locationX)}
            className="min-h-target min-w-target"
          >
            <Svg width={width} height={CHART}>
              {layered && intake ? bars(barY) : null}
              {layered && intake ? (
                <Path
                  d={budgetPath(barY)}
                  stroke={tint['ink-mid']}
                  strokeWidth={1}
                  strokeDasharray="3,3"
                  fill="none"
                />
              ) : null}
              {goal ? (
                <Polyline
                  points={line(plans)}
                  fill="none"
                  stroke={tint['ink-mid']}
                  strokeWidth={1.5}
                  strokeDasharray="6,4"
                />
              ) : null}
              {days.map((d, i) =>
                d.kg === undefined ? null : (
                  <Circle
                    key={d.day}
                    cx={x(i)}
                    cy={y(d.kg)}
                    r={n > 40 ? 2 : 3}
                    fill={tint['ink-dim']}
                  />
                ),
              )}
              <Polyline
                points={line(days.map((d) => d.trend))}
                fill="none"
                stroke={tint['accent-edge']}
                strokeWidth={2.5}
              />
              {cursor === undefined ? null : (
                <Line x1={cursor} x2={cursor} y1={0} y2={CHART} stroke={tint.ink} strokeWidth={1} />
              )}
            </Svg>
            {!layered && intake ? (
              <Svg width={width} height={STRIP}>
                {bars(barY)}
                <Path
                  d={budgetPath(barY)}
                  stroke={tint['ink-mid']}
                  strokeWidth={1}
                  strokeDasharray="3,3"
                  fill="none"
                />
                {cursor === undefined ? null : (
                  <Line
                    x1={cursor}
                    x2={cursor}
                    y1={0}
                    y2={STRIP}
                    stroke={tint.ink}
                    strokeWidth={1}
                  />
                )}
              </Svg>
            ) : null}
          </Pressable>
        ) : null}
      </View>
      <View className="flex-row justify-between">
        <Text className="font-language text-label text-ink-mid">{monthDayWords(days[0]!.day)}</Text>
        <Text className="font-language text-label text-ink-mid">
          {monthDayWords(days[n - 1]!.day)}
        </Text>
      </View>
      <Text className="font-language text-label text-ink">{readout}</Text>
      <View className="flex-row flex-wrap gap-x-grid-2">
        <Key swatch={tint['accent-edge']} words="Trend" />
        <Key swatch={tint['ink-dim']} words="Weigh-ins" dot />
        {goal ? <Key swatch={tint['ink-mid']} words="Plan" dashed /> : null}
        {intake ? <Key swatch={tint.within} words="Calories" /> : null}
        {intake ? <Key swatch={tint['ink-mid']} words="Budget" dashed /> : null}
      </View>
      {intake ? (
        <Text className="font-language text-label text-ink-mid">
          {`${days.filter((d) => d.calories !== undefined).length} of ${n} days logged`}
        </Text>
      ) : null}
    </View>
  );
}

function Key({
  swatch,
  words,
  dot,
  dashed,
}: {
  swatch: string;
  words: string;
  dot?: boolean;
  dashed?: boolean;
}) {
  return (
    <View className="flex-row items-center gap-1">
      <Svg width={16} height={10}>
        {dot ? (
          <Circle cx={8} cy={5} r={3} fill={swatch} />
        ) : (
          <Line
            x1={0}
            x2={16}
            y1={5}
            y2={5}
            stroke={swatch}
            strokeWidth={dashed ? 1.5 : 3}
            strokeDasharray={dashed ? '4,3' : undefined}
          />
        )}
      </Svg>
      <Text className="font-language text-label text-ink-mid">{words}</Text>
    </View>
  );
}

// ---------- The history calendar ----------

const MONTHS =
  'January February March April May June July August September October November December'.split(
    ' ',
  );
const SHORT = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const pad = (n: number) => String(n).padStart(2, '0');

/** The six weeks, Monday first, that hold a month. */
function grid(year: number, month: number) {
  const first = `${year}-${pad(month + 1)}-01`;
  const weekday = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
  const start = daysBefore(first, weekday);
  return Array.from({ length: 42 }, (_, i) => daysAfter(start, i));
}

function History({
  days,
  counting,
  marks,
}: {
  days: Day[];
  counting: boolean;
  marks: 'rings' | 'verdict';
}) {
  const [picked, setPicked] = useState(TODAY);
  const [year, setYear] = useState(2026);
  const [month, setMonth] = useState(11);
  const [jumping, setJumping] = useState(false);
  const [weights, setWeights] = useState<Record<string, number>>(() =>
    Object.fromEntries(days.filter((d) => d.kg !== undefined).map((d) => [d.day, d.kg!])),
  );
  const lastMonth = 11;
  const lastYear = 2026;
  const atEnd = year === lastYear && month === lastMonth;
  const step = (by: number) => {
    const m = month + by;
    setYear(year + wholeDown(m / 12));
    setMonth(((m % 12) + 12) % 12);
  };
  const count = Object.keys(weights).length;
  const pickedKg = weights[picked];
  const eaten = eatenOn(picked, counting);
  const total = eaten.reduce((sum, e) => sum + e.kcal, 0);
  const stated = eaten.filter((e) => e.protein !== undefined);
  const protein = stated.reduce((sum, e) => sum + (e.protein ?? 0), 0);
  const verdict = eaten.length > 0 && picked < TODAY ? verdictOf(eaten, picked) : undefined;
  return (
    <View className="gap-grid-1 rounded-card bg-surface px-grid-1 py-grid-2">
      <View className="px-grid-1">
        <CardHeading title="History" icon={ICON.history} />
      </View>
      <View className="flex-row items-center justify-between">
        <TextAction label="‹" spoken="Previous month" onPress={() => step(-1)} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${MONTHS[month]} ${year}, choose a month`}
          onPress={() => setJumping(!jumping)}
          className="min-h-target min-w-target flex-row items-center justify-center gap-1 px-2 ios:active:opacity-60"
        >
          <Text className="font-language-bold text-body text-ink">{`${MONTHS[month]} ${year}`}</Text>
          <Text className="font-language text-label text-ink-mid">{jumping ? '▲' : '▼'}</Text>
        </Pressable>
        {atEnd ? (
          <View className="min-w-target" />
        ) : (
          <TextAction label="›" spoken="Next month" onPress={() => step(1)} />
        )}
      </View>
      {jumping ? (
        <View className="gap-grid-1">
          <View className="flex-row items-center justify-between">
            <TextAction label="‹" spoken="Previous year" onPress={() => setYear(year - 1)} />
            <Text className="font-language-bold text-body text-ink">{String(year)}</Text>
            {year >= lastYear ? (
              <View className="min-w-target" />
            ) : (
              <TextAction label="›" spoken="Next year" onPress={() => setYear(year + 1)} />
            )}
          </View>
          <View className="flex-row flex-wrap">
            {SHORT.map((name, m) => {
              const later = year === lastYear && m > lastMonth;
              return (
                <Pressable
                  key={name}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: later, selected: m === month }}
                  disabled={later}
                  onPress={() => {
                    setMonth(m);
                    setJumping(false);
                  }}
                  className={`min-h-target min-w-target basis-1/4 items-center justify-center rounded-full ${m === month ? 'bg-ink' : ''}`}
                >
                  <Text
                    className={`font-language text-body ${m === month ? 'text-ground' : later ? 'text-ink-dim' : 'text-ink'}`}
                  >
                    {name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : (
        <>
          <View className="flex-row">
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
              <Text key={i} className="flex-1 text-center font-language text-label text-ink-mid">
                {d}
              </Text>
            ))}
          </View>
          {[0, 1, 2, 3, 4, 5].map((week) => (
            <View key={week} className="flex-row">
              {grid(year, month)
                .slice(week * 7, week * 7 + 7)
                .map((day) => {
                  const inMonth = Number(day.slice(5, 7)) === month + 1;
                  const later = day > TOMORROW;
                  const on = day === picked;
                  const ate = eatenOn(day, counting);
                  const verdictHue =
                    ate.length === 0 || day >= TODAY
                      ? undefined
                      : {
                          'over budget': 'bg-over',
                          'slightly over': 'bg-slightly-over',
                          'on target': 'bg-within',
                          'in progress': 'bg-ink-mid',
                        }[verdictOf(ate, day)];
                  return (
                    <Pressable
                      key={day}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on, disabled: later }}
                      accessibilityLabel={dayWords(day)}
                      disabled={later}
                      onPress={() => setPicked(day)}
                      className="min-h-target min-w-target flex-1 items-center justify-center"
                    >
                      <View
                        className={`h-9 w-9 items-center justify-center rounded-full ${on ? 'bg-ink' : day === TODAY ? 'border border-ink' : ''}`}
                      >
                        <Text
                          className={`font-language text-label ${on ? 'text-ground' : later || !inMonth ? 'text-ink-dim' : 'text-ink'}`}
                        >
                          {String(Number(day.slice(8)))}
                        </Text>
                      </View>
                      <View className="h-2 flex-row items-center gap-0.5">
                        {weights[day] !== undefined ? (
                          <View className="h-1.5 w-1.5 rounded-full border border-accent-edge" />
                        ) : null}
                        {marks === 'rings' && ate.length > 0 ? (
                          <View className="h-1.5 w-1.5 rounded-full bg-accent-edge" />
                        ) : null}
                        {marks === 'verdict' && verdictHue ? (
                          <View className={`h-1.5 w-1.5 rounded-full ${verdictHue}`} />
                        ) : null}
                      </View>
                    </Pressable>
                  );
                })}
            </View>
          ))}
        </>
      )}
      <Hairline />
      <View className="gap-grid-1 px-grid-1">
        <Text accessibilityRole="header" className="font-language-bold text-body text-ink">
          {picked === TODAY ? 'Today' : picked === TOMORROW ? 'Tomorrow' : dayWords(picked)}
        </Text>
        <View className="flex-row flex-wrap items-center justify-between">
          {picked === TOMORROW ? (
            <Text className="font-language text-body text-ink-mid">
              Weigh in on the day itself.
            </Text>
          ) : pickedKg !== undefined ? (
            <>
              <Text className={`text-body ${FIGURE_SET.weighed}`}>{kg(pickedKg)}</Text>
              <View className="flex-row gap-grid-2">
                <TextAction
                  label="Edit"
                  spoken={`Edit weight on ${dayWords(picked)}`}
                  onPress={() => setWeights({ ...weights, [picked]: toATenth(pickedKg - 0.4) })}
                />
                {count > 1 ? (
                  <TextAction
                    label="Delete"
                    spoken={`Delete weight on ${dayWords(picked)}`}
                    onPress={() => {
                      const { [picked]: _, ...rest } = weights;
                      setWeights(rest);
                    }}
                  />
                ) : null}
              </View>
            </>
          ) : (
            <>
              <Text className="font-language text-body text-ink-mid">No weight</Text>
              <TextAction
                label="Add weight"
                onPress={() => setWeights({ ...weights, [picked]: toATenth(kgOn(picked)) })}
              />
            </>
          )}
        </View>
        {count === 1 && pickedKg !== undefined ? (
          <Text className="font-language text-label text-ink-mid">
            Your only weigh-in can be corrected, not deleted.
          </Text>
        ) : null}
      </View>
      {counting ? (
        <>
          <Hairline />
          <View className="flex-row flex-wrap items-center justify-between gap-x-grid-2 px-grid-1">
            <Text className="font-language-bold text-body text-ink">Entries</Text>
            {verdict ? <Pill words={VERDICT_WORDS[verdict]} /> : null}
          </View>
          {eaten.length === 0 ? (
            <Text className="px-grid-1 font-language text-body text-ink-mid">Nothing logged</Text>
          ) : (
            <>
              <Text className="px-grid-1 font-language text-label text-ink-mid">
                {`${talliedKcal(total)} of ${talliedKcal(budgetOn(picked))} · ${stated.length < eaten.length ? 'at least ' : ''}${whole(protein)} g protein of ${floorOn(picked)} g`}
              </Text>
              {eaten.map((e, i) => (
                <View key={`${e.name}${i}`}>
                  {i > 0 ? <Hairline /> : null}
                  <Row
                    name={e.name}
                    detail={
                      e.protein === undefined
                        ? e.detail
                        : `${e.detail} · ${whole(e.protein)} g protein`
                    }
                    figure={kcal(e.kcal)}
                    spoken={`${e.name}, ${kcal(e.kcal)}`}
                    estimated={e.estimated}
                  />
                </View>
              ))}
            </>
          )}
        </>
      ) : null}
    </View>
  );
}

const VERDICT_WORDS = {
  'over budget': 'Over budget',
  'slightly over': 'Slightly over',
  'on target': 'On target',
  'in progress': 'Protein short',
} as const;

// ---------- The intake breakdown ----------

type Share = { name: string; kcal: number; protein?: number; estimated: boolean };

function shares(window: 'today' | 'week'): {
  list: Share[];
  total: number;
  logged: number;
  span: number;
} {
  const span = window === 'today' ? 1 : 7;
  const merged = new Map<string, Share>();
  let logged = 0;
  for (let i = span - 1; i >= 0; i--) {
    const eaten = eatenOn(daysBefore(TODAY, i), true);
    if (eaten.length > 0) logged++;
    for (const e of eaten) {
      const key = e.name.toLowerCase();
      const had = merged.get(key);
      merged.set(key, {
        name: had?.name ?? e.name,
        kcal: (had?.kcal ?? 0) + e.kcal,
        protein: e.protein === undefined ? had?.protein : (had?.protein ?? 0) + e.protein,
        estimated: !!e.estimated,
      });
    }
  }
  const list = [...merged.values()].sort((a, b) => b.kcal - a.kcal);
  return { list, total: list.reduce((sum, s) => sum + s.kcal, 0), logged, span };
}

function Breakdown({ look }: { look: 'bars' | 'ring' }) {
  const tint = useTint();
  const [window, setWindow] = useState<'today' | 'week'>('week');
  const [all, setAll] = useState(false);
  const [width, onLayout] = useWidth();
  const { list, total, logged, span } = shares(window);
  const top = list.slice(0, 8);
  const rest = list.slice(8);
  const shown = all ? list : top;
  const largest = list[0]?.kcal ?? 1;
  const shades = [1, 0.85, 0.7, 0.58, 0.47, 0.38, 0.3, 0.23];
  const R = 70;
  const C = 2 * Math.PI * R;
  let at = 0;
  return (
    <View className="gap-grid-1 rounded-card bg-surface p-grid-2">
      <View className="flex-row flex-wrap items-center justify-between gap-x-grid-2">
        <CardHeading title="What you’re eating" icon={ICON.breakdown} />
        <Text className={`text-body ${FIGURE_SET.weighed}`}>{talliedKcal(total)}</Text>
      </View>
      <Segments
        label="Over"
        options={[
          { label: 'Today', value: 'today' },
          { label: 'Last 7 days', value: 'week' },
        ]}
        value={window}
        onChange={(value) => {
          setWindow(value);
          setAll(false);
        }}
      />
      {span > 1 ? (
        <Text className="font-language text-label text-ink-mid">{`${logged} of ${span} days logged`}</Text>
      ) : null}
      {look === 'ring' && total > 0 ? (
        <View className="items-center" onLayout={onLayout}>
          {width > 0 ? (
            <Svg
              width={180}
              height={180}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              {[
                ...top,
                ...(rest.length > 0
                  ? [{ name: 'Other', kcal: rest.reduce((s, r) => s + r.kcal, 0) }]
                  : []),
              ].map((s, i) => {
                const length = (s.kcal / total) * C;
                const arc = (
                  <Circle
                    key={s.name}
                    cx={90}
                    cy={90}
                    r={R}
                    fill="none"
                    stroke={i < 8 ? tint.ink : tint.line}
                    strokeOpacity={i < 8 ? shades[i] : 1}
                    strokeWidth={22}
                    strokeDasharray={`${Math.max(0, length - 2)},${C}`}
                    strokeDashoffset={-at}
                    transform="rotate(-90 90 90)"
                  />
                );
                at += length;
                return arc;
              })}
            </Svg>
          ) : null}
        </View>
      ) : null}
      {list.length === 0 ? (
        <Text className="font-language text-body text-ink-mid">Nothing logged yet</Text>
      ) : (
        shown.map((s, i) => (
          <View key={s.name} className="gap-1 py-1">
            <View className="flex-row flex-wrap items-baseline justify-between gap-x-grid-2">
              <View className="min-w-name flex-1 flex-row items-center gap-grid-1">
                {look === 'ring' ? (
                  <View
                    className={`h-3 w-3 rounded-full ${i < 8 ? 'bg-ink' : 'bg-line'}`}
                    style={{ opacity: i < 8 ? shades[i] : 1 }}
                  />
                ) : null}
                <Text className="shrink font-language text-body text-ink">{s.name}</Text>
              </View>
              <Text className={`text-body ${FIGURE_SET[s.estimated ? 'estimated' : 'weighed']}`}>
                {percent((s.kcal / total) * 100)}
              </Text>
            </View>
            {look === 'bars' ? (
              <View className="h-2 overflow-hidden rounded-full bg-line">
                <View
                  className="h-full rounded-full bg-ink"
                  style={{ width: `${(s.kcal / largest) * 100}%` }}
                />
              </View>
            ) : null}
            <Text className="font-language text-label text-ink-mid">
              {[
                talliedKcal(s.kcal),
                s.protein === undefined ? undefined : `${whole(s.protein)} g protein`,
                s.estimated ? 'estimate' : undefined,
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
          </View>
        ))
      )}
      {/* jscpd:ignore-start: the prototype IntakeBreakdown was built from; it goes with the epic's last slice */}
      {rest.length > 0 ? (
        <ShowAll
          label={all ? 'Show fewer' : `Show all ${list.length}`}
          opens={all ? 'up' : 'down'}
          onPress={() => setAll(!all)}
        />
      ) : null}
    </View>
  );
}
// jscpd:ignore-end

// ---------- The page ----------

/** Progress's Goal card, as it stands, in brief: the prototype is not about it. */
function GoalStandIn({ trend }: { trend: number }) {
  const done = ((GOAL.startKg - trend) / (GOAL.startKg - GOAL.targetKg)) * 100;
  return (
    <View className="gap-grid-1 rounded-card bg-surface p-grid-2">
      <CardHeading title="Goal" icon={HEADING_ICON.goal} />
      <Text className={`text-figure ${FIGURE_SET.weighed}`}>{percent(done)}</Text>
      <Text className="font-language text-label text-ink-mid">
        {`${kg(trend)} now, ${kg(GOAL.targetKg)} target · the card as it is today`}
      </Text>
    </View>
  );
}

function ReviewsStandIn() {
  return (
    <View className="gap-grid-1 rounded-card bg-surface p-grid-2">
      <CardHeading title="Weekly reviews" icon={HEADING_ICON.reviews} />
      <Text className="font-language text-label text-ink-mid">The ledger as it is today</Text>
    </View>
  );
}

function HistoryRow({ onPress }: { onPress: () => void }) {
  return (
    <View className="overflow-hidden rounded-card bg-surface">
      <Row
        name="History"
        detail="Every day’s weight and entries"
        figure="›"
        spoken="History, every day's weight and entries"
        onPress={onPress}
      />
    </View>
  );
}

type Layout = 'A' | 'B';

export default function LookBackPrototype() {
  const { variant } = useLocalSearchParams<{ variant?: string }>();
  const [layout, setLayout] = useState<Layout>(variant === 'B' ? 'B' : 'A');
  const [page, setPage] = useState<'progress' | 'history'>('progress');
  const [layered, setLayered] = useState<'layered' | 'split'>('layered');
  const [marks, setMarks] = useState<'rings' | 'verdict'>('rings');
  const [look, setLook] = useState<'bars' | 'ring'>('bars');
  const [counting, setCounting] = useState<'on' | 'off'>('on');
  const [goal, setGoal] = useState<'goal' | 'maintenance'>('goal');
  const [weighIns, setWeighIns] = useState<'many' | 'one'>('many');
  const days = history(counting === 'on', weighIns === 'one');
  const trend = days[days.length - 1]!.trend!;
  const key = `${counting}${weighIns}`;
  const bar = (
    <View className="gap-grid-1 rounded-card border border-edge p-grid-1">
      <Choice
        title="Layout"
        options={[
          ['A', 'A: all on Progress'],
          ['B', 'B: History its own page'],
        ]}
        value={layout}
        onChange={(v) => {
          setLayout(v);
          setPage('progress');
        }}
      />
      <Choice
        title="Timeline"
        options={[
          ['layered', 'Layered'],
          ['split', 'Split'],
        ]}
        value={layered}
        onChange={setLayered}
      />
      <Choice
        title="Calendar"
        options={[
          ['rings', 'Weight + logged'],
          ['verdict', 'Weight + verdict'],
        ]}
        value={marks}
        onChange={setMarks}
      />
      <Choice
        title="Breakdown"
        options={[
          ['bars', 'Bars'],
          ['ring', 'Ring'],
        ]}
        value={look}
        onChange={setLook}
      />
      <Choice
        title="Counting"
        options={[
          ['on', 'Counts calories'],
          ['off', 'Doesn’t'],
        ]}
        value={counting}
        onChange={setCounting}
      />
      <Choice
        title="Goal"
        options={[
          ['goal', 'Running'],
          ['maintenance', 'Maintenance'],
        ]}
        value={goal}
        onChange={setGoal}
      />
      <Choice
        title="Weigh-ins"
        options={[
          ['many', '120 days'],
          ['one', 'Only one'],
        ]}
        value={weighIns}
        onChange={setWeighIns}
      />
    </View>
  );
  const history_ = (
    <History key={`history${key}`} days={days} counting={counting === 'on'} marks={marks} />
  );
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      className="flex-1 bg-ground"
      contentContainerClassName="gap-grid-2 px-page py-grid-2"
    >
      {bar}
      {page === 'history' ? (
        <>
          <TextAction label="‹ Progress" onPress={() => setPage('progress')} />
          {history_}
        </>
      ) : (
        <>
          {goal === 'goal' ? <GoalStandIn trend={trend} /> : null}
          <WeightTimeline
            key={key}
            days={days}
            counting={counting === 'on'}
            goal={goal === 'goal'}
            layered={layered === 'layered'}
          />
          {layout === 'A' ? history_ : <HistoryRow onPress={() => setPage('history')} />}
          {counting === 'on' ? <Breakdown look={look} /> : null}
          <ReviewsStandIn />
        </>
      )}
    </ScrollView>
  );
}
