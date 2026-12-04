import * as Haptics from 'expo-haptics';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { vars } from 'nativewind';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Pressable, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Rect } from 'react-native-svg';

import { Text } from '@/components/Text';

import tokens from '../../design-tokens';

type Variant = 'A' | 'B';
type State = 'aiming' | 'read' | 'starting';

/** The dark appearance's tokens, whatever the phone's: the page always stands over a camera feed. */
const rgb = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)).join(' ');
const OVER_CAMERA = vars(
  Object.fromEntries(
    Object.entries(tokens.dark).map(([name, hex]) => [`--color-${name}`, rgb(hex)]),
  ),
);
const DARK = tokens.dark;

const CLOSE_SIGN = { ios: 'xmark', android: 'close' } as const;
const TORCH_OFF = { ios: 'flashlight.off.fill', android: 'flashlight_off' } as const;
const TORCH_ON = { ios: 'flashlight.on.fill', android: 'flashlight_on' } as const;
const READ_SIGN = { ios: 'checkmark', android: 'check' } as const;

const VARIANTS: { value: Variant; label: string }[] = [
  { value: 'A', label: 'A · corners, pulsing' },
  { value: 'B', label: 'B · cut-out, dimmed' },
];
const STATES: { value: State; label: string }[] = [
  { value: 'aiming', label: 'Aiming' },
  { value: 'read', label: 'Read' },
  { value: 'starting', label: 'Camera starting' },
];

/** EAN-13's bars, as the packet in the fake feed carries them. */
const BARS =
  '10100011010110001001001101100010100111011010101011100101101100100111010100001011100101';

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

/** What the camera would show: a packet on a counter, its barcode a little off the frame's centre. */
function FakeFeed({ width, height }: { width: number; height: number }) {
  const packet = { x: width * 0.12, y: height * 0.21, w: width * 0.8, h: height * 0.42 };
  const label = {
    x: packet.x + packet.w * 0.14,
    y: packet.y + packet.h * 0.34,
    w: packet.w * 0.66,
  };
  const bar = label.w / (BARS.length + 14);
  return (
    <Svg width={width} height={height} accessible={false}>
      <Rect width={width} height={height} fill={DARK.ground} />
      <Rect y={height * 0.62} width={width} height={height * 0.38} fill={DARK.surface} />
      <Rect {...packet} width={packet.w} height={packet.h} rx={14} fill={DARK.edge} />
      <Rect
        x={label.x}
        y={label.y}
        width={label.w}
        height={packet.h * 0.34}
        rx={6}
        fill={DARK.ink}
      />
      {[...BARS].map((bit, index) =>
        bit === '1' ? (
          <Rect
            key={index}
            x={label.x + (index + 7) * bar}
            y={label.y + packet.h * 0.04}
            width={bar}
            height={packet.h * 0.24}
            fill={DARK.ground}
          />
        ) : null,
      )}
    </Svg>
  );
}

/** A round control over the feed: a target, its sign in `ink` on a translucent `ground`. */
function FeedButton({
  label,
  sign,
  selected,
  onPress,
}: {
  label: string;
  sign: { ios: string; android: string };
  selected?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole={selected === undefined ? 'button' : 'switch'}
      accessibilityLabel={label}
      accessibilityState={selected === undefined ? undefined : { checked: selected }}
      onPress={onPress}
      className={`min-h-target min-w-target items-center justify-center rounded-full ios:active:opacity-60 ${
        selected ? 'bg-accent' : 'bg-ground/60'
      }`}
    >
      <SymbolView
        name={sign as never}
        size={22}
        tintColor={selected ? DARK['on-accent'] : DARK.ink}
      />
    </Pressable>
  );
}

/** The frame, the shape of an EAN-13: corners that pulse while looking (A), or a whole outline (B). */
function Frame({
  variant,
  state,
  width,
  height,
  still,
}: {
  variant: Variant;
  state: State;
  width: number;
  height: number;
  still: boolean;
}) {
  const [pulse] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (still || state !== 'aiming') {
      pulse.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.45, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, state, still]);

  const read = state === 'read';
  const colour = read ? 'border-accent' : 'border-ink';
  const corner = 'absolute h-8 w-8';
  return (
    <Animated.View style={{ width, height, opacity: pulse }}>
      {variant === 'A' ? (
        <>
          <View
            className={`${corner} left-0 top-0 rounded-tl-2xl border-l-4 border-t-4 ${colour}`}
          />
          <View
            className={`${corner} right-0 top-0 rounded-tr-2xl border-r-4 border-t-4 ${colour}`}
          />
          <View
            className={`${corner} bottom-0 left-0 rounded-bl-2xl border-b-4 border-l-4 ${colour}`}
          />
          <View
            className={`${corner} bottom-0 right-0 rounded-br-2xl border-b-4 border-r-4 ${colour}`}
          />
        </>
      ) : (
        <View className={`flex-1 rounded-2xl border-4 ${colour}`} />
      )}
      {read ? (
        <View className="absolute inset-0 items-center justify-center">
          <View className="h-14 w-14 items-center justify-center rounded-full bg-accent">
            <SymbolView name={READ_SIGN} size={28} tintColor={DARK['on-accent']} />
          </View>
        </View>
      ) : null}
    </Animated.View>
  );
}

