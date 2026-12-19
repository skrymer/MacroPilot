import { useState, type ReactNode } from 'react';
import { SymbolView } from 'expo-symbols';
import { Appearance, Pressable, ScrollView, useColorScheme, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AlreadyInFoods } from '@/components/AlreadyInFoods';
import { BarButton, LOG_SIGN } from '@/components/BarButton';
import { Button } from '@/components/Button';
import { CameraOffNote } from '@/components/CameraOffNote';
import { CardHeading, HEADING_ICON, ListHeading } from '@/components/CardHeading';
import { CommonFoodsCard } from '@/components/CommonFoodsCard';
import { Hairline } from '@/components/Hairline';
import { EntriesPanel } from '@/components/DayEntries';
import { DayWeight } from '@/components/DayWeight';
import { MonthCalendar } from '@/components/MonthCalendar';
import { MonthHeading } from '@/components/MonthHeading';
import { MonthJump } from '@/components/MonthJump';
import { PageRow } from '@/components/PageRow';
import { Credit, SOURCES } from '@/components/Credit';
import { TagRow } from '@/components/TagRow';
import { ChangedCard } from '@/components/ChangedCard';
import { DayChoice } from '@/components/DayChoice';
import { DayRing as BuiltRing, type Standing } from '@/components/DayRing';
import { EmptyLine } from '@/components/EmptyLine';
import { FilterField } from '@/components/FilterField';
import { FoodRow } from '@/components/FoodRow';
import { FoodsNotice } from '@/components/FoodsNotice';
import { FrequentFoods } from '@/components/FrequentFoods';
import { filterWords } from '@/components/filterWords';
import { NothingFound } from '@/components/NothingFound';
import { Failure } from '@/components/Failure';
import { GoalCard } from '@/components/GoalCard';
import { GoalFrame } from '@/components/GoalFrame';
import { GoalRow } from '@/components/GoalRow';
import { HeldLine } from '@/components/HeldLine';
import { IngredientCard } from '@/components/IngredientCard';
import { BreakdownCard } from '@/components/IntakeBreakdown';
import type { IntakeWindow } from '@/domain/intakeBreakdown';
import { IngredientRow } from '@/components/IngredientRow';
import { Link } from '@/components/Link';
import {
  CommonFilledNote,
  FilledNote,
  LookingUp,
  LookupNote,
  StatedKcal,
} from '@/components/LookupLines';
import { Unreadable } from '@/components/Unreadable';
import { MaintainingRow } from '@/components/MaintainingRow';
import { PastGoals } from '@/components/PastGoals';
import { ReachedCard } from '@/components/ReachedCard';
import { RecipeMoves } from '@/components/RecipeMoves';
import { RecipePreview } from '@/components/RecipePreview';
import { RecipeRow } from '@/components/RecipeRow';
import { ReviewLedger } from '@/components/ReviewLedger';
import { FAULT_SIGN, VALID_SIGN } from '@/components/signs';
import { TagChips } from '@/components/TagChips';
import { TagPills } from '@/components/TagPills';
import { TagsField } from '@/components/TagsField';
import { toggled } from '@/components/toggled';
import { Text } from '@/components/Text';
import { useRipple } from '@/components/useRipple';
import { useTint } from '@/components/useTint';
import { WeightTimeline } from '@/components/WeightTimeline';
import { madeWords, rawTotalWords, sameAsLastTimeWords } from '@/components/recipeWords';
import type { WindowEntry } from '@/domain/adaptive';
import { COMMON_FOODS, offeredCommonFoods } from '@/domain/commonFood';
import { daysAfter } from '@/domain/day';
import type { GoalProgress } from '@/domain/progress';
import { rawTotal } from '@/domain/recipe';
import type { Review } from '@/domain/review';
import type { WeighIn } from '@/domain/weighIn';

/**
 * Trim, the living design reference. Every token and treatment in DESIGN.md renders here; if the
 * two disagree, this page is wrong. Read it in both appearances: the switch changes the whole app's,
 * until it is next launched.
 */

const Section = ({ title, note, children }: Specimen) => (
  <View className="mt-10">
    <Text accessibilityRole="header" className="font-language-bold text-title text-ink">
      {title}
    </Text>
    <Text className="mb-4 mt-1 font-language text-label text-ink-mid">{note}</Text>
    {children}
  </View>
);

type Specimen = { title: string; note: string; children: ReactNode };

const Card = ({ children }: { children: ReactNode }) => (
  <View className="mb-3 rounded-card bg-surface p-4">{children}</View>
);

/** The no-break space between a figure and its unit (DESIGN.md, *Figures*). */
const NBSP = String.fromCharCode(0xa0);

/** A week eaten, today the 28th: oats weighed each morning, two dinners estimated, one stating no protein. */
const EATEN = [
  ...['2026-11-24', '2026-11-26', '2026-11-28'].map((day) => ({
    day,
    foodId: 1,
    grams: 80,
    calories: 303,
    protein: 10.6,
    name: 'Oats',
  })),
  { day: '2026-11-26', label: 'Curry', calories: 850, protein: 38, name: 'Curry' },
  { day: '2026-11-28', label: 'Pizza', calories: 1100, name: 'Pizza' },
];

/** What you're eating over a specimen week, with its own window, as Progress has it. */
function Breakdown() {
  const [window, setWindow] = useState<IntakeWindow>('week');
  return (
    <BreakdownCard
      entries={EATEN}
      today="2026-11-28"
      window={window}
      onWindow={setWindow}
      onRetry={() => undefined}
    />
  );
}

/** What failed, where it failed: the app's own `Failure`, `fault` with the warning sign. */
const Failed = ({ words }: { words: string }) => (
  <View className="mb-3">
    <Failure words={words} />
  </View>
);

