// THROWAWAY: where Today holds the Goal and what a review tells. See app/prototype/NOTES.md.
import { Stack, useLocalSearchParams } from 'expo-router';
import { SymbolView, type AndroidSymbol, type SFSymbol } from 'expo-symbols';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { arcDash } from '@/components/arcDash';
import { Button } from '@/components/Button';
import { CardHeading, HEADING_ICON } from '@/components/CardHeading';
import { DayRing } from '@/components/DayRing';
import { Hairline } from '@/components/Hairline';
import { usePagePresentation } from '@/components/PageStack';
import { ReducedCard } from '@/components/ReducedCard';
import { Row } from '@/components/Row';
import { Text } from '@/components/Text';
import { useRipple } from '@/components/useRipple';
import { useTint } from '@/components/useTint';

type Variant = 'A' | 'B' | 'C';
type GoalState = 'running' | 'reached' | 'maintaining';
type Sign = { ios: SFSymbol; android: AndroidSymbol };

const VARIANTS: { value: Variant; label: string }[] = [
  { value: 'A', label: 'A goal last' },
  { value: 'B', label: 'B goal under the day' },
  { value: 'C', label: 'C goal in the day card' },
];
const GOALS: { value: GoalState; label: string }[] = [
  { value: 'running', label: 'Goal running' },
  { value: 'reached', label: 'Reached' },
  { value: 'maintaining', label: 'Maintaining' },
];
const TOLD = ['changed', 'held', 'reduced'] as const;
type Told = (typeof TOLD)[number];
const TOLD_LABEL: Record<Told, string> = {
  changed: 'Targets changed',
  held: 'Held · thin log',
  reduced: 'Reduced deficit',
};

