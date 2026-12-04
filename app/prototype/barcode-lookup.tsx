import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { Button } from '@/components/Button';
import { FieldFrame } from '@/components/FieldFrame';
import { FormField } from '@/components/FormField';
import { useFormPresentation } from '@/components/FormHeader';
import { formFault } from '@/components/formFault';
import { FormPage } from '@/components/FormPage';
import { Input } from '@/components/Input';
import { VALID_SIGN } from '@/components/signs';
import { Text } from '@/components/Text';
import { useFirstFault } from '@/components/useFirstFault';
import { useTint } from '@/components/useTint';

type Variant = 'A' | 'B';
type State =
  | 'blank'
  | 'looking'
  | 'filled'
  | 'typed'
  | 'fibre'
  | 'unknown'
  | 'unanswered'
  | 'existing'
  | 'refused';
type Miss = 'silent' | 'said';
type Fields = {
  name: string;
  protein: string;
  carbohydrate: string;
  fat: string;
  fibre: string;
  abv: string;
};

const BLANK: Fields = { name: '', protein: '', carbohydrate: '', fat: '', fibre: '', abv: '' };

/** Arla's plain skyr as Open Food Facts has it: no fibre stated, 63 kcal on the label. */
const SKYR = { barcode: '5711953068881', name: 'Skyr Natural', protein: '11', carbohydrate: '4', fat: '0.2', fibre: '', abv: '' };
const SKYR_KCAL = 63;

/** Oat biscuits whose 66 g of carbohydrate counts their 6.5 g of fibre in. */
const OATIES = { barcode: '5000168001234', name: 'Digestive Oat Biscuits', protein: '7.1', carbohydrate: '59.5', fat: '20.3', fibre: '6.5', abv: '' };
const OATIES_KCAL = 470;

/** A product nobody has entered: a local bakery's rye bread. */
const RYE = '5701234567890';

const FIELDS = [
  ['name', 'Name'],
  ['protein', 'Protein per 100 g'],
  ['carbohydrate', 'Carbohydrate per 100 g'],
  ['fat', 'Fat per 100 g'],
  ['fibre', 'Fibre per 100 g, optional'],
  ['abv', 'Alcohol % volume, optional'],
] as const;

const VARIANTS: { value: Variant; label: string }[] = [
  { value: 'A', label: 'A · barcode last' },
  { value: 'B', label: 'B · barcode first' },
];
const STATES: { value: State; label: string }[] = [
  { value: 'blank', label: 'Blank' },
  { value: 'looking', label: 'Looking' },
  { value: 'filled', label: 'Filled' },
  { value: 'typed', label: 'Name typed, then filled' },
  { value: 'fibre', label: 'Fibre taken out' },
  { value: 'unknown', label: 'Nobody knows it' },
  { value: 'unanswered', label: 'No answer' },
  { value: 'existing', label: 'Already a food' },
  { value: 'refused', label: 'Camera refused' },
];
const MISSES: { value: Miss; label: string }[] = [
  { value: 'silent', label: 'Miss: silent' },
  { value: 'said', label: 'Miss: said' },
];

const SCAN_SIGN = { ios: 'barcode.viewfinder', android: 'barcode_scanner' } as const;
const FILLED_SIGN = { ios: 'sparkles', android: 'auto_awesome' } as const;
const OFFLINE_SIGN = { ios: 'icloud.slash', android: 'cloud_off' } as const;
const CAMERA_OFF_SIGN = { ios: 'video.slash', android: 'no_photography' } as const;
const UNKNOWN_SIGN = { ios: 'questionmark.circle', android: 'help' } as const;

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

/** A quiet note in the form's card: a sign in `ink-mid`, a bold line, its words, and maybe a way on. */
function Note({
  sign,
  title,
  words,
  action,
}: {
  sign: { ios: string; android: string };
  title: string;
  words?: string;
  action?: { label: string; onPress: () => void };
}) {
  const tint = useTint();
  return (
    <View className="gap-1 rounded-2xl bg-surface-lift p-grid-2">
      <View className="flex-row items-center gap-grid-1">
        <SymbolView name={sign as never} size={20} tintColor={tint['ink-mid']} />
        <Text className="flex-1 font-language-bold text-body text-ink">{title}</Text>
      </View>
      {words ? <Text className="font-language text-label text-ink-mid">{words}</Text> : null}
      {action ? (
        <View className="mt-1">
          <Button label={action.label} onPress={action.onPress} secondary />
        </View>
      ) : null}
    </View>
  );
}

