// THROWAWAY: the Progress tab's review ledger, once it is long. See app/prototype/NOTES.md.
import { Stack, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Svg, { Circle, Polyline } from 'react-native-svg';

import { Button } from '@/components/Button';
import { CardHeading, ListHeading } from '@/components/CardHeading';
import { kcal, kg, kgAWeek } from '@/components/figures';
import { Hairline } from '@/components/Hairline';
import { usePagePresentation } from '@/components/PageStack';
import { ShowAll } from '@/components/ShowAll';
import { Text } from '@/components/Text';
import { useRipple } from '@/components/useRipple';
import { useTint } from '@/components/useTint';

type Variant = 'A' | 'B' | 'C' | 'D';
type Count = 1 | 6 | 26;

const VARIANTS: { value: Variant; label: string }[] = [
  { value: 'A', label: 'A latest 4' },
  { value: 'B', label: 'B one line each' },
  { value: 'C', label: 'C chart' },
  { value: 'D', label: 'D by month' },
];
const COUNTS: { value: `${Count}`; label: string }[] = [
  { value: '1', label: '1 review' },
  { value: '6', label: '6 weeks' },
  { value: '26', label: '26 weeks' },
];

const LEDGER_ICON = { ios: 'clock.arrow.circlepath', android: 'history' } as const;
const PROGRESS_ICON = { ios: 'flag.fill', android: 'flag' } as const;
const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sept',
  'Oct',
  'Nov',
  'Dec',
];
const LONG_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** The item at an index the caller knows is there (fake data). */
function nth<T>(list: readonly T[], index: number): T {
  const item = list[index < 0 ? list.length + index : index];
  if (item === undefined) throw new Error(`no item at ${index}`);
  return item;
}

type Basis = 'Seed' | 'Adaptive' | 'Held · short history' | 'Held · thin log';
type Review = {
  day: Date;
  basis: Basis;
  trendKg: number;
  maintenanceKcal: number;
  budgetKcal: number;
  floorG: number;
};

// A man of 41, 183 cm, from 96.4 kg toward 82 kg at 0.5 kg a week (550 kcal a day under maintenance),
// reviewed every Tuesday from 2 June 2026. Week 13 is a holiday with a thin log.
const TREND = [
  96.4, 96.1, 95.5, 95.0, 94.6, 94.1, 93.7, 93.3, 92.8, 92.5, 92.0, 91.6, 91.5, 91.3, 90.8, 90.4,
  90.1, 89.6, 89.3, 88.8, 88.5, 88.0, 87.7, 87.3, 86.8, 86.5,
];
const MAINTENANCE = [
  2391, 2391, 2391, 2652, 2618, 2671, 2634, 2602, 2588, 2611, 2575, 2560, 2560, 2533, 2547, 2519,
  2526, 2498, 2505, 2481, 2470, 2486, 2452, 2441, 2455, 2430,
];
const REVIEWS: Review[] = TREND.map((trendKg, week) => ({
  day: new Date(2026, 5, 2 + week * 7),
  basis:
    week === 0
      ? 'Seed'
      : week < 3
        ? 'Held · short history'
        : week === 12
          ? 'Held · thin log'
          : 'Adaptive',
  trendKg,
  maintenanceKcal: nth(MAINTENANCE, week),
  budgetKcal: nth(MAINTENANCE, week) - 550,
  floorG: Math.round(trendKg * 2),
}));

const fullDay = (day: Date) =>
  `${day.getDate()} ${MONTHS[day.getMonth()] ?? ''} ${day.getFullYear()}`;
const dayWords = (day: Date) => `${day.getDate()} ${MONTHS[day.getMonth()]}`;
const monthOf = (day: Date) => `${LONG_MONTHS[day.getMonth()]} ${day.getFullYear()}`;

/** The change from the review before, never green or red; nothing when it rounds to 0. */
function delta(now: number, before: number | undefined, unit: string) {
  if (before === undefined) return '';
  const change = Math.round(now) - Math.round(before);
  if (change === 0) return '';
  const tail = unit ? `\u00a0${unit}` : '';
  return change > 0 ? `▲ +${change}${tail}` : `▼ −${-change}${tail}`;
}