/** A form's field: its label, a fault's words above it, and its state at its end. */
const Field = ({
  label,
  value,
  state,
  fault,
}: {
  label: string;
  value: string;
  state?: 'valid' | 'fault';
  fault?: string;
}) => {
  const tint = useTint();
  const outline =
    state === 'fault'
      ? 'border-2 border-fault bg-fault/10'
      : state === 'valid'
        ? 'border-2 border-valid bg-valid/10'
        : 'border border-edge bg-surface-lift';
  return (
    <View className="gap-1">
      <Text className="font-language text-label text-ink-mid">{label}</Text>
      {fault ? <Text className="font-language text-label text-fault">{fault}</Text> : null}
      <View
        className={`min-h-target flex-row items-center justify-between rounded-2xl px-3 ${outline}`}
      >
        <Text className="font-language text-body text-ink">{value}</Text>
        {state ? (
          <SymbolView
            name={state === 'fault' ? FAULT_SIGN : VALID_SIGN}
            size={20}
            tintColor={state === 'fault' ? tint.fault : tint.valid}
          />
        ) : null}
      </View>
    </View>
  );
};

/** A row of a list in its card, its figures at its end: it is deleted by a swipe, nothing drawn for it. */
const ListRow = ({ name, detail, figure, estimated = false }: ListRowProps) => (
  <View className="flex-row flex-wrap items-center justify-between gap-x-2 py-3">
    <View className="min-w-name flex-1">
      <Text className="font-language text-body text-ink">{name}</Text>
      <Text className="font-language text-label text-ink-mid">{detail}</Text>
    </View>
    <Text
      className={`text-body ${estimated ? 'font-estimated text-ink-mid' : 'font-weighed text-ink'}`}
    >
      {figure}
    </Text>
  </View>
);

/** A row swiped to the left: *Delete* in `fault`, reaching the card's rounded edge. */
const SwipedRow = () => (
  <View className="flex-row">
    <View className="flex-1 py-3 pl-page">
      <Text numberOfLines={1} className="font-language text-body text-ink">
        Black coffee
      </Text>
      <Text numberOfLines={1} className="font-language text-label text-ink-mid">
        {`250${NBSP}g, 0${NBSP}g protein`}
      </Text>
    </View>
    <View className="items-center justify-center bg-fault px-5">
      <Text className="font-language-bold text-body text-ground">Delete</Text>
    </View>
  </View>
);

type ListRowProps = { name: string; detail: string; figure: string; estimated?: boolean };

/** The rest of a long day, asked for by the card's own last row. */
const ShowAll = () => {
  const tint = useTint();
  return (
    <Pressable
      accessibilityRole="button"
      android_ripple={useRipple('ink')}
      className="min-h-target min-w-target flex-row items-center justify-between py-3 ios:active:opacity-60"
    >
      <Text className="font-language-bold text-body text-ink">Show all 5</Text>
      <SymbolView
        name={{ ios: 'chevron.down', android: 'expand_more' }}
        size={18}
        tintColor={tint['ink-mid']}
      />
    </Pressable>
  );
};

/** A page with nothing else on it: a sign, a line, a detail and the way on. */
const QuietEmpty = () => {
  const tint = useTint();
  return (
    <View className="mb-3 items-center gap-grid-1 px-page py-grid-3">
      <SymbolView
        name={{ ios: 'fork.knife', android: 'restaurant' }}
        size={32}
        tintColor={tint['ink-mid']}
      />
      <Text className="text-center font-language-bold text-body text-ink">
        Build your food catalog
      </Text>
      <Text className="text-center font-language text-label text-ink-mid">
        Add the foods you eat regularly so logging takes a tap.
      </Text>
      <View className="mt-grid-1 self-stretch">
        <Action label="Add your first food" />
      </View>
    </View>
  );
};

/** What worked, on another page: a card with the tick that a valid field has. */
const Logged = () => {
  const tint = useTint();
  return (
    <View className="mb-3 flex-row items-center gap-3 rounded-card bg-surface p-4">
      <SymbolView name={VALID_SIGN} size={22} tintColor={tint.valid} />
      <View className="flex-1">
        <Text className="font-language-bold text-body text-ink">Logged: Rolled oats</Text>
        <Text className="font-language text-label text-ink-mid">
          {`80${NBSP}g, 294${NBSP}kcal, 10${NBSP}g protein`}
        </Text>
      </View>
    </View>
  );
};

type Day = {
  state: string;
  centre: string;
  unit: string;
  proteinLeft: string;
  calories: number;
  protein: number;
  standing: Standing;
  text: string;
  /** Ink until the day is past its budget, then the verdict's own hue. */
  figure?: string;
};

const DAYS: Day[] = [
  {
    state: 'Nothing logged yet',
    centre: '1840',
    unit: 'kcal left',
    proteinLeft: '132\u00A0g protein to go',
    calories: 0,
    protein: 0,
    standing: 'within',
    text: 'text-ink-mid',
  },
  {
    state: 'In progress',
    centre: '620',
    unit: 'kcal left',
    proteinLeft: '69\u00A0g protein to go',
    calories: 0.66,
    protein: 0.48,
    standing: 'within',
    text: 'text-ink-mid',
  },
  {
    state: 'On target',
    centre: '45',
    unit: 'kcal left',
    proteinLeft: 'protein floor met',
    calories: 0.98,
    protein: 1,
    standing: 'within',
    text: 'text-within-words',
  },
  {
    state: 'Slightly over',
    centre: '96',
    unit: 'kcal over',
    proteinLeft: 'protein floor met',
    calories: 1,
    protein: 1,
    standing: 'slightly-over',
    text: 'text-slightly-over',
    figure: 'text-slightly-over',
  },
  {
    state: 'Over budget',
    centre: '410',
    unit: 'kcal over',
    proteinLeft: '26\u00A0g protein to go',
    calories: 1,
    protein: 0.8,
    standing: 'over',
    text: 'text-over',
    figure: 'text-over',
  },
];