function BarcodePart({
  barcode,
  onBarcode,
  looking,
  onScan,
  onLookUp,
}: {
  barcode: string;
  onBarcode: (typed: string) => void;
  looking: boolean;
  onScan: () => void;
  onLookUp: () => void;
}) {
  const tint = useTint();
  return (
    <View className="gap-grid-1">
      <Pressable
        accessibilityRole="button"
        onPress={onScan}
        className="min-h-target min-w-target flex-row items-center justify-center gap-grid-1 rounded-full border border-accent-edge px-5 ios:active:opacity-60"
      >
        <SymbolView name={SCAN_SIGN} size={22} tintColor={tint['accent-edge']} />
        <Text className="font-language-bold text-body text-accent-edge">Scan barcode</Text>
      </Pressable>
      <FieldFrame label="Barcode, optional">
        <View className="flex-row items-center gap-grid-1">
          <Input
            accessibilityLabel="Barcode, optional"
            value={barcode}
            onChangeText={onBarcode}
            keyboardType="number-pad"
            placeholder="Type a barcode number"
            returnKeyType="search"
            onSubmitEditing={onLookUp}
            className="flex-1 border border-edge bg-surface-lift font-language text-body"
          />
          {looking ? (
            <View className="min-h-target min-w-target flex-row items-center justify-center gap-1 px-3">
              <ActivityIndicator color={tint['ink-mid']} />
              <Text className="font-language text-label text-ink-mid">Looking up…</Text>
            </View>
          ) : (
            <Button label="Look up" onPress={onLookUp} secondary />
          )}
        </View>
      </FieldFrame>
    </View>
  );
}