function Chips<T extends string>({
  chips,
  chosen,
  onChoose,
}: {
  chips: { value: T; label: string }[];
  chosen: T;
  onChoose: (value: T) => void;
}) {
  return (
    <View className="flex-row flex-wrap gap-1">
      {chips.map(({ label, value }) => (
        <Pressable
          key={value}
          accessibilityRole="button"
          accessibilityState={{ selected: chosen === value }}
          onPress={() => onChoose(value)}
          className={`min-h-target min-w-target items-center justify-center rounded-full border border-ink px-3 ${
            chosen === value ? 'bg-ink' : ''
          }`}
        >
          <Text
            className={`font-language-bold text-label ${chosen === value ? 'text-ground' : 'text-ink'}`}
          >
            {label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

/** The basis, as a quiet outlined pill: it is not a standing, so it takes no hue. */
function BasisPill({ basis }: { basis: Basis }) {
  return (
    <View className="rounded-full border border-edge px-2">
      <Text className="font-language text-label text-ink-mid">{basis}</Text>
    </View>
  );
}

/** One review as the reference's phone card has it: date and basis, the budget and its change, the rest. */
function FullRow({ review, before }: { review: Review; before?: Review }) {
  return (
    <View accessible className="gap-1 px-grid-2 py-3">
      <View className="flex-row flex-wrap items-center justify-between gap-x-grid-2">
        <Text className="font-language-bold text-label text-ink-mid">{fullDay(review.day)}</Text>
        <BasisPill basis={review.basis} />
      </View>
      <View className="flex-row flex-wrap items-baseline justify-between gap-x-grid-2">
        <View className="flex-row items-baseline gap-grid-1">
          <Text className="font-weighed text-figure text-ink">{Math.round(review.budgetKcal)}</Text>
          <Text className="font-language text-body text-ink-mid">kcal budget</Text>
        </View>
        <Text className="font-language text-body text-ink-mid">
          {delta(review.budgetKcal, before?.budgetKcal, '')}
        </Text>
      </View>
      <Text className="font-language text-label text-ink-mid">
        {`${kg(review.trendKg)} trend · ${kcal(review.maintenanceKcal)} maint · ${review.floorG}\u00a0g protein`}
      </Text>
    </View>
  );
}

/** One review on one line: date and basis at the left, budget and its change at the right. Opens. */
function LineRow({ review, before }: { review: Review; before?: Review }) {
  const [open, setOpen] = useState(false);
  const tint = useTint();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      onPress={() => setOpen(!open)}
      android_ripple={useRipple('ink')}
      className="min-h-target min-w-target gap-1 px-grid-2 py-grid-1 ios:active:opacity-60"
    >
      <View className="flex-row flex-wrap items-center justify-between gap-x-grid-2">
        <View className="flex-row items-center gap-grid-1">
          <Text className="font-language text-body text-ink">{dayWords(review.day)}</Text>
          <Text className="font-language text-label text-ink-mid">{review.basis}</Text>
        </View>
        <View className="flex-row items-center gap-grid-1">
          <Text className="font-language text-label text-ink-mid">
            {delta(review.budgetKcal, before?.budgetKcal, '')}
          </Text>
          <Text className="font-weighed text-body text-ink">{kcal(review.budgetKcal)}</Text>
          <SymbolView
            name={
              open
                ? { ios: 'chevron.up', android: 'expand_less' }
                : { ios: 'chevron.down', android: 'expand_more' }
            }
            size={14}
            tintColor={tint['ink-mid']}
          />
        </View>
      </View>
      {open ? (
        <Text className="font-language text-label text-ink-mid">
          {`${kg(review.trendKg)} trend · ${kcal(review.maintenanceKcal)} maintenance · ${review.floorG}\u00a0g protein floor`}
        </Text>
      ) : null}
    </Pressable>
  );
}

const newestFirst = (reviews: Review[]) =>
  reviews.map((review, i) => ({ review, before: reviews[i - 1] })).reverse();

function Ledger({ children }: { children: ReactNode }) {
  return (
    <View className="overflow-hidden rounded-card bg-surface">
      <ListHeading title="Weekly reviews" icon={LEDGER_ICON} />
      {children}
    </View>
  );
}

/** A: the newest four in full, then the card's own *Show all*. */
function LatestFour({ reviews }: { reviews: Review[] }) {
  const [all, setAll] = useState(false);
  const rows = newestFirst(reviews);
  const shown = all ? rows : rows.slice(0, 4);
  return (
    <Ledger>
      {shown.map(({ review, before }, i) => (
        <View key={review.day.toISOString()}>
          {i > 0 ? <Hairline /> : null}
          <FullRow review={review} before={before} />
        </View>
      ))}
      {rows.length > 4 ? (
        <>
          <Hairline />
          <ShowAll
            label={all ? 'Show less' : `Show all ${rows.length}`}
            opens={all ? 'up' : 'down'}
            onPress={() => setAll(!all)}
          />
        </>
      ) : null}
    </Ledger>
  );
}

/** B: every review on one line, under its month; a line opens to the rest. */
function OneLineEach({ reviews }: { reviews: Review[] }) {
  const rows = newestFirst(reviews);
  return (
    <Ledger>
      {rows.map(({ review, before }, i) => {
        const month = monthOf(review.day);
        const newMonth = i === 0 || monthOf(nth(rows, i - 1).review.day) !== month;
        return (
          <View key={review.day.toISOString()}>
            {newMonth ? (
              <View className="bg-surface-lift px-grid-2 py-1">
                <Text className="font-language-bold text-label text-ink-mid">{month}</Text>
              </View>
            ) : (
              <Hairline />
            )}
            <LineRow review={review} before={before} />
          </View>
        );
      })}
    </Ledger>
  );
}

/** C: the budget over every review as a step line, the newest in full, then four lines. */
function Chart({ reviews }: { reviews: Review[] }) {
  const tint = useTint();
  const [width, setWidth] = useState(0);
  const [all, setAll] = useState(false);
  const height = 120;
  const budgets = reviews.map((r) => r.budgetKcal);
  const low = Math.min(...budgets) - 40;
  const high = Math.max(...budgets) + 40;
  const x = (i: number) =>
    reviews.length === 1 ? width / 2 : 6 + (i / (reviews.length - 1)) * (width - 12);
  const y = (b: number) => height - ((b - low) / (high - low)) * height;
  const points = budgets
    .flatMap((b, i) =>
      i === 0
        ? [[x(0), y(b)]]
        : [
            [x(i), y(nth(budgets, i - 1))],
            [x(i), y(b)],
          ],
    )
    .map(([px, py]) => `${px},${py}`)
    .join(' ');
  const rows = newestFirst(reviews);
  const latest = nth(rows, 0);
  const older = rows.slice(1);
  const shown = all ? older : older.slice(0, 4);
  return (
    <Ledger>
      <View
        accessible
        accessibilityLabel={`Budget over ${reviews.length} reviews, from ${nth(budgets, 0)} to ${nth(budgets, -1)} calories`}
        className="gap-1 px-grid-2 pb-grid-2"
      >
        <View className="flex-row justify-between">
          <Text className="font-language text-label text-ink-mid">
            {kcal(Math.max(...budgets))}
          </Text>
        </View>
        <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height }}>
          {width > 0 ? (
            <Svg width={width} height={height}>
              <Polyline points={points} fill="none" stroke={tint['ink-mid']} strokeWidth={2} />
              <Circle
                cx={x(reviews.length - 1)}
                cy={y(nth(budgets, -1))}
                r={4}
                fill={tint['accent-edge']}
              />
            </Svg>
          ) : null}
        </View>
        <View className="flex-row justify-between">
          <Text className="font-language text-label text-ink-mid">
            {kcal(Math.min(...budgets))}
          </Text>
        </View>
        <View className="flex-row justify-between">
          <Text className="font-language text-label text-ink-mid">
            {dayWords(nth(reviews, 0).day)}
          </Text>
          <Text className="font-language text-label text-ink-mid">
            {dayWords(nth(reviews, -1).day)}
          </Text>
        </View>
      </View>
      <Hairline />
      <FullRow review={latest.review} before={latest.before} />
      {shown.map(({ review, before }) => (
        <View key={review.day.toISOString()}>
          <Hairline />
          <LineRow review={review} before={before} />
        </View>
      ))}
      {older.length > 4 ? (
        <>
          <Hairline />
          <ShowAll
            label={all ? 'Show less' : `Show all ${rows.length}`}
            opens={all ? 'up' : 'down'}
            onPress={() => setAll(!all)}
          />
        </>
      ) : null}
    </Ledger>
  );
}

/** D: this month in full; each earlier month one row that opens to its reviews. */
function ByMonth({ reviews }: { reviews: Review[] }) {
  const rows = newestFirst(reviews);
  const months: { month: string; rows: typeof rows }[] = [];
  for (const row of rows) {
    const month = monthOf(row.review.day);
    const last = months[months.length - 1];
    if (last?.month === month) last.rows.push(row);
    else months.push({ month, rows: [row] });
  }
  const [open, setOpen] = useState<string[]>([nth(months, 0).month]);
  const tint = useTint();
  const ripple = useRipple('ink');
  return (
    <Ledger>
      {months.map(({ month, rows: inMonth }, m) => {
        const isOpen = open.includes(month);
        const budgets = inMonth.map((r) => r.review.budgetKcal);
        const range =
          Math.min(...budgets) === Math.max(...budgets)
            ? kcal(nth(budgets, 0))
            : `${Math.min(...budgets)}–${kcal(Math.max(...budgets))}`;
        return (
          <View key={month}>
            {m > 0 ? <Hairline /> : null}
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: isOpen }}
              onPress={() => setOpen(isOpen ? open.filter((o) => o !== month) : [...open, month])}
              android_ripple={ripple}
              className="min-h-target min-w-target flex-row flex-wrap items-center justify-between gap-x-grid-2 px-grid-2 py-grid-1 ios:active:opacity-60"
            >
              <View>
                <Text className="font-language-bold text-body text-ink">{month}</Text>
                <Text className="font-language text-label text-ink-mid">
                  {`${inMonth.length} ${inMonth.length === 1 ? 'review' : 'reviews'} · ${range}`}
                </Text>
              </View>
              <SymbolView
                name={
                  isOpen
                    ? { ios: 'chevron.up', android: 'expand_less' }
                    : { ios: 'chevron.down', android: 'expand_more' }
                }
                size={18}
                tintColor={tint['ink-mid']}
              />
            </Pressable>
            {isOpen
              ? inMonth.map(({ review, before }) => (
                  <View key={review.day.toISOString()}>
                    <Hairline />
                    <FullRow review={review} before={before} />
                  </View>
                ))
              : null}
          </View>
        );
      })}
    </Ledger>
  );
}

/** The Goal's progress, in one look, so the ledger is judged where it stands on the page. */
function GoalProgress({ reviews }: { reviews: Review[] }) {
  const start = 96.4;
  const target = 82;
  const now = nth(reviews, -1).trendKg;
  const share = Math.min(1, Math.max(0, (start - now) / (start - target)));
  return (
    <View className="gap-grid-2 rounded-card bg-surface p-grid-2">
      <View className="flex-row flex-wrap items-center justify-between gap-x-grid-2">
        <CardHeading title="Goal" icon={PROGRESS_ICON} />
        <Text className="font-language-bold text-label text-ink">
          {reviews.length < 3 ? 'Pace after 2 weeks' : 'On pace'}
        </Text>
      </View>
      <View className="flex-row items-baseline gap-grid-1">
        <Text className="font-weighed text-figure text-ink">{Math.round(share * 100)}</Text>
        <Text className="font-language text-unit text-ink-mid">%</Text>
      </View>
      <View className="h-2 overflow-hidden rounded-full bg-line">
        <View className="h-2 rounded-full bg-within" style={{ width: `${share * 100}%` }} />
      </View>
      <View className="flex-row justify-between">
        {[
          ['Start', start],
          ['Now', now],
          ['Target', target],
        ].map(([label, value]) => (
          <View key={label}>
            <Text className="font-language text-label text-ink-mid">{label}</Text>
            <Text className="font-weighed text-body text-ink">{kg(value as number)}</Text>
          </View>
        ))}
      </View>
      <Text className="font-language text-label text-ink-mid">
        {`Tracked on your smoothed trend weight · planned finish 13 Apr 2027 at ${kgAWeek(0.5)}`}
      </Text>
    </View>
  );
}

export default function ProgressLedger() {
  const { variant: asked } = useLocalSearchParams<{ variant?: string }>();
  const [variant, setVariant] = useState<Variant>(
    asked === 'B' || asked === 'C' || asked === 'D' ? asked : 'A',
  );
  const [count, setCount] = useState<`${Count}`>('26');
  const reviews = REVIEWS.slice(0, Number(count));
  const page = usePagePresentation();
  const ledger = {
    A: <LatestFour reviews={reviews} />,
    B: <OneLineEach reviews={reviews} />,
    C: <Chart reviews={reviews} />,
    D: <ByMonth reviews={reviews} />,
  }[variant];
  return (
    <>
      <Stack.Screen options={{ ...page, title: 'Progress' }} />
      <ScrollView
        className="flex-1 bg-ground"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerClassName="gap-grid-2 px-page pb-16 pt-grid-2"
      >
        <View className="gap-1 rounded-2xl border border-line bg-surface p-2">
          <Chips chips={VARIANTS} chosen={variant} onChoose={setVariant} />
          <Chips chips={COUNTS} chosen={count} onChoose={setCount} />
        </View>
        <GoalProgress reviews={reviews} />
        {/* Remounted per variant and count, so each opens as it would. */}
        <View key={`${variant}-${count}`}>{ledger}</View>
        <Button label="Run review now" onPress={() => undefined} secondary />
      </ScrollView>
    </>
  );
}
