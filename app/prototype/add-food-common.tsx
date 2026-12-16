import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Button } from '@/components/Button';
import { CardSlice } from '@/components/CardSlice';
import { FieldFrame } from '@/components/FieldFrame';
import { FilterField } from '@/components/FilterField';
import { FoodRow } from '@/components/FoodRow';
import { Hairline } from '@/components/Hairline';
import { Input } from '@/components/Input';
import { NothingFound } from '@/components/NothingFound';
import { QuietNote } from '@/components/QuietNote';
import { Text } from '@/components/Text';
import { TextAction } from '@/components/TextAction';
import { inNameOrder, type Food, type Macros } from '@/domain/food';
import { narrowFoods } from '@/domain/foodFilter';

import { CATALOG, COMMON_ICON, Card, Choice } from './common-foods';

// PROTOTYPE (throwaway): Add food filled from a Common food. Fake data; nothing is stored, no clock
// is read. The figures are plausible per 100 g, not the AFCD's own.

type Variant = 'A' | 'B';
type Source = 'common' | 'afcd';

const FIELDS = [
  ['protein', 'Protein per 100 g'],
  ['carbohydrate', 'Carbohydrate per 100 g'],
  ['fat', 'Fat per 100 g'],
  ['fibre', 'Fibre per 100 g, optional'],
] as const;

type Typed = Record<'name' | (typeof FIELDS)[number][0] | 'abv', string>;

const BLANK: Typed = { name: '', protein: '', carbohydrate: '', fat: '', fibre: '', abv: '' };

const text = (figure?: number) => (figure === undefined ? '' : String(figure));

function filled({ name, macros }: { name: string; macros: Macros }): Typed {
  return {
    name,
    protein: text(macros.protein),
    carbohydrate: text(macros.carbohydrate),
    fat: text(macros.fat),
    fibre: text(macros.fibre),
    abv: '',
  };
}

function Field({
  label,
  value,
  onChange,
  decimal,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  decimal?: boolean;
}) {
  return (
    <FieldFrame label={label}>
      <Input
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        keyboardType={decimal ? 'decimal-pad' : undefined}
        autoCorrect={false}
        className="border border-edge bg-surface-lift font-language text-body"
      />
    </FieldFrame>
  );
}

/** Variant A's suggestions, straight under *Name*. */
function Suggestions({ foods, onPick }: { foods: Food[]; onPick: (food: Food) => void }) {
  return (
    <View className="overflow-hidden rounded-card border border-edge">
      <Text className="px-grid-2 pt-grid-1 font-language text-label text-ink-mid">
        Common foods
      </Text>
      {foods.map((food, index) => (
        <View key={food.id}>
          {index > 0 ? <Hairline /> : null}
          <CardSlice first={false} last={false}>
            <FoodRow food={food} onLog={() => onPick(food)} verb="Fill with" />
          </CardSlice>
        </View>
      ))}
    </View>
  );
}