export default function BarcodeLookupPrototype() {
  const { variant: asked } = useLocalSearchParams<{ variant?: string }>();
  const [variant, setVariant] = useState<Variant>(asked === 'B' ? 'B' : 'A');
  const [state, setShown] = useState<State>('blank');
  const [miss, setMiss] = useState<Miss>('silent');
  const [barcode, setBarcode] = useState('');
  const router = useRouter();
  const tint = useTint();
  const form = useFormPresentation();
  const {
    control,
    reset,
    setValue,
    formState: { errors, isDirty, isSubmitted },
  } = useForm<Fields>({ mode: 'onTouched', defaultValues: BLANK });
  const { scroll, onLayoutOf } = useFirstFault(FIELDS.map(([name]) => name));

  // Each state as the lookup would leave it: a field the user typed is kept, and one they never
  // touched mirrors the newest lookup, blanks included.
  const setState = (state: State) => {
    setShown(state);
    const seed = (fields: Fields) => reset(fields, { keepDirtyValues: true });
    switch (state) {
      case 'blank':
      case 'refused':
        reset(BLANK);
        setBarcode('');
        return;
      case 'looking':
        setBarcode(SKYR.barcode);
        return;
      case 'filled':
      case 'existing': {
        reset(BLANK);
        const { barcode: code, ...fields } = SKYR;
        setBarcode(code);
        seed(fields);
        return;
      }
      case 'typed': {
        reset(BLANK);
        setValue('name', 'Skyr, plain', { shouldDirty: true });
        const { barcode: code, ...fields } = SKYR;
        setBarcode(code);
        seed(fields);
        return;
      }
      case 'fibre': {
        reset(BLANK);
        const { barcode: code, ...fields } = OATIES;
        setBarcode(code);
        seed(fields);
        return;
      }
      case 'unknown':
      case 'unanswered':
        reset(BLANK);
        setBarcode(RYE);
        return;
    }
  };

  const filled = state === 'filled' || state === 'typed' || state === 'fibre';
  const kcal = state === 'fibre' ? OATIES_KCAL : SKYR_KCAL;
  const lookUp = () => {
    setState('looking');
    setTimeout(() => setState('filled'), 1200);
  };

  const notice = filled ? (
    <Note
      sign={FILLED_SIGN}
      title="Filled from Open Food Facts"
      words={
        state === 'fibre'
          ? "Review the values and edit anything that's off. Carbohydrate adjusted from 66.0 g to 59.5 g: Open Food Facts' carbohydrate included the 6.5 g of fibre."
          : "Review the values and edit anything that's off."
      }
    />
  ) : null;

  const outcome =
    state === 'unanswered' ? (
      <Note
        sign={OFFLINE_SIGN}
        title="Couldn't look that up"
        words="The lookup didn't get through, so MacroPilot can't say whether this product is known. Try again in a moment, or fill in the details from the label."
      />
    ) : state === 'unknown' && miss === 'said' ? (
      <Note
        sign={UNKNOWN_SIGN}
        title="Open Food Facts doesn't know this product"
        words="Fill in the details from its label. The barcode is kept with the food."
      />
    ) : state === 'refused' ? (
      <Note
        sign={CAMERA_OFF_SIGN}
        title="Camera access is off"
        words="Turn it on in Settings to scan, or type the barcode below."
        action={{ label: 'Open Settings', onPress: () => undefined }}
      />
    ) : null;

  const barcodePart = (
    <View className="gap-grid-1">
      {variant === 'A' ? (
        <Text className="font-language text-label text-ink-mid">
          Or fill these in from a product&apos;s barcode.
        </Text>
      ) : null}
      {outcome}
      <BarcodePart
        barcode={barcode}
        onBarcode={setBarcode}
        looking={state === 'looking'}
        onScan={lookUp}
        onLookUp={lookUp}
      />
    </View>
  );

  const bar = (
    <View className="gap-1 rounded-2xl border border-line bg-ground p-2">
      <Chips chips={VARIANTS} chosen={variant} onChoose={setVariant} />
      <Chips chips={STATES} chosen={state} onChoose={setState} />
      <Chips chips={MISSES} chosen={miss} onChoose={setMiss} />
      <Text className="font-language text-label text-ink-mid">
        {`Leaving asks “Discard this food?”: ${isDirty ? 'yes, something is typed' : 'no, nothing typed'}`}
      </Text>
    </View>
  );

  if (state === 'existing') {
    return (
      <>
        <Stack.Screen options={form} />
        <FormPage
          title="Add food"
          onCancel={() => router.back()}
          action="Back to foods"
          onAction={() => setState('blank')}
        >
          {bar}
          <View className="gap-1">
            <View className="flex-row items-center gap-grid-1">
              <SymbolView name={VALID_SIGN} size={20} tintColor={tint.valid} />
              <Text className="flex-1 font-language-bold text-body text-ink">
                Already in your foods
              </Text>
            </View>
            <Text className="font-language text-body text-ink">Skyr Natural</Text>
            <Text className="font-language text-label text-ink-mid">
              63 kcal · 11 g protein per 100 g
            </Text>
          </View>
        </FormPage>
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={form} />
      <FormPage
        title="Add food"
        onCancel={() => router.back()}
        fault={formFault({ errors, isSubmitted })}
        action="Save food"
        onAction={() => setState('blank')}
        scroll={scroll}
      >
        {bar}
        {variant === 'B' ? barcodePart : null}
        {notice}
        {FIELDS.map(([name, label]) => (
          <View key={name} onLayout={onLayoutOf(name)}>
            <FormField
              control={control}
              name={name}
              label={label}
              keyboardType={name === 'name' ? undefined : 'decimal-pad'}
            />
          </View>
        ))}
        {filled ? (
          <Text className="font-language text-label text-ink-mid">
            {`Stated on the label: ${kcal} kcal per 100 g. Calories are worked out from the macros above.`}
          </Text>
        ) : null}
        {variant === 'A' ? barcodePart : null}
      </FormPage>
    </>
  );
}
