// THROWAWAY: the Log page as a sheet, opened by Today's round +. See app/prototype/NOTES.md.
import { Stack, useLocalSearchParams } from 'expo-router';
import { SymbolView, type AndroidSymbol, type SFSymbol } from 'expo-symbols';
import { useState, type ReactNode } from 'react';
import { Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { CancelButton } from '@/components/CancelButton';
import { CardSlice } from '@/components/CardSlice';
import { DayRing } from '@/components/DayRing';
import { FoodRow } from '@/components/FoodRow';
import { Input } from '@/components/Input';
import { Hairline } from '@/components/Hairline';
import { usePagePresentation } from '@/components/PageStack';
import { VALID_SIGN } from '@/components/signs';
import { Text } from '@/components/Text';
import { useRipple } from '@/components/useRipple';
import { useTint } from '@/components/useTint';
import type { Food } from '@/domain/food';

type Variant = 'A' | 'B';
type After = 'today' | 'stay';

const VARIANTS: { value: Variant; label: string }[] = [
  { value: 'A', label: 'A the Log page' },
  { value: 'B', label: 'B a choice first' },
];
const AFTERS: { value: After; label: string }[] = [
  { value: 'today', label: 'Logged: back to Today' },
  { value: 'stay', label: 'Logged: stay in the sheet' },
];

const FOODS: Food[] = [
  { id: 1, name: 'Banana', macros: { protein: 1.1, carbohydrate: 23, fat: 0.3, fibre: 2.6 } },
  { id: 2, name: 'Chicken breast', macros: { protein: 31, carbohydrate: 0, fat: 3.6 } },
  { id: 3, name: 'Greek yoghurt', macros: { protein: 10, carbohydrate: 3.6, fat: 0.4 } },
  { id: 4, name: 'Rolled oats', macros: { protein: 13, carbohydrate: 60, fat: 7, fibre: 10 } },
  { id: 5, name: 'Rye bread', macros: { protein: 8.5, carbohydrate: 48, fat: 3.3, fibre: 6 } },
];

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

/** Android's + in its top app bar; iOS draws its own round glass one from the header's items. */
function PlusButton({ onPress }: { onPress: () => void }) {
  const tint = useTint();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Log"
      onPress={onPress}
      android_ripple={useRipple('page')}
      className="min-h-target min-w-target items-center justify-center"
    >
      <SymbolView name={{ ios: 'plus', android: 'add' }} size={24} tintColor={tint.ink} />
    </Pressable>
  );
}

function LoggedLine() {
  const tint = useTint();
  return (
    <View className="flex-row items-center gap-grid-2 rounded-card bg-surface p-grid-2">
      <SymbolView name={VALID_SIGN} size={22} tintColor={tint.valid} />
      <View className="flex-1">
        <Text className="font-language-bold text-body text-ink">Logged: Rolled oats</Text>
        <Text className="font-language text-label text-ink-mid">
          60 g · 220 kcal · 7.8 g protein
        </Text>
      </View>
    </View>
  );
}

function Foods({ onLog, foods }: { onLog: () => void; foods: Food[] }) {
  return (
    <View>
      {foods.map((food, index) => (
        <View key={food.id}>
          {index > 0 ? <Hairline /> : null}
          <CardSlice first={index === 0} last={index === foods.length - 1}>
            <FoodRow food={food} onLog={onLog} />
          </CardSlice>
        </View>
      ))}
    </View>
  );
}

type Sign = { ios: SFSymbol; android: AndroidSymbol };

/** One way to log, with its sign before it and a chevron after. */
function ChoiceRow({ label, icon, onPress }: { label: string; icon: Sign; onPress: () => void }) {
  const tint = useTint();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      android_ripple={useRipple('page')}
      className="min-h-target min-w-target flex-row items-center gap-grid-2 px-grid-2 py-grid-1 ios:active:opacity-60"
    >
      <SymbolView name={icon} size={22} tintColor={tint['ink-mid']} />
      <Text className="flex-1 font-language text-body text-ink">{label}</Text>
      <SymbolView
        name={{ ios: 'chevron.right', android: 'chevron_right' }}
        size={16}
        tintColor={tint['ink-mid']}
      />
    </Pressable>
  );
}

/** The sheet's own bar: its title, and the way out at the top left as every form has it. */
function SheetBar({
  title,
  onClose,
  onBack,
}: {
  title: string;
  onClose: () => void;
  onBack?: () => void;
}) {
  return (
    <View className="min-h-target flex-row items-center px-2 pt-2">
      <CancelButton onPress={onClose} tint={useTint().ink} />
      <Text
        accessibilityRole="header"
        className="flex-1 text-center font-language-bold text-body text-ink"
      >
        {title}
      </Text>
      {onBack ? (
        <Pressable
          accessibilityRole="button"
          onPress={onBack}
          className="min-h-target min-w-target items-center justify-center"
        >
          <Text className="font-language text-body text-ink">Back</Text>
        </Pressable>
      ) : (
        <View className="min-w-target" />
      )}
    </View>
  );
}