export default function ScannerPagePrototype() {
  const { variant: asked } = useLocalSearchParams<{ variant?: string }>();
  const [variant, setVariant] = useState<Variant>(asked === 'B' ? 'B' : 'A');
  const [state, setState] = useState<State>('aiming');
  const [torch, setTorch] = useState(false);
  const [barShown, setBarShown] = useState(true);
  const [still, setStill] = useState(false);
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setStill);
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', setStill);
    return () => listener.remove();
  }, []);

  const frame = { width: Math.min(width - 64, 340), height: 150 };
  const frameTop = height * 0.42 - frame.height / 2;

  const read = () => {
    setState('read');
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    AccessibilityInfo.announceForAccessibility('Barcode found');
  };

  return (
    <View style={OVER_CAMERA} className="flex-1 bg-ground">
      <Stack.Screen options={{ presentation: 'fullScreenModal', headerShown: false }} />
      <StatusBar style="light" />
      <View
        accessible
        accessibilityLabel={
          state === 'starting' ? 'Camera starting' : 'Camera. Point it at the barcode'
        }
        className="absolute inset-0"
      >
        {state === 'starting' ? (
          <View className="flex-1 bg-ground" />
        ) : (
          <FakeFeed width={width} height={height} />
        )}
        {torch && state !== 'starting' ? <View className="absolute inset-0 bg-ink/10" /> : null}
      </View>

      {variant === 'B' && state !== 'starting' ? (
        // The dimmed surround, in four pieces around the clear frame.
        <View pointerEvents="none" className="absolute inset-0">
          <View className="bg-ground/60" style={{ height: frameTop }} />
          <View className="flex-row" style={{ height: frame.height }}>
            <View className="flex-1 bg-ground/60" />
            <View style={{ width: frame.width }} />
            <View className="flex-1 bg-ground/60" />
          </View>
          <View className="flex-1 bg-ground/60" />
        </View>
      ) : null}

      {state !== 'starting' ? (
        <View
          pointerEvents="none"
          className="absolute inset-x-0 items-center"
          style={{ top: frameTop }}
        >
          <Frame
            variant={variant}
            state={state}
            width={frame.width}
            height={frame.height}
            still={still}
          />
          <View className="mt-grid-2 rounded-full bg-ground/70 px-4 py-2">
            <Text className="text-center font-language-bold text-body text-ink">
              {state === 'read' ? 'Barcode found' : 'Point the camera at the barcode'}
            </Text>
          </View>
        </View>
      ) : null}

      {/* The top bar: close at the leading edge, the torch at the trailing one. */}
      <View
        className="absolute inset-x-0 flex-row items-center justify-between px-page pt-grid-1"
        style={{ top }}
      >
        <FeedButton label="Close" sign={CLOSE_SIGN} onPress={() => router.back()} />
        <Text className="font-language-bold text-body text-ink">Scan barcode</Text>
        <FeedButton
          label="Torch"
          sign={torch ? TORCH_ON : TORCH_OFF}
          selected={torch}
          onPress={() => setTorch(!torch)}
        />
      </View>

      {/* The floating bar: what is being judged. Hidden to see the page as it would stand. */}
      <View className="absolute inset-x-page gap-1 pb-grid-1" style={{ bottom }}>
        {barShown ? (
          <View className="gap-1 rounded-2xl border border-line bg-surface p-2">
            <Chips chips={VARIANTS} chosen={variant} onChoose={setVariant} />
            <Chips
              chips={STATES}
              chosen={state}
              onChoose={(next) => (next === 'read' ? read() : setState(next))}
            />
            <Text className="font-language text-label text-ink-mid">
              {`Reduce Motion ${still ? 'on: the frame is still' : 'off: the frame pulses while it looks'}`}
            </Text>
          </View>
        ) : null}
        <Pressable
          accessibilityRole="button"
          onPress={() => setBarShown(!barShown)}
          className="min-h-target min-w-target items-center justify-center self-center rounded-full bg-ground/70 px-4"
        >
          <Text className="font-language-bold text-label text-ink">
            {barShown ? 'Hide the bar' : 'Show the bar'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