/** The ring Today draws, its day in the specimen's state, protein's arc and words with it. */
const DaySpecimen = ({
  state,
  centre,
  unit,
  proteinLeft,
  calories,
  protein,
  standing,
  text,
  figure = 'text-ink',
}: Day) => (
  <Card>
    <View accessible accessibilityLabel={`${state}, ${centre} ${unit}, ${proteinLeft}`}>
      <BuiltRing share={Math.min(calories, 1)} proteinShare={protein} standing={standing}>
        <Text className={`font-weighed text-figure ${figure}`}>{centre}</Text>
        <Text className="font-language text-label text-ink-mid">{unit}</Text>
      </BuiltRing>
    </View>
    <Text className={`mt-3 text-center font-language-bold text-body ${text}`}>{state}</Text>
    <Text className="text-center font-language text-label text-ink-mid">{proteinLeft}</Text>
  </Card>
);

type EntrySpecimen = { name: string; detail: string; first?: boolean; children: ReactNode };

/** The figure stands beside the name while both fit, and drops below it when they do not. */
const Entry = ({ name, detail, first = false, children }: EntrySpecimen) => (
  <View
    className={`min-h-target flex-row flex-wrap items-center justify-between gap-x-4 border-line py-3 ${
      first ? '' : 'border-t'
    }`}
  >
    <View className="min-w-name flex-1">
      <Text className="font-language text-body text-ink">{name}</Text>
      <Text className="font-language text-label text-ink-mid">{detail}</Text>
    </View>
    {children}
  </View>
);

/** The app's own button, which shows the platform's press: iOS dims it, Android ripples. */
const Action = ({ label, solid = false }: { label: string; solid?: boolean }) => (
  <View className="mb-3">
    <Button label={label} onPress={() => {}} secondary={!solid} />
  </View>
);

const APPEARANCES = [
  ['Light', 'light'],
  ['Dark', 'dark'],
] as const;