function Sheet({
  variant,
  after,
  onClose,
  onLogged,
}: {
  variant: Variant;
  after: After;
  onClose: () => void;
  onLogged: () => void;
}) {
  const [step, setStep] = useState<'choose' | 'foods'>(variant === 'B' ? 'choose' : 'foods');
  const [logged, setLogged] = useState(false);
  const [search, setSearch] = useState('');
  const found = FOODS.filter((food) =>
    food.name.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const log = () => {
    if (after === 'today') onLogged();
    else setLogged(true);
  };
  const choice = (label: string, icon: Sign, onPress: () => void) => (
    <ChoiceRow label={label} icon={icon} onPress={onPress} />
  );
  return (
    // iOS's page sheet stands below the status bar; Android's modal is the whole screen.
    <SafeAreaView
      edges={
        Platform.OS === 'ios' ? ['bottom', 'left', 'right'] : ['top', 'bottom', 'left', 'right']
      }
      className="flex-1 bg-ground"
    >
      {step === 'choose' ? (
        <>
          <SheetBar title="Log" onClose={onClose} />
          <View className="m-page overflow-hidden rounded-card bg-surface">
            {choice('A weighed food', { ios: 'fork.knife', android: 'restaurant' }, () =>
              setStep('foods'),
            )}
            <Hairline />
            {choice('An estimate', { ios: 'pencil', android: 'edit' }, log)}
            <Hairline />
            {choice('Your weight', { ios: 'scalemass', android: 'monitor_weight' }, onClose)}
          </View>
        </>
      ) : (
        <>
          <SheetBar
            title={variant === 'B' ? 'A weighed food' : 'Log'}
            onClose={onClose}
            onBack={variant === 'B' ? () => setStep('choose') : undefined}
          />
          {/* Where the search the user has asked for will stand: under the bar, outside what
              scrolls, so it stays in reach as the list scrolls. */}
          <View className="px-page pt-grid-1">
            <Input
              accessibilityLabel="Search foods"
              placeholder="Search foods"
              value={search}
              onChangeText={setSearch}
              returnKeyType="search"
              className="border border-edge bg-surface-lift"
            />
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerClassName="gap-grid-2 px-page py-grid-2"
          >
            {logged ? <LoggedLine /> : null}
            {variant === 'A' ? (
              <Button label="Log an estimate instead" onPress={log} secondary />
            ) : null}
            <Text accessibilityRole="header" className="font-language-bold text-body text-ink">
              All foods
            </Text>
            <Foods onLog={log} foods={found} />
          </ScrollView>
        </>
      )}
    </SafeAreaView>
  );
}

const Card = ({ children }: { children: ReactNode }) => (
  <View className="gap-grid-2 rounded-card bg-surface p-grid-2">{children}</View>
);

export default function LogModal() {
  const { variant: asked } = useLocalSearchParams<{ variant?: string }>();
  const [variant, setVariant] = useState<Variant>(asked === 'B' ? 'B' : 'A');
  const [after, setAfter] = useState<After>('today');
  const [open, setOpen] = useState(false);
  const [logged, setLogged] = useState(false);
  const openSheet = () => setOpen(true);
  const page = usePagePresentation();
  return (
    <>
      <Stack.Screen
        options={{
          // Today's own bar: its colours, its face and its large title, as a tab's page has them.
          ...page,
          title: 'Today',
          headerRight: () => (Platform.OS === 'ios' ? null : <PlusButton onPress={openSheet} />),
          unstable_headerRightItems: ({ tintColor }) => [
            {
              type: 'button',
              label: 'Log',
              icon: { type: 'sfSymbol', name: 'plus' },
              onPress: openSheet,
              tintColor,
            },
          ],
        }}
      />
      <ScrollView
        className="flex-1 bg-ground"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerClassName="gap-grid-2 px-page pb-16 pt-grid-2"
      >
        <View className="gap-1 rounded-2xl border border-line bg-surface p-2">
          <Chips chips={VARIANTS} chosen={variant} onChoose={setVariant} />
          <Chips chips={AFTERS} chosen={after} onChoose={setAfter} />
          {/* The dev client's gear can stand over the +, so the bar opens the sheet too. */}
          <Chips
            chips={[{ value: 'open', label: 'Open the sheet' }]}
            chosen=""
            onChoose={openSheet}
          />
          <Text className="font-language text-label text-ink-mid">
            The tab bar would lose its Log tab: Today, Foods, Profile.
          </Text>
        </View>
        {logged ? <LoggedLine /> : null}
        <Card>
          <DayRing share={0.62} proteinShare={0.48} standing="within">
            <Text className="font-weighed text-figure text-ink">1,284</Text>
            <Text className="font-language text-label text-ink-mid">kcal left</Text>
          </DayRing>
        </Card>
        <Card>
          <Text className="font-language-bold text-body text-ink">3 entries · 1,036 kcal</Text>
          <Text className="font-language text-body text-ink-mid">
            Breakfast, lunch and a snack.
          </Text>
        </Card>
      </ScrollView>
      <Modal
        visible={open}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setOpen(false)}
      >
        <Sheet
          key={`${variant}-${after}`}
          variant={variant}
          after={after}
          onClose={() => setOpen(false)}
          onLogged={() => {
            setOpen(false);
            setLogged(true);
          }}
        />
      </Modal>
    </>
  );
}
