// THROWAWAY: what colour a button takes, and whether a heading carries an icon. See
// app/prototype/NOTES.md.
import { SymbolView, type AndroidSymbol, type SFSymbol } from 'expo-symbols';
import { useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import Svg, { Circle } from 'react-native-svg';

import { arcDash } from '@/components/arcDash';
import { Input } from '@/components/Input';
import { Text } from '@/components/Text';
import { useRipple } from '@/components/useRipple';
import { useTint } from '@/components/useTint';

type Variant = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
type Heading = 'plain' | 'icon' | 'hue';
type Placement = 'above' | 'inside';
type Green = 'today' | 'bright' | 'icon';

const GREENS: { value: Green; label: string }[] = [
  { value: 'today', label: 'Green today' },
  { value: 'bright', label: 'Brighter 3.1:1' },
  { value: 'icon', label: 'Icon green 2.4:1' },
];

/** The light green each choice draws the ring in; dark keeps `within` for all three. */
const GREEN_TOKEN: Record<Green, string> = {
  today: 'within',
  bright: 'try-within-bright',
  icon: 'try-within-icon',
};

const RING = 240;

/** The day ring's arc, as DayRing draws it, in a green the prototype chooses. */
function Arc({
  radius,
  width,
  share,
  stroke,
}: {
  radius: number;
  width: number;
  share: number;
  stroke?: string;
}) {
  const tint = useTint();
  const { around, flat, drawn, start } = arcDash(share, radius, width);
  const shape = { cx: RING / 2, cy: RING / 2, r: radius, strokeWidth: width, fill: 'none' };
  return (
    <>
      <Circle {...shape} stroke={tint.line} />
      <Circle
        {...shape}
        stroke={stroke}
        strokeLinecap={flat ? 'butt' : 'round'}
        strokeDasharray={`${drawn} ${around}`}
        rotation={start}
        origin={`${RING / 2}, ${RING / 2}`}
      />
    </>
  );
}

function Ring({ green, children }: { green: Green; children: ReactNode }) {
  const stroke = useTint()[GREEN_TOKEN[green]];
  return (
    <View className="items-center justify-center">
      <Svg width={RING} height={RING}>
        <Arc radius={110} width={14} share={0.62} stroke={stroke} />
        <Arc radius={88} width={8} share={0.48} stroke={stroke} />
      </Svg>
      <View className="absolute items-center">{children}</View>
    </View>
  );
}

const VARIANTS: { value: Variant; label: string }[] = [
  { value: 'A', label: 'A ink' },
  { value: 'B', label: 'B green' },
  { value: 'C', label: 'C orange' },
  { value: 'D', label: 'D navy' },
  { value: 'E', label: 'E indigo' },
  { value: 'F', label: 'F lime' },
];

const HEADINGS: { value: Heading; label: string }[] = [
  { value: 'plain', label: 'No icon' },
  { value: 'icon', label: 'Icon, ink-mid' },
  { value: 'hue', label: 'Icon, in the hue' },
];

const PLACEMENTS: { value: Placement; label: string }[] = [
  { value: 'above', label: 'Heading above the card' },
  { value: 'inside', label: 'Heading inside the card' },
];

/** Whole class strings, so that Tailwind finds each one in the source. */
const CLASSES: Record<
  Variant,
  { fill: string; onFill: string; outline: string; onOutline: string; tint: string }
> = {
  A: {
    fill: 'bg-ink border-ink',
    onFill: 'text-ground',
    outline: 'border-ink',
    onOutline: 'text-ink',
    tint: 'ink',
  },
  B: {
    fill: 'bg-try-green border-try-green',
    onFill: 'text-on-try-green',
    outline: 'border-try-green-edge',
    onOutline: 'text-try-green-edge',
    tint: 'try-green-edge',
  },
  C: {
    fill: 'bg-try-orange border-try-orange',
    onFill: 'text-on-try-orange',
    outline: 'border-try-orange-edge',
    onOutline: 'text-try-orange-edge',
    tint: 'try-orange-edge',
  },
  D: {
    fill: 'bg-try-navy border-try-navy',
    onFill: 'text-on-try-navy',
    outline: 'border-try-navy-edge',
    onOutline: 'text-try-navy-edge',
    tint: 'try-navy-edge',
  },
  E: {
    fill: 'bg-try-indigo border-try-indigo',
    onFill: 'text-on-try-indigo',
    outline: 'border-try-indigo-edge',
    onOutline: 'text-try-indigo-edge',
    tint: 'try-indigo-edge',
  },
  F: {
    fill: 'bg-try-lime border-try-lime',
    onFill: 'text-on-try-lime',
    outline: 'border-try-lime-edge',
    onOutline: 'text-try-lime-edge',
    tint: 'try-lime-edge',
  },
};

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

function TryButton({
  variant,
  label,
  secondary = false,
}: {
  variant: Variant;
  label: string;
  secondary?: boolean;
}) {
  const c = CLASSES[variant];
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => undefined}
      android_ripple={useRipple(secondary ? 'page' : 'ink')}
      className={`min-h-target min-w-target items-center justify-center overflow-hidden rounded-full border px-5 ios:active:opacity-60 ${
        secondary ? c.outline : c.fill
      }`}
    >
      <Text
        className={`self-stretch text-center font-language-bold text-body ${secondary ? c.onOutline : c.onFill}`}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** A section's heading, as DESIGN.md has it (bold body in ink), with or without an icon before it. */
function SectionHeading({
  title,
  icon,
  heading,
  variant,
}: {
  title: string;
  icon: { ios: SFSymbol; android: AndroidSymbol };
  heading: Heading;
  variant: Variant;
}) {
  const tint = useTint();
  return (
    <View accessible accessibilityRole="header" className="flex-row items-center gap-grid-1">
      {heading === 'plain' ? null : (
        <SymbolView
          name={icon}
          size={20}
          tintColor={heading === 'hue' ? tint[CLASSES[variant].tint] : tint['ink-mid']}
        />
      )}
      <Text className="font-language-bold text-body text-ink">{title}</Text>
    </View>
  );
}

type Look = { heading: Heading; variant: Variant; placement: Placement };

/** A heading and its card: the heading above the card today, or as the card's first row. */
function Section({
  title,
  icon,
  look,
  children,
}: {
  title: string;
  icon: { ios: SFSymbol; android: AndroidSymbol };
  look: Look;
  children: ReactNode;
}) {
  const heading = (
    <SectionHeading title={title} icon={icon} heading={look.heading} variant={look.variant} />
  );
  return look.placement === 'inside' ? (
    <View className="gap-grid-2 rounded-card bg-surface p-grid-2">
      {heading}
      {children}
    </View>
  ) : (
    <View className="gap-grid-2">
      {heading}
      <View className="gap-grid-2 rounded-card bg-surface p-grid-2">{children}</View>
    </View>
  );
}

export default function ButtonColour() {
  const {
    variant: asked,
    heading: askedHeading,
    placement: askedPlacement,
    green: askedGreen,
  } = useLocalSearchParams<{
    variant?: string;
    heading?: string;
    placement?: string;
    green?: string;
  }>();
  const [variant, setVariant] = useState<Variant>(
    VARIANTS.some((v) => v.value === asked) ? (asked as Variant) : 'A',
  );
  const [heading, setHeading] = useState<Heading>(
    HEADINGS.some((h) => h.value === askedHeading) ? (askedHeading as Heading) : 'icon',
  );
  const [placement, setPlacement] = useState<Placement>(
    PLACEMENTS.some((p) => p.value === askedPlacement) ? (askedPlacement as Placement) : 'inside',
  );
  const [green, setGreen] = useState<Green>(
    GREENS.some((g) => g.value === askedGreen) ? (askedGreen as Green) : 'today',
  );
  const look = { heading, variant, placement };
  const { top } = useSafeAreaInsets();
  return (
    <ScrollView
      // The page's own ground, so it follows the app's appearance as the cards on it do.
      className="flex-1 bg-ground"
      contentContainerClassName="gap-grid-2 px-page pb-16"
      // No header stands over it, so it keeps clear of the status bar itself, once.
      contentContainerStyle={{ paddingTop: top + 16 }}
    >
      <View className="gap-1 rounded-2xl border border-line bg-surface p-2">
        <Chips chips={VARIANTS} chosen={variant} onChoose={setVariant} />
        <Chips chips={HEADINGS} chosen={heading} onChoose={setHeading} />
        <Chips chips={PLACEMENTS} chosen={placement} onChoose={setPlacement} />
        <Chips chips={GREENS} chosen={green} onChoose={setGreen} />
      </View>

      {/* Today: the ring's green beside a green button is what B is judged against. */}
      <Section title="Today" icon={{ ios: 'sun.max.fill', android: 'sunny' }} look={look}>
        <Ring green={green}>
          <Text className="font-weighed text-figure text-ink">1,284</Text>
          <Text className="font-language text-label text-ink-mid">kcal left</Text>
        </Ring>
        <Text className="text-center font-language-bold text-body text-within">
          Within your budget
        </Text>
        <TryButton variant={variant} label="Log food" />
      </Section>

      {/* Profile's goal card: a secondary button on a card. */}
      <Section title="Goal" icon={{ ios: 'flag.fill', android: 'flag' }} look={look}>
        <Text className="font-language text-body text-ink-mid">
          You’re maintaining: your budget is your maintenance, 2492 kcal a day.
        </Text>
        <TryButton variant={variant} label="Set a goal" secondary />
      </Section>

      {/* Profile's details, a heading over a card of rows. */}
      <Section title="Your details" icon={{ ios: 'person.fill', android: 'person' }} look={look}>
        <View className="flex-row justify-between">
          <Text className="font-language text-body text-ink">Height</Text>
          <Text className="font-language text-body text-ink-mid">180 cm</Text>
        </View>
      </Section>

      {/* A form: the field's card, and its button at the foot. */}
      <Section title="Rolled oats" icon={{ ios: 'fork.knife', android: 'restaurant' }} look={look}>
        <Text className="font-language text-label text-ink-mid">Weight (g)</Text>
        <Input
          className="border border-edge bg-surface-lift"
          defaultValue="60"
          keyboardType="decimal-pad"
        />
      </Section>
      <TryButton variant={variant} label="Log entry" />
      <TryButton variant={variant} label="Log an estimate instead" secondary />
    </ScrollView>
  );
}