function Chips<T extends string>({
  chips,
  chosen,
  onChoose,
}: {
  chips: { value: T; label: string }[];
  chosen: T[];
  onChoose: (value: T) => void;
}) {
  return (
    <View className="flex-row flex-wrap gap-1">
      {chips.map(({ label, value }) => {
        const on = chosen.includes(value);
        return (
          <Pressable
            key={value}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChoose(value)}
            className={`min-h-target min-w-target items-center justify-center rounded-full border border-ink px-3 ${on ? 'bg-ink' : ''}`}
          >
            <Text className={`font-language-bold text-label ${on ? 'text-ground' : 'text-ink'}`}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const Card = ({ children }: { children: ReactNode }) => (
  <View className="gap-grid-2 rounded-card bg-surface p-grid-2">{children}</View>
);

/** A telling card, in the Reduced Deficit's look: a sign in `ink-mid`, a bold title, words, a way on. */
function Telling({
  sign,
  title,
  children,
  action,
  closes,
}: {
  sign: Sign;
  title: string;
  children: ReactNode;
  action?: string;
  closes?: boolean;
}) {
  const tint = useTint();
  const ripple = useRipple('ink');
  return (
    <View className="items-center gap-grid-1 rounded-card bg-surface p-grid-2">
      {closes ? (
        <View className="absolute right-1 top-1">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            android_ripple={ripple}
            className="min-h-target min-w-target items-center justify-center"
          >
            <SymbolView
              name={{ ios: 'xmark', android: 'close' }}
              size={18}
              tintColor={tint['ink-mid']}
            />
          </Pressable>
        </View>
      ) : null}
      <SymbolView name={sign} size={32} tintColor={tint['ink-mid']} />
      <Text className="text-center font-language-bold text-body text-ink">{title}</Text>
      {children}
      {action ? <Button label={action} onPress={() => undefined} secondary /> : null}
    </View>
  );
}

function ChangedCard() {
  return (
    <Telling
      sign={{ ios: 'arrow.triangle.2.circlepath', android: 'sync' }}
      title="Your weekly review changed your targets"
      action="See your review"
      closes
    >
      <Text className="text-center font-language text-label text-ink-mid">
        {'Calorie Budget: 1905 → 1880\u00a0kcal\nProtein Floor: 174 → 173\u00a0g'}
      </Text>
    </Telling>
  );
}

function ReachedCard() {
  return (
    <Telling
      sign={{ ios: 'flag.checkered', android: 'sports_score' }}
      title="You reached your goal!"
    >
      <Text className="text-center font-language text-label text-ink-mid">
        Your trend weight has reached your target of 82.0{'\u00a0'}kg. Choose how to continue.
      </Text>
      <View className="w-full gap-grid-1">
        <Button label="Switch to maintenance" onPress={() => undefined} />
        <Button label="Set a lower goal" onPress={() => undefined} secondary />
      </View>
    </Telling>
  );
}

/** The goal's one arc (DESIGN.md, *Signature: the rings*), its figure always `ink`. */
function GoalRing({
  share,
  size,
  children,
}: {
  share: number;
  size: number;
  children?: ReactNode;
}) {
  const tint = useTint();
  const width = size > 100 ? 12 : 6;
  const radius = size / 2 - width / 2 - 1;
  const { around, flat, drawn, start } = arcDash(share, radius, width);
  const shape = { cx: size / 2, cy: size / 2, r: radius, strokeWidth: width, fill: 'none' };
  return (
    <View className="items-center justify-center">
      <Svg width={size} height={size}>
        <Circle {...shape} stroke={tint.line} />
        <Circle
          {...shape}
          stroke={tint.within}
          strokeLinecap={flat ? 'butt' : 'round'}
          strokeDasharray={`${drawn} ${around}`}
          rotation={start}
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      <View className="absolute items-center">{children}</View>
    </View>
  );
}

const Pace = ({ words }: { words: string }) => (
  <View className="rounded-full border border-edge px-2">
    <Text className="font-language text-label text-ink-mid">{words}</Text>
  </View>
);

/** The reference's goal tile: the ring with kg to go, then percent, pace, trend and target. */
function GoalCard() {
  return (
    <Card>
      <CardHeading title="Goal" icon={HEADING_ICON.goal} />
      <View className="flex-row flex-wrap items-center gap-grid-2">
        <GoalRing share={0.69} size={140}>
          <Text className="font-weighed text-title text-ink">4.5</Text>
          <Text className="font-language text-label text-ink-mid">kg to go</Text>
        </GoalRing>
        <View className="min-w-name flex-1 gap-1">
          <Text className="font-language-bold text-body text-ink">69% complete</Text>
          <View className="flex-row">
            <Pace words="On pace" />
          </View>
          <Text className="font-language text-label text-ink-mid">
            Trend weight 86.5{'\u00a0'}kg
          </Text>
          <Text className="font-language text-label text-ink-mid">Target 82.0{'\u00a0'}kg</Text>
        </View>
      </View>
    </Card>
  );
}

function MaintainingCard() {
  return (
    <Card>
      <View className="flex-row flex-wrap items-center justify-between gap-x-grid-2">
        <CardHeading title="Goal" icon={HEADING_ICON.goal} />
        <Pace words="Drifting up" />
      </View>
      <View>
        <Text className="font-language text-label text-ink-mid">You’re maintaining</Text>
        <Text className="font-weighed text-title text-ink">82.4{'\u00a0'}kg</Text>
        <Text className="font-language text-label text-ink-mid">
          Trending up over the last four weeks. Set a goal to bring it back down.
        </Text>
      </View>
    </Card>
  );
}

/** C: the goal as one row of the day card, beside the weight row, opening Progress. */
function GoalRow({ goal }: { goal: GoalState }) {
  const tint = useTint();
  return (
    <Pressable
      accessibilityRole="button"
      android_ripple={useRipple('ink')}
      className="min-h-target min-w-target flex-row items-center gap-grid-2 px-grid-2 py-grid-1 ios:active:opacity-60"
    >
      {goal === 'maintaining' ? (
        <SymbolView name={HEADING_ICON.goal} size={24} tintColor={tint['accent-edge']} />
      ) : (
        <GoalRing share={goal === 'reached' ? 1 : 0.69} size={44} />
      )}
      <View className="flex-1">
        <Text className="font-language text-body text-ink">
          {goal === 'maintaining'
            ? 'Maintaining · 82.4\u00a0kg'
            : goal === 'reached'
              ? 'Goal reached · 82.0\u00a0kg'
              : 'Goal · 4.5\u00a0kg to go'}
        </Text>
        <Text className="font-language text-label text-ink-mid">
          {goal === 'maintaining'
            ? 'Drifting up'
            : goal === 'reached'
              ? 'Choose how to continue'
              : '69% · On pace'}
        </Text>
      </View>
      <SymbolView
        name={{ ios: 'chevron.right', android: 'chevron_right' }}
        size={16}
        tintColor={tint['ink-mid']}
      />
    </Pressable>
  );
}

/** Today's day card as it stands, with the held line under the verdict and C's goal row. */
function DayCard({ held, goalRow }: { held: boolean; goalRow?: ReactNode }) {
  const tint = useTint();
  return (
    <View className="overflow-hidden rounded-card bg-surface">
      <View className="gap-grid-1 p-grid-2">
        <CardHeading title="Today" icon={HEADING_ICON.day} />
        <DayRing share={0.62} proteinShare={0.55} standing="within">
          <Text className="font-weighed text-figure text-ink">714</Text>
          <Text className="font-language text-label text-ink-mid">kcal left</Text>
        </DayRing>
        <Text className="text-center font-language-bold text-body text-ink">In progress</Text>
        <Text className="text-center font-language text-label text-ink-mid">
          78 g protein to go
        </Text>
        {held ? (
          <View className="flex-row items-start gap-grid-1 pt-grid-1">
            <SymbolView
              name={{ ios: 'clock.arrow.circlepath', android: 'history' }}
              size={18}
              tintColor={tint['ink-mid']}
            />
            <Text className="flex-1 font-language text-label text-ink-mid">
              Your calorie budget is being held steady. Log more of the food you eat and MacroPilot
              can adapt it again.
            </Text>
          </View>
        ) : null}
      </View>
      <Hairline />
      <Row name="Weight" detail="Today" figure={'86.3\u00a0kg'} spoken="Weight, 86.3 kilograms" />
      {goalRow ? (
        <>
          <Hairline />
          {goalRow}
        </>
      ) : null}
    </View>
  );
}

function Entries() {
  return (
    <View className="overflow-hidden rounded-card bg-surface">
      <View className="px-grid-2 pb-grid-1 pt-grid-2">
        <CardHeading title="Entries" icon={HEADING_ICON.foods} />
      </View>
      <Row
        name="Rolled oats"
        detail={'60\u00a0g · 7.8\u00a0g protein'}
        figure={'226\u00a0kcal'}
        spoken=""
      />
      <Hairline />
      <Row
        name="Chicken breast"
        detail={'180\u00a0g · 55.8\u00a0g protein'}
        figure={'288\u00a0kcal'}
        spoken=""
      />
      <Hairline />
      <Row
        name="Rye bread"
        detail={'80\u00a0g · 6.8\u00a0g protein'}
        figure={'652\u00a0kcal'}
        spoken=""
      />
    </View>
  );
}

export default function TodayGoal() {
  const { variant: asked } = useLocalSearchParams<{ variant?: string }>();
  const [variant, setVariant] = useState<Variant>(asked === 'B' || asked === 'C' ? asked : 'A');
  const [goal, setGoal] = useState<GoalState>('running');
  const [told, setTold] = useState<Told[]>(['changed']);
  const page = usePagePresentation();
  const toggle = (t: Told) =>
    setTold(told.includes(t) ? told.filter((x) => x !== t) : [...told, t]);
  const reached = goal === 'reached';
  const goalCard =
    goal === 'maintaining' ? <MaintainingCard /> : reached ? <ReachedCard /> : <GoalCard />;
  const above = (
    <>
      {variant === 'C' && reached ? <ReachedCard /> : null}
      {told.includes('changed') ? <ChangedCard /> : null}
      {told.includes('reduced') && goal !== 'maintaining' ? (
        <ReducedCard onEase={() => undefined} />
      ) : null}
    </>
  );
  return (
    <>
      <Stack.Screen options={{ ...page, title: 'Today' }} />
      <ScrollView
        className="flex-1 bg-ground"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerClassName="gap-grid-2 px-page pb-16 pt-grid-2"
      >
        <View className="gap-1 rounded-2xl border border-line bg-surface p-2">
          <Chips chips={VARIANTS} chosen={[variant]} onChoose={setVariant} />
          <Chips chips={GOALS} chosen={[goal]} onChoose={setGoal} />
          <Chips
            chips={TOLD.map((value) => ({ value, label: TOLD_LABEL[value] }))}
            chosen={told}
            onChoose={toggle}
          />
        </View>
        {above}
        <DayCard
          held={told.includes('held')}
          goalRow={variant === 'C' ? <GoalRow goal={goal} /> : undefined}
        />
        {variant === 'B' ? goalCard : null}
        <Entries />
        {variant === 'A' ? goalCard : null}
      </ScrollView>
    </>
  );
}