/** Shows the appearance in force, and switches the whole app's until it is next launched. */
const AppearanceSwitch = () => {
  const inForce = useColorScheme();
  const ripple = { ground: useRipple('ground'), ink: useRipple('ink') };
  return (
    <View className="mt-6 flex-row flex-wrap gap-2">
      {APPEARANCES.map(([label, value]) => {
        const chosen = inForce === value;
        return (
          <Pressable
            key={value}
            accessibilityRole="button"
            accessibilityState={{ selected: chosen }}
            onPress={() => Appearance.setColorScheme(value)}
            android_ripple={ripple[chosen ? 'ground' : 'ink']}
            className={`min-h-target min-w-target grow items-center justify-center overflow-hidden rounded-full border border-ink px-4 ios:active:opacity-60 ${
              chosen ? 'bg-ink' : ''
            }`}
          >
            <Text
              className={`font-language-bold text-label ${chosen ? 'text-ground' : 'text-ink'}`}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
};

const TABS = ['Today', 'Progress', 'Foods', 'Profile'];

/** A food with six Tags, so that its pills show four and +2. */
const TAGGED_SAMPLE = {
  id: 9,
  name: 'Skyr natural',
  macros: { protein: 11, carbohydrate: 4, fat: 0.2 },
  tags: ['Breakfast', 'Dairy', 'Lunch', 'Protein', 'Snack', 'Sweet'].map((name, id) => ({
    id,
    name,
  })),
};

/** A Recipe Not weighed yet: Skyr and oats, as New recipe keeps them as they go in. */
const RECIPE_SAMPLE = {
  id: 1,
  name: 'Overnight oats',
  ingredients: [
    { food: TAGGED_SAMPLE, grams: 150 },
    {
      food: { id: 10, name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } },
      grams: 80,
    },
  ],
};

/** Log's tag chips, All chosen to start. */
function TagChipsSample() {
  const [chosen, setChosen] = useState<number>();
  return (
    <TagChips
      tags={['Breakfast', 'Dinner', 'High protein', 'Lunch', 'Snacks'].map((name, id) => ({
        id,
        name,
      }))}
      chosen={chosen}
      onChoose={setChosen}
    />
  );
}

/** Add food's Tags field, Breakfast on. */
function ChipsSample() {
  const [chosen, setChosen] = useState<readonly string[]>(['Breakfast']);
  const [typed, setTyped] = useState('');
  return (
    <TagsField
      offered={['Breakfast', 'Dinner', 'Lunch', 'Snack']}
      chosen={chosen}
      typed={typed}
      onType={setTyped}
      onToggle={(name) => setChosen((was) => toggled(was, name))}
      onAdd={() => {}}
    />
  );
}

/** Three foods as Frequent foods shows them. */
const FREQUENT_SAMPLE = [
  { id: 1, name: 'Skyr natural', macros: { protein: 11, carbohydrate: 4, fat: 0.2 } },
  {
    id: 2,
    name: 'Rolled oats with a long name',
    macros: { protein: 13, carbohydrate: 56, fat: 6 },
  },
  { id: 3, name: 'Banana', macros: { protein: 1.1, carbohydrate: 23, fat: 0.3 } },
];

/**
 * Six weekly reviews, for the ledger's specimen: the seed, two held for a short history, then learnt,
 * one held for the longest reason, whose line row wraps its figure; a budget that rises, then eases.
 */
const REVIEWS = (
  [
    ['2026-10-24', 2458.75, 'seed'],
    ['2026-10-31', 2458.75, 'short history'],
    ['2026-11-07', 2458.75, 'short history'],
    ['2026-11-14', 2510.25, 'adaptive'],
    ['2026-11-21', 2510.25, 'log and scale disagree'],
    ['2026-11-28', 2478.75, 'adaptive'],
  ] as const
).map(([day, budgetKcal, basis]): Review => ({
  day,
  ...(basis === 'seed' || basis === 'adaptive'
    ? { basis }
    : { basis: 'held' as const, heldReason: basis }),
  trendKg: 82,
  maintenanceKcal: budgetKcal,
  budgetKcal,
  proteinFloorG: 164,
}));

/**
 * Fifty days of weighing most mornings from 84 kg, easing by about 0.06 kg a day, with the scale's
 * swing of half a kilo either way; every fourth day missed, so the trend is carried across gaps.
 */
const WEIGH_INS: WeighIn[] = Array.from({ length: 50 }, (_, i) => i)
  .filter((i) => i % 4 !== 3)
  .map((i) => ({
    day: daysAfter('2026-10-10', i),
    kg: 84 - 0.06 * i + 0.5 * Math.sin(i * 1.7),
  }));

/** A specimen day's Calories: one day in five past the Tolerance, some slightly over, the rest under. */
function specimenKcal(i: number) {
  if (i % 5 === 2) return 2900;
  if (i % 3 === 1) return 2600;
  return 2100 + 40 * (i % 6);
}

/** Fifty days' Calories over the weigh-ins, every seventh day not logged, the last an estimate. */
const TIMELINE_ENTRIES: WindowEntry[] = [
  ...Array.from({ length: 49 }, (_, i) => i)
    .filter((i) => i % 7 !== 5)
    .map((i) => ({ day: daysAfter('2026-10-10', i), calories: specimenKcal(i) })),
  { day: daysAfter('2026-10-10', 49), calories: specimenKcal(49), label: 'Dinner out' },
];

/** From 90 kg to 80 at 0.5 kg a week. */
const SPECIMEN_GOAL = { setOn: '2026-11-01', startKg: 90, targetKg: 80, rateKgPerWeek: 0.5 };

/** A Goal running on Your weight's specimen: set 8 November at 83.2 kg, to 80 kg at 0.5 kg a week. */
const TIMELINE_GOAL = { setOn: '2026-11-08', startKg: 83.2, targetKg: 80, rateKgPerWeek: 0.5 };

/** Seven ended Goals, newest first: five show, then Show all 7. */
const SPECIMEN_PAST = [
  { setOn: '2026-10-05', startKg: 84.2, targetKg: 81.5, rateKgPerWeek: 0.5 },
  { setOn: '2026-07-14', startKg: 86, targetKg: 84, rateKgPerWeek: 0.25 },
  { setOn: '2026-05-02', startKg: 88.7, targetKg: 86, rateKgPerWeek: 0.5 },
  { setOn: '2026-02-16', startKg: 91.3, targetKg: 88.5, rateKgPerWeek: 0.75 },
  { setOn: '2025-11-03', startKg: 90.1, targetKg: 87, rateKgPerWeek: 0.5 },
  { setOn: '2025-08-11', startKg: 93.4, targetKg: 90, rateKgPerWeek: 1 },
  { setOn: '2025-05-19', startKg: 95, targetKg: 93, rateKgPerWeek: 0.5 },
];

/** A day's entries: a weighed food, and an estimate whose protein is not stated. */
const SPECIMEN_DAY_ENTRIES = [
  { id: 1, name: 'Skyr', day: '2026-12-03', foodId: 1, grams: 250, calories: 160, protein: 25 },
  { id: 2, name: 'Lunch out', day: '2026-12-03', label: 'Lunch out', calories: 1300 },
];

/** The review that held those days: the ledger's newest. */
const SPECIMEN_HELD_TO = REVIEWS.at(-1);

/** That Goal 55% of the way at 4.5 kg to go: on pace, before a pace, and Stalled. */
const GOAL_WAITING: GoalProgress = { kgToGo: 4.5, percent: 55, plannedFinish: '2027-01-30' };
const GOAL_ON_PACE: GoalProgress = {
  ...GOAL_WAITING,
  observedRate: 0.5,
  pace: 'on pace',
  observedFinish: '2027-01-30',
};
const GOAL_STALLED: GoalProgress = { ...GOAL_WAITING, observedRate: 0, pace: 'stalled' };

const ASKING = [
  ['Grams, an estimate, a food', 'iOS\u2019s page sheet, or a full page on Android, with an X'],
  ['Deleting, or discarding a food', 'The system\u2019s own question'],
  ['It worked, and the page shows it', 'Nothing is said'],
] as const;

const GROUNDS = [
  ['ground', 'bg-ground'],
  ['surface', 'bg-surface'],
  ['surface-lift', 'bg-surface-lift'],
] as const;

export default function Design() {
  const { bottom } = useSafeAreaInsets();
  const tint = useTint();
  return (
    // The system's header stands over it, and iOS's large title collapses into its bar as it scrolls.
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerClassName="px-page pt-grid-2 pb-grid-3"
    >
      <Text className="font-language text-body text-ink-mid">
        Food has no colour. Colour is only where your day stands against its targets.
      </Text>
      <AppearanceSwitch />

      <Section
        title="The day ring"
        note="The full circle is the target. Outer is calories, inner and thinner is protein."
      >
        {DAYS.map((day) => (
          <DaySpecimen key={day.state} {...day} />
        ))}
      </Section>

      <Section
        title="The goal"
        note="On Today, the day card's last row: one small arc in within, the kg to go, the percent and the pace; once reached, Goal reached; in Maintenance Mode, the trend and its drift. Each opens Progress. Reached, a card above every other asks how to go on. On Progress, the Goal card above the reviews; a Stalled pace has no observed finish, said in words. On Profile, Past goals: a line a goal, five, then Show all."
      >
        <View className="mb-3">
          <ReachedCard targetKg={82} onMaintain={() => {}} onLower={() => {}} />
        </View>
        <Card>
          <GoalRow progress={GOAL_ON_PACE} onPress={() => {}} />
        </Card>
        <Card>
          <GoalRow progress={GOAL_WAITING} onPress={() => {}} />
        </Card>
        <Card>
          <GoalRow progress={GOAL_WAITING} reachedKg={82} onPress={() => {}} />
        </Card>
        <Card>
          <MaintainingRow trendKg={82.4} drift="drifting up" onPress={() => {}} />
        </Card>
        {/* Apart as the page's other cards are. */}
        <View className="gap-3">
          {[GOAL_ON_PACE, GOAL_STALLED].map((progress) => (
            <GoalCard key={progress.pace} goal={SPECIMEN_GOAL} progress={progress} nowKg={84.5} />
          ))}
          {/* Profile's Goal card with seven past Goals: open it. */}
          <GoalFrame>
            <PastGoals goals={SPECIMEN_PAST} />
          </GoalFrame>
        </View>
      </Section>

      <Section
        title="History"
        note="A row on Progress opens it: a month, Monday first, the picked day filled in ink, a ring under each weighed day and a dot beside it under each logged one; ‹ and › page the months, to tomorrow's, and the month's name opens the twelve months of its year in the calendar's place, the one shown filled and those after tomorrow's dim. Under it, the picked day's weight and Edit, with Delete beside it unless it is the only weigh-in, No weight and Add weight, or for tomorrow, Weigh in on the day itself. A delete asks the system's question first; one that fails says so above the weight. Then the day's Entries, read-only: the verdict a pill beside the heading, the totals of the review's budget and floor, and the rows as Today's; before the first review, the totals alone. Each figure rounds as the pill judges, so the two never disagree; reviews that cannot be read say Couldn’t load your targets, and until they are read nothing of the day shows."
      >
        <Card>
          <PageRow name="History" detail="Every day’s weight" onPress={() => {}} />
        </Card>
        {/* The month with tomorrow in it: no › to page to, its space kept. */}
        <MonthHeading
          month="2026-12"
          last="2026-12-11"
          onPage={() => {}}
          onJump={() => {}}
          jumping={false}
        />
        <MonthCalendar
          month="2026-12"
          picked="2026-12-10"
          weighed={['2026-12-03', '2026-12-10']}
          logged={['2026-12-02', '2026-12-03', '2026-12-09', '2026-12-10']}
          last="2026-12-11"
          onPick={() => {}}
        />
        {/* The only weigh-in: Edit alone, since it is corrected, never deleted. */}
        <DayWeight day="2026-12-10" today="2026-12-10" weightKg={84} onLog={() => {}} />
        {/* One of several: Delete beside Edit, and above it a delete that failed. */}
        {[undefined, 'Could not delete weigh-in'].map((fault) => (
          <DayWeight
            key={fault ?? 'kept'}
            day="2026-12-03"
            today="2026-12-10"
            weightKg={84.6}
            onLog={() => {}}
            onDelete={() => {}}
            fault={fault}
          />
        ))}
        {/* A past day's entries, judged by the review that held it: within budget, short of its floor. */}
        <EntriesPanel
          day="2026-12-03"
          today="2026-12-10"
          entries={SPECIMEN_DAY_ENTRIES}
          heldTo={SPECIMEN_HELD_TO}
        />
        {/* A past day with nothing in it. */}
        <EntriesPanel day="2026-12-04" today="2026-12-10" entries={[]} heldTo={SPECIMEN_HELD_TO} />
        {/* Before the first review: the totals alone, and no verdict. */}
        <EntriesPanel day="2026-11-20" today="2026-12-10" entries={SPECIMEN_DAY_ENTRIES} />
        {/* An earlier month, paged to by ‹: › leads on. */}
        <MonthHeading
          month="2026-11"
          last="2026-12-11"
          onPage={() => {}}
          onJump={() => {}}
          jumping={false}
        />
        {/* The heading pressed: the months of October's year in the calendar's place, October
            filled, November and December after tomorrow's month and dim, and no › to next year. */}
        <MonthHeading
          month="2026-10"
          last="2026-10-16"
          onPage={() => {}}
          onJump={() => {}}
          jumping
        />
        <MonthJump month="2026-10" last="2026-10-16" onChoose={() => {}} />
        <DayWeight day="2026-11-24" today="2026-12-10" onLog={() => {}} />
        <DayWeight day="2026-12-11" today="2026-12-10" onLog={() => {}} />
      </Section>

      <Section
        title="About"
        note="A row at the foot of Profile opens it, once the profile is read: About over Where the food figures come from. One card a source, its heading in bold, its credit in ink-mid at the label size, and its link bold and underlined, opening the browser. No FSANZ logo, and nothing suggests FSANZ endorses the app."
      >
        <Card>
          <PageRow name="About" detail="Where the food figures come from" onPress={() => {}} />
        </Card>
        <View className="gap-grid-2">
          {SOURCES.map((source) => (
            <Credit key={source.heading} source={source} />
          ))}
        </View>
      </Section>

      <Section
        title="Figures"
        note="Weighed is solid. Estimated is lighter, and says so. An unknown is words. A known zero is a figure."
      >
        <View className="mb-3 rounded-card bg-surface px-page py-1">
          <Entry first name="Chicken thigh, roasted" detail={'180\u00A0g, 46\u00A0g protein'}>
            <Text className="font-weighed text-body text-ink">{'376\u00A0kcal'}</Text>
          </Entry>
          <Entry name="Lunch at the canteen" detail="Estimate, protein not stated">
            <Text className="font-estimated text-body text-ink-mid">{'about 650\u00A0kcal'}</Text>
          </Entry>
          <Entry name="Black coffee" detail={'250\u00A0g, 0\u00A0g protein'}>
            <Text className="font-weighed text-body text-ink">{'0\u00A0kcal'}</Text>
          </Entry>
          <Entry name="Fibre" detail={'Rye bread, per 100\u00A0g'}>
            <Text className="font-absence text-body text-ink-dim">not stated</Text>
          </Entry>
        </View>
      </Section>

      <Section
        title="A day's totals"
        note="One weighed entry makes the calories solid. Protein says when it is only part of the answer."
      >
        <Card>
          <Text className="font-weighed text-title text-ink">{'1425\u00A0kcal'}</Text>
          <Text className="font-language text-label text-ink-mid">
            {'at least 66\u00A0g protein'}
          </Text>
        </Card>
        <Card>
          <Text className="font-estimated text-title text-ink-mid">{'about 850\u00A0kcal'}</Text>
          <Text className="font-absence text-label text-ink-dim">protein not stated</Text>
        </Card>
        <Card>
          <Text className="font-weighed text-title text-ink">{'0\u00A0kcal'}</Text>
          <Text className="mb-3 font-language text-label text-ink-mid">
            {'0\u00A0g protein. Nothing logged yet'}
          </Text>
          <Action solid label="Log" />
        </Card>
      </Section>

      <Section
        title="Actions"
        note="The accent, avocado lime, never a standing's hue: a button expresses no verdict. A primary is filled, a secondary outlined. A press dims on iOS and ripples on Android, in the colour the button holds."
      >
        <Action solid label={'Log 180\u00A0g'} />
        <Action label="Log an estimate instead" />
      </Section>

      <Section
        title="A list"
        note="Its rows in one card, its heading the card's first row: an icon in the accent, then the title, which alone is read as the heading. A row is deleted by a swipe to the left, which asks once open; a screen reader has Delete among its actions. The tally's calories are a figure. The rest of a long day is the card's last row. Log's Frequent foods are one row of tiles scrolled sideways, each its name on up to two lines, its kcal and its protein per 100 g, heard as Log and the name. A food's Tags stand under its row on Foods as quiet pills: five whole, or four and +N. Log's tag chips are one line scrolled sideways, All first, one chosen at a time in Add food's look, heard as a group called Filter by tag. Manage tags lists them under a tag heading, each its name over how many foods carry it, and a chevron to the Rename tag form. While Log's filter holds a query, the matching Common foods stand in a card of their own below the matching Foods, under a leaf sign."
      >
        <View className="mb-3">
          <TagChipsSample />
        </View>
        <View className="mb-3 rounded-card bg-surface">
          <FoodRow food={TAGGED_SAMPLE} />
          <TagPills food={TAGGED_SAMPLE} />
        </View>
        {/* DESIGN.md, Lists and rows: a Recipe Not weighed yet as a row of Foods' card, and the
            Raw total under New recipe's Ingredients. */}
        <View className="mb-3 overflow-hidden rounded-card bg-surface">
          <RecipeRow recipe={RECIPE_SAMPLE} onWeigh={() => {}} onDelete={() => {}} />
          <Hairline />
          <FoodRow food={TAGGED_SAMPLE} />
          <Hairline />
          {/* A weighed Recipe, a Food that says what it makes (#392). */}
          <FoodRow food={TAGGED_SAMPLE} made={{ ingredients: 2, cookedGrams: 1520 }} />
        </View>
        {/* DESIGN.md, Lists and rows: Log's Common foods, below the matching Foods while a filter
            is typed, in Log's rows. */}
        <View className="mb-3">
          <CommonFoodsCard
            foods={offeredCommonFoods(COMMON_FOODS, 'broc', undefined)}
            onPick={() => {}}
          />
        </View>
        <Text className="mb-3 font-language text-label text-ink-mid">
          {rawTotalWords(rawTotal(RECIPE_SAMPLE.ingredients))}
        </Text>
        {/* DESIGN.md, Finish recipe: what 100 g of the dish holds, once it has a Cooked weight. */}
        <View className="mb-3">
          <RecipePreview ingredients={RECIPE_SAMPLE.ingredients} cookedGrams={250} />
        </View>
        {/* DESIGN.md, A weighed Recipe's page: its Ingredients and what it weighs raw and makes, and
            Weigh it's offer of the last Cooked weight (#394). */}
        <View className="mb-3">
          <IngredientCard
            lines={RECIPE_SAMPLE.ingredients}
            row={(line) => <IngredientRow ingredient={line} />}
          />
        </View>
        <Text className="mb-3 font-language text-label text-ink-mid">
          {madeWords(rawTotal(RECIPE_SAMPLE.ingredients).grams, 250)}
        </Text>
        <View className="mb-3">
          <Button label={sameAsLastTimeWords(250)} secondary onPress={() => {}} />
        </View>
        {/* DESIGN.md, Edit food: the Recipes a correction works out again, before the save (#395). */}
        <View className="mb-3">
          <RecipeMoves
            moves={[
              { id: 1, name: 'Chilli con carne', before: 132, after: 141 },
              { id: 2, name: 'Bean soup', before: 88, after: 93 },
              { id: 3, name: 'Burrito filling', before: 160, after: 164 },
              { id: 4, name: 'Taco night' },
            ]}
          />
        </View>
        <View className="mb-3 overflow-hidden rounded-card bg-surface">
          <ListHeading title="Tags" icon={HEADING_ICON.tags} />
          {(
            [
              ['Breakfast', 6],
              ['Lunch', 1],
              ['Snack', 0],
            ] as const
          ).map(([name, foods]) => (
            <View key={name}>
              <Hairline />
              <TagRow name={name} foods={foods} onPress={() => {}} onDelete={() => {}} />
            </View>
          ))}
        </View>
        <View className="mb-3">
          <FrequentFoods
            frequent={FREQUENT_SAMPLE}
            unreadable={false}
            nothingLogged={false}
            onLog={() => {}}
            onRetry={() => {}}
          />
        </View>
        <View className="mb-3 rounded-card bg-surface px-page">
          <View className="flex-row flex-wrap items-center justify-between gap-x-grid-2 pb-grid-1 pt-grid-2">
            <CardHeading title="Today · Thu 26 Nov" icon={HEADING_ICON.day} />
            <Text className="font-language text-label text-ink-mid">
              {'5 entries · '}
              <Text className="font-weighed text-ink">{`2,610${NBSP}kcal`}</Text>
            </Text>
          </View>
          <ListRow
            name="Lunch at the canteen"
            detail="Estimate, protein not stated"
            figure={`about 650${NBSP}kcal`}
            estimated
          />
          <View className="border-t border-line" />
          <ListRow
            name="Black coffee"
            detail={`250${NBSP}g, 0${NBSP}g protein`}
            figure={`0${NBSP}kcal`}
          />
          <View className="border-t border-line" />
          <ShowAll />
        </View>
        <View className="mb-3 overflow-hidden rounded-card bg-surface">
          <SwipedRow />
        </View>
        <View className="mb-3 rounded-card bg-surface px-page">
          <View className="flex-row flex-wrap items-center justify-between gap-x-grid-2 pb-grid-1 pt-grid-2">
            <CardHeading title="Tomorrow · Fri 27 Nov" icon={HEADING_ICON.tomorrow} />
            <Text className="font-language text-label text-ink-mid">
              {'1 entry · '}
              <Text className="font-estimated text-ink-mid">{`about 600${NBSP}kcal`}</Text>
            </Text>
          </View>
          <ListRow
            name="Packed lunch"
            detail="Estimate, protein not stated"
            figure={`about 600${NBSP}kcal`}
            estimated
          />
        </View>
      </Section>

      <Section
        title="Weekly reviews"
        note="The budget charted across every review, the newest in full, four on a line each that open in place, then Show all. A change is ▲ or ▼ in ink-mid, never green or red; the basis a quiet pill."
      >
        <ReviewLedger reviews={REVIEWS} />
      </Section>

      <Section
        title="Your weight"
        note="The Weight Timeline over 28 or 90 days: the trend a line in accent-edge, each weigh-in a dot in ink-dim, the heaviest figure at the top and the dates at the ends. A tap reads that day under the chart; before one, today. Each day's Calories a bar under the weight in its standing's hue (ink-mid before the first review, a tick in line when not logged), the budget a dashed step, and the days logged counted; entries that cannot be read leave weight and trend alone, as the second shows. With a Goal running, its Planned Weight a longer dashed line in ink-mid from the day it was set, read as plan in the readout and keyed Plan once it is a line. With one weigh-in, a line saying the chart comes after the next."
      >
        <View className="gap-3">
          <WeightTimeline
            weighIns={WEIGH_INS}
            today="2026-11-28"
            intake={{ entries: TIMELINE_ENTRIES, reviews: REVIEWS }}
            goal={TIMELINE_GOAL}
          />
          <WeightTimeline weighIns={WEIGH_INS} today="2026-11-28" />
          <WeightTimeline weighIns={WEIGH_INS.slice(0, 1)} today="2026-10-10" />
        </View>
      </Section>

      <Section
        title="What you’re eating"
        note="On Progress: the window's Calories, Today or Last 7 days, then each share largest first, its percent of what was eaten, a bar in ink as long as its share of the largest, its kcal and its protein where stated. Eight, then Show all."
      >
        <Breakdown />
      </Section>

      <Section
        title="An empty list"
        note="Under a summary, one line in the list's card with its way on. A filter that matches nothing, its words in a card of their own, the field's X the way back. Log and Add ingredient on an empty catalog keep their filter, and a line under it says in ink-mid how a common food is found. On a page with nothing else, the quiet empty state."
      >
        <View className="mb-3">
          <EmptyLine words="Log a weighed food, or an estimate." action="Log" onAction={() => {}} />
        </View>
        <View className="mb-3">
          <EmptyLine
            words="Add your details and log your weight to see your calorie budget"
            action="Profile"
            onAction={() => {}}
          />
        </View>
        <View className="mb-3">
          <NothingFound words={filterWords('sk').nothingFound} />
        </View>
        {/* DESIGN.md, Lists and rows: the filter on an empty catalog. */}
        <View className="mb-3">
          <FoodsNotice foods={[]} readAgain={() => {}} catalogOffered />
        </View>
        <QuietEmpty />
      </Section>

      <Section
        title="A form"
        note="Its fields in one card. A fault in red with a sign, its words above the field; a valid field in green with a tick, judged once it is left. The button at the foot. A log page's last row is the day it logs to, Today or Tomorrow, and the button says which. Add food's Tags are chips, wrapped: on is filled in the accent with a tick, off is outlined; a New tag's Add puts it on."
      >
        <View className="mb-3 rounded-card bg-surface p-grid-2">
          <ChipsSample />
        </View>
        <View className="mb-3 gap-grid-2 rounded-card bg-surface p-grid-2">
          <Field label="Label" value="Lunch at the canteen" state="valid" />
          <Field
            label="Calories"
            value="six hundred"
            state="fault"
            fault="Enter calories as a number"
          />
          <Field label="Protein (optional)" value="" />
          <DayChoice value="tomorrow" onChange={() => {}} />
        </View>
        <Failed words="Not saved. A field above needs changing." />
        <Action solid label="Log estimate for tomorrow" />
      </Section>

      <Section
        title="A barcode"
        note="Scan barcode stands at the top of Add food's card, outlined, with the barcode sign; once one is read it says Scan again, the barcode under it. A barcode a food already carries says Already in your foods, with a tick in valid, the food and its figures per 100 g; the page's button is Back to foods. While Open Food Facts is asked, Looking up… turns a spinner where Scan barcode was; a product it knows fills the form under a quiet note, Filled from Open Food Facts, with the kcal the label states under the fields. A lookup that comes back empty-handed is told in a quiet note above Scan again, never red: Open Food Facts doesn’t know this product, when it answered and knows nothing usable; or Couldn’t look that up, when it gave no answer, so nothing is said of whether the product is known. The camera refused is a quiet note with Open Settings, never an alert. The scanner page is dark over the camera, the feed dimmed around a clear frame; a read turns the frame accent with a tick, says Barcode found, plays the success haptic and closes."
      >
        <View className="mb-3 gap-grid-2 rounded-card bg-surface p-grid-2">
          <Button
            label="Scan again"
            sign={{ ios: 'barcode.viewfinder', android: 'barcode_scanner' }}
            secondary
            onPress={() => {}}
          />
          <Text className="font-language text-label text-ink-mid">Barcode 5711953068881</Text>
          <CameraOffNote onOpenSettings={() => {}} />
        </View>
        <View className="mb-3 rounded-card bg-surface p-grid-2">
          <AlreadyInFoods
            food={{
              id: 1,
              name: 'Skyr natural',
              macros: { protein: 11, carbohydrate: 4, fat: 0.2 },
              tags: [],
            }}
          />
        </View>
        <View className="mb-3 gap-grid-2 rounded-card bg-surface p-grid-2">
          <LookingUp />
          <LookupNote kind="not known" />
          <LookupNote kind="no answer" />
          <FilledNote />
          <FilledNote
            product={{
              name: 'High protein low carb + fibre wraps',
              barcode: '9334169000566',
              protein: 19.4285714285714,
              carbohydrate: 12.7142857142857,
              carbohydrateAsGiven: 29.4285714285714,
              fat: 9.28571428571429,
              fibre: 16.7142857142857,
              statedKcal: 246,
              source: 'Open Food Facts',
            }}
          />
          <StatedKcal calories={63} />
        </View>
        <Link href="/scanner" className="font-language-bold text-body text-ink underline">
          Open the scanner page
        </Link>
      </Section>

      <Section
        title="A common food"
        note="Fill from a common food stands under Scan barcode, outlined, with the leaf sign, and stands aside with it while Open Food Facts is asked. It opens the catalog as a form, its bar Common foods: Filter common foods, then a card headed All common foods, or Matching common foods while filtering, each row heard as Fill with and the food; nothing matching says so in a card of its own, and Foods that cannot be read say so with Retry, offering nothing. A Common food already a Food is left out. One picked fills Add food under a quiet note with the leaf sign, Filled from a common food. One fill stands at a time: a scan replaces it, and a pick replaces a scan's, keeping the barcode."
      >
        <View className="mb-3 gap-grid-2 rounded-card bg-surface p-grid-2">
          <Button
            label="Scan barcode"
            sign={{ ios: 'barcode.viewfinder', android: 'barcode_scanner' }}
            secondary
            onPress={() => {}}
          />
          <Button
            label="Fill from a common food"
            sign={HEADING_ICON.common}
            secondary
            onPress={() => {}}
          />
          <CommonFilledNote />
        </View>
        {/* DESIGN.md, Forms: the catalog's page, filtering. */}
        <View className="mb-3 gap-grid-2">
          <FilterField label="Filter common foods" query="carr" onChange={() => {}} />
          <CommonFoodsCard
            title="Matching common foods"
            foods={offeredCommonFoods(COMMON_FOODS, 'carr', undefined)}
            verb="Fill with"
            onPick={() => {}}
          />
          <NothingFound words="No common foods match “quinoa”." />
          <Unreadable words="Couldn’t load your foods" onRetry={() => {}} />
        </View>
        <Link href="/common-foods" className="font-language-bold text-body text-ink underline">
          Open the common foods page
        </Link>
      </Section>

      <Section
        title="Navigation"
        note="The system's bar. A tab goes to a page. There is no More. Log is a sheet, opened by the + at the top right of Today's bar: iOS's round glass button, Android's top app bar action, heard as Log. A logged entry keeps it open; its X closes it. Its first thing is the Filter foods field, scrolling with the page, its X there once something is typed; it stands only once there is a food to narrow."
      >
        <View className="mb-3">
          <FilterField label="Filter foods" query="sk" onChange={() => {}} />
        </View>
        <Card>
          {TABS.map((tab) => (
            <Text key={tab} className="py-1 font-language text-body text-ink">
              {tab}
            </Text>
          ))}
        </Card>
        <Card>
          <View className="flex-row items-center justify-between">
            <Text className="font-language-bold text-body text-ink">Today</Text>
            {/* Android's + as the bar draws it; iOS draws its own glass one from the bar's items. */}
            <BarButton label="Log" sign={LOG_SIGN} onPress={() => {}} tint={tint.ink} />
          </View>
        </Card>
      </Section>

      <Section
        title="Asking and telling"
        note="No toasts. What worked on another page is said in a card with a tick, and stays. A failure is said in red with its sign, where it happened."
      >
        <Logged />
        <ChangedCard
          changed={{
            day: '2026-11-28',
            budgetKcal: { from: 2000, to: 2050 },
            proteinFloorG: { from: 164, to: 160 },
          }}
          onSee={() => {}}
          onClose={() => {}}
        />
        {/* Under Today's verdict while the budget is held: quiet, and no fault. */}
        <Card>
          <HeldLine reason="thin log" />
        </Card>
        <Card>
          <Failed words="Could not save entry. What you typed is still here." />
          <Action solid label="Log entry" />
        </Card>
        <Card>
          <Failed words={'Couldn\u2019t load today\u2019s summary'} />
          <Action label="Retry" />
        </Card>
        <View className="rounded-card bg-surface px-page py-1">
          {ASKING.map(([when, what], index) => (
            <Entry key={when} first={index === 0} name={when} detail={what}>
              {null}
            </Entry>
          ))}
        </View>
      </Section>

      <Section title="Type" note="B612, drawn for cockpit displays. Every digit is one width.">
        <Text className="font-weighed text-figure-lg text-ink">1840</Text>
        <Text className="font-weighed text-figure text-ink">
          132<Text className="font-language text-unit text-ink-mid"> g</Text>
        </Text>
        <Text className="font-language-bold text-title text-ink">Title</Text>
        <Text className="font-language text-body text-ink">Body, read in a few seconds</Text>
        <Text className="font-language text-label text-ink-mid">Label</Text>
        <Text className="font-language-bold text-eyebrow text-ink-dim">Eyebrow</Text>
      </Section>

      <Section title="Grounds" note="Neutral, with a cool pine tint. Nothing here means anything.">
        {GROUNDS.map(([name, background]) => (
          <View key={name} className={`mb-2 rounded-card border border-line p-4 ${background}`}>
            <Text className="font-language text-label text-ink">{name}</Text>
          </View>
        ))}
      </Section>
      {/* Content scrolls under the home indicator, and stops clear of it by grid-3. */}
      <View style={{ height: bottom }} />
    </ScrollView>
  );
}