export default function AddFoodCommonPrototype() {
  const { variant: asked } = useLocalSearchParams<{ variant?: string }>();
  const [variant, setVariant] = useState<Variant>(asked === 'B' ? 'B' : 'A');
  const [source, setSource] = useState<Source>('common');
  const [yours, setYours] = useState<'none' | 'broccoli'>('none');
  const [typed, setTyped] = useState<Typed>(BLANK);
  const [filledFrom, setFilledFrom] = useState<string>();
  const [picking, setPicking] = useState(false);
  const [query, setQuery] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [saved, setSaved] = useState<string>();

  const catalog: Food[] = inNameOrder(
    CATALOG.filter(({ id }) => !(yours === 'broccoli' && id === 1001)).map(
      ({ id, short, macros }) => ({ id, name: short, macros }),
    ),
  );
  const name = typed.name.trim();
  // Offered while a name of two letters or more is typed and the form is not already filled from it.
  const suggested =
    variant === 'A' && name.length >= 2 && name !== filledFrom
      ? narrowFoods(catalog, name).slice(0, 5)
      : [];

  const fill = (food: Food) => {
    setTyped(filled(food));
    setFilledFrom(food.name);
    setPicking(false);
    setQuery('');
  };
  const start = () => {
    setTyped(BLANK);
    setFilledFrom(undefined);
    setTags([]);
    setPicking(false);
    setQuery('');
  };

  const bar = (
    <View className="gap-grid-1 rounded-card border border-edge p-grid-1">
      <Choice
        title="Variant"
        options={[
          ['A', 'A: under Name'],
          ['B', 'B: its own button'],
        ]}
        value={variant}
        onChange={(v) => {
          setVariant(v);
          start();
          setSaved(undefined);
        }}
      />
      <Choice
        title="Note"
        options={[
          ['common', 'Filled from a common food'],
          ['afcd', 'Filled from the AFCD'],
        ]}
        value={source}
        onChange={setSource}
      />
      <Choice
        title="Your Foods"
        options={[
          ['none', 'No broccoli'],
          ['broccoli', 'Broccoli already yours'],
        ]}
        value={yours}
        onChange={setYours}
      />
    </View>
  );

  if (picking) {
    const listed = query.trim() ? narrowFoods(catalog, query.trim()) : catalog;
    return (
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        className="flex-1 bg-ground"
        contentContainerClassName="gap-grid-2 px-page py-grid-2"
      >
        {bar}
        <TextAction label="‹ Add food" onPress={() => setPicking(false)} />
        <Text accessibilityRole="header" className="font-language-bold text-title text-ink">
          Common foods
        </Text>
        <FilterField label="Filter common foods" query={query} onChange={setQuery} />
        {listed.length > 0 ? (
          <Card
            title={query.trim() ? 'Matching common foods' : 'All common foods'}
            icon={COMMON_ICON}
            foods={listed}
            onPick={fill}
          />
        ) : (
          <NothingFound words={`No common foods match “${query.trim()}”.`} />
        )}
      </ScrollView>
    );
  }

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      className="flex-1 bg-ground"
      contentContainerClassName="gap-grid-2 px-page py-grid-2"
    >
      {bar}
      <Text accessibilityRole="header" className="font-language-bold text-title text-ink">
        Add food
      </Text>
      {saved ? (
        <Text className="font-language text-body text-ink-mid">{`Saved ${saved} to Foods (the prototype stays on the form).`}</Text>
      ) : null}
      <Button
        label="Scan barcode"
        sign={{ ios: 'barcode.viewfinder', android: 'barcode_scanner' }}
        secondary
        onPress={() => {}}
      />
      {variant === 'B' ? (
        <Button
          label="Fill from a common food"
          sign={COMMON_ICON}
          secondary
          onPress={() => setPicking(true)}
        />
      ) : null}
      {filledFrom ? (
        <QuietNote
          sign={COMMON_ICON}
          title={
            <Text className="flex-1 font-language-bold text-body text-ink">
              {source === 'common'
                ? 'Filled from a common food'
                : 'Filled from the Australian Food Composition Database'}
            </Text>
          }
        >
          <Text className="font-language text-label text-ink-mid">
            Review the values and edit anything that’s off.
          </Text>
        </QuietNote>
      ) : null}
      <Field label="Name" value={typed.name} onChange={(v) => setTyped({ ...typed, name: v })} />
      {suggested.length > 0 ? <Suggestions foods={suggested} onPick={fill} /> : null}
      {FIELDS.map(([key, label]) => (
        <Field
          key={key}
          label={label}
          value={typed[key]}
          onChange={(v) => setTyped({ ...typed, [key]: v })}
          decimal
        />
      ))}
      <Field
        label="Alcohol % volume, optional"
        value={typed.abv}
        onChange={(v) => setTyped({ ...typed, abv: v })}
        decimal
      />
      <View className="gap-grid-1">
        <Text className="font-language text-label text-ink-mid">
          Tags · the field as it is today
        </Text>
        <View className="flex-row flex-wrap gap-grid-1">
          {['Dinner', 'Lunch', 'Veg'].map((tag) => (
            <Button
              key={tag}
              label={tags.includes(tag) ? `✓ ${tag}` : tag}
              secondary={!tags.includes(tag)}
              onPress={() =>
                setTags(tags.includes(tag) ? tags.filter((t) => t !== tag) : [...tags, tag])
              }
            />
          ))}
        </View>
      </View>
      <Button
        label="Save food"
        onPress={() => {
          setSaved(typed.name.trim() || 'the food');
          start();
        }}
      />
    </ScrollView>
  );
}
