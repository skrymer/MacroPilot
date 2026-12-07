import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { CardSlice } from '@/components/CardSlice';
import { FieldFrame } from '@/components/FieldFrame';
import { FoodRow } from '@/components/FoodRow';
import { FormHeader, useFormPresentation } from '@/components/FormHeader';
import { FormPage } from '@/components/FormPage';
import { Hairline } from '@/components/Hairline';
import { Input } from '@/components/Input';
import { QuietNote } from '@/components/QuietNote';
import { TagsField } from '@/components/TagsField';
import { Text } from '@/components/Text';
import { grams, kcal } from '@/components/figures';
import { toggled } from '@/components/toggled';
import { useRipple } from '@/components/useRipple';
import { caloriesPer100g, type Food, type Macros } from '@/domain/food';

// PROTOTYPE (throwaway): how a Food is edited. Fake data; nothing is stored.

const BEANS: Food = {
  id: 1,
  name: 'Kidney beans, drained',
  macros: { protein: 7.6, carbohydrate: 12.7, fat: 0.6, fibre: 6.4 },
  barcode: '9300601123456',
};
const NUTELLA: Food = {
  id: 2,
  name: 'Nutella',
  macros: { protein: 6.3, carbohydrate: 57.5, fat: 30 },
};

/** The chilli's other Ingredients' calories, and its weights, so the beans' share can move. */
const CHILLI_REST_KCAL = 653 + 178 + 59 + 135;
const BEANS_G = 400;
const CHILLI_COOKED = 1520;

const chilliKcalPer100g = (beans: Macros) =>
  ((CHILLI_REST_KCAL + (caloriesPer100g(beans) * BEANS_G) / 100) * 100) / CHILLI_COOKED;

const FIELDS = [
  ['protein', `Protein per ${grams(100)}`],
  ['carbohydrate', `Carbohydrate per ${grams(100)}`],
  ['fat', `Fat per ${grams(100)}`],
  ['fibre', `Fibre per ${grams(100)}, optional`],
] as const;

type Field = (typeof FIELDS)[number][0];
type State = 'foods' | 'edit';

const said = (typed: string) => (typed.trim() === '' ? undefined : Number.parseFloat(typed));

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

export default function EditFoodPrototype() {
  const router = useRouter();
  const presentation = useFormPresentation();
  const [state, setState] = useState<State>('foods');
  const [name, setName] = useState(BEANS.name);
  const [typed, setTyped] = useState<Record<Field, string>>({
    protein: '7.6',
    carbohydrate: '12.7',
    fat: '0.6',
    fibre: '6.4',
  });
  const [chosen, setChosen] = useState<string[]>(['Dinner']);
  const [newTag, setNewTag] = useState('');
  const leave = () => router.back();
  const reset = () => {
    setName(BEANS.name);
    setTyped({ protein: '7.6', carbohydrate: '12.7', fat: '0.6', fibre: '6.4' });
  };
  const macros: Macros = {
    protein: said(typed.protein) ?? 0,
    carbohydrate: said(typed.carbohydrate) ?? 0,
    fat: said(typed.fat) ?? 0,
    fibre: said(typed.fibre),
  };
  const moved = FIELDS.some(([field]) => said(typed[field]) !== BEANS.macros[field]);
  const before = chilliKcalPer100g(BEANS.macros);
  const after = chilliKcalPer100g(macros);
  const bar = (
    <View className="gap-grid-1 rounded-card border border-edge p-grid-1">
      <View className="flex-row flex-wrap gap-grid-1">
        <Chip label="Foods" on={state === 'foods'} onPress={() => setState('foods')} />
        <Chip
          label="Edit, as it opens"
          on={state === 'edit' && !moved}
          onPress={() => {
            reset();
            setState('edit');
          }}
        />
        <Chip
          label="Edit, carbohydrate 22"
          on={state === 'edit' && moved}
          onPress={() => {
            setTyped({ ...typed, carbohydrate: '22' });
            setState('edit');
          }}
        />
      </View>
    </View>
  );

  if (state === 'foods') {
    return (
      <>
        {/* One presentation in every state: changing it remounts the page and loses the state. */}
        <Stack.Screen options={presentation} />
        <FormHeader title="Foods" onCancel={leave} />
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          className="flex-1 bg-ground"
          contentContainerClassName="gap-grid-2 px-page py-grid-2"
        >
          {bar}
          <Text className="font-language text-label text-ink-mid">
            Press a food to edit it; swipe it left to delete it.
          </Text>
          <View>
            <CardSlice first last={false}>
              <FoodRow food={{ ...BEANS, name }} onLog={() => setState('edit')} />
            </CardSlice>
            <Hairline />
            <CardSlice first={false} last>
              <FoodRow food={NUTELLA} onLog={() => undefined} />
            </CardSlice>
          </View>
        </ScrollView>
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={presentation} />
      <FormPage
        title="Edit food"
        onCancel={() => setState('foods')}
        line={
          moved ? (
            <Text className="text-center font-language text-label text-ink-mid">
              Food you’ve already logged keeps the figures it was logged with.
            </Text>
          ) : undefined
        }
        action="Save changes"
        onAction={() => setState('foods')}
      >
        {bar}
        <Text className="font-language text-label text-ink-mid">{`Barcode ${BEANS.barcode}`}</Text>
        <FieldFrame label="Name">
          <Input
            accessibilityLabel="Name"
            value={name}
            onChangeText={setName}
            className="border border-edge bg-surface-lift font-language text-body"
          />
        </FieldFrame>
        {FIELDS.map(([field, label]) => (
          <FieldFrame key={field} label={label}>
            <Input
              accessibilityLabel={label}
              value={typed[field]}
              onChangeText={(text) => setTyped({ ...typed, [field]: text })}
              keyboardType="decimal-pad"
              className="border border-edge bg-surface-lift font-language text-body"
            />
          </FieldFrame>
        ))}
        {moved ? (
          <QuietNote
            sign={{ ios: 'fork.knife', android: 'restaurant' }}
            title={
              <Text className="font-language-bold text-body text-ink">Also updates 1 recipe</Text>
            }
          >
            <Text className="font-language text-body text-ink">Chilli con carne</Text>
            <Text className="font-language text-label text-ink-mid">
              {`${kcal(before)} → ${kcal(after)} per ${grams(100)}`}
            </Text>
          </QuietNote>
        ) : null}
        <TagsField
          offered={['Breakfast', 'Dinner', 'Batch cook']}
          chosen={chosen}
          typed={newTag}
          onType={setNewTag}
          onToggle={(tag) => setChosen([...toggled(chosen, tag)])}
          onAdd={() => setNewTag('')}
        />
      </FormPage>
    </>
  );
}
