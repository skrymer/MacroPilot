import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useRef, useState } from 'react';
import { useController, useForm } from 'react-hook-form';
import { ActivityIndicator, View } from 'react-native';
import { z } from 'zod';

import { AlreadyInFoods } from '@/components/AlreadyInFoods';
import { Button } from '@/components/Button';
import { CameraOffNote } from '@/components/CameraOffNote';
import { grams, kcal } from '@/components/figures';
import { foodForm, foodOf } from '@/components/foodForm';
import { formFault } from '@/components/formFault';
import { FormField } from '@/components/FormField';
import { FormPage } from '@/components/FormPage';
import { lookUp } from '@/components/lookUp';
import { useProductLookup } from '@/components/ProductLookupContext';
import { useDiscard } from '@/components/useDiscard';
import { useFirstFault } from '@/components/useFirstFault';
import { useScanner } from '@/components/ScannerContext';
import { Text } from '@/components/Text';
import { TagsField } from '@/components/TagsField';
import { useSave } from '@/components/useSave';
import { useTint } from '@/components/useTint';
import { toggled } from '@/components/toggled';
import type { Food } from '@/domain/food';
import { knownTag } from '@/domain/tag';
import { useFoodStore } from '@/storage/FoodStoreContext';
import { useTags } from '@/storage/useTags';

const FIELDS = [
  ['name', 'Name'],
  ['protein', `Protein per ${grams(100)}`],
  ['carbohydrate', `Carbohydrate per ${grams(100)}`],
  ['fat', `Fat per ${grams(100)}`],
  ['fibre', `Fibre per ${grams(100)}, optional`],
  ['abv', 'Alcohol % volume, optional'],
] as const;

// The chosen Tags, the New tags and the New tag's text are the form's, so leaving after changing
// only them asks too. So is the barcode scanned, so a failed save keeps it.
const addFoodForm = foodForm.extend({
  chosen: z.array(z.string()),
  newTags: z.array(z.string()),
  newTag: z.string(),
  barcode: z.string(),
});

export default function AddFood() {
  const store = useFoodStore();
  const scanner = useScanner();
  const products = useProductLookup();
  const tint = useTint();
  // Every Tag, one no food carries included (Manage tags keeps it).
  const { tags } = useTags();
  const router = useRouter();
  const {
    control,
    handleSubmit,
    setError,
    resetField,
    reset,
    getValues,
    formState: { errors, isDirty, isSubmitting, isSubmitted },
  } = useForm({
    mode: 'onTouched',
    resolver: zodResolver(addFoodForm),
    defaultValues: {
      name: '',
      protein: '',
      carbohydrate: '',
      fat: '',
      fibre: '',
      abv: '',
      chosen: [],
      newTags: [],
      newTag: '',
      barcode: '',
    },
  });
  const {
    field: { value: newTag, onChange: typeNewTag },
  } = useController({ control, name: 'newTag' });
  const {
    field: { value: chosen, onChange: choose },
  } = useController({ control, name: 'chosen' });
  // A New tag is kept with the food, so it is offered from here until then.
  const {
    field: { value: added, onChange: setAdded },
  } = useController({ control, name: 'newTags' });
  const {
    field: { value: barcode },
  } = useController({ control, name: 'barcode' });
  const offered = [...(Array.isArray(tags) ? tags : []).map(({ name }) => name), ...added];
  // What is being saved is not there to be discarded.
  const letGo = useDiscard(isDirty && !isSubmitting, 'Discard this food?');
  const leave = () => router.dismissTo('/foods');
  // Saved, or nothing to add: what was typed is not lost by leaving, so nothing asks.
  const close = () => {
    letGo();
    leave();
  };
  const { scroll, onLayoutOf, show } = useFirstFault(FIELDS.map(([name]) => name));
  const save = useSave({
    form: { handleSubmit, setError },
    write: (said) =>
      store.add({ ...foodOf(said), barcode: said.barcode || undefined }, said.chosen),
    failed: 'Could not add food. What you typed is still here.',
    leave: close,
    onRefused: show,
  });
  const [cameraOff, setCameraOff] = useState(false);
  const [already, setAlready] = useState<Food>();
  const [looking, setLooking] = useState(false);
  const [filled, setFilled] = useState(false);
  const [statedKcal, setStatedKcal] = useState<number>();
  // Leaving Add food cancels a lookup in flight, so a late answer fills no form (ADR 0015).
  const lookingUp = useRef<AbortController>(undefined);
  useEffect(() => () => lookingUp.current?.abort(), []);
  const scan = async () => {
    const access = await scanner.camera();
    setCameraOff(access === 'refused');
    if (access === 'refused') return;
    const read = await scanner.scan();
    if (!read) return;
    // The Foods first, then Open Food Facts (ADR 0015): a barcode a Food carries adds nothing.
    setLooking(true);
    lookingUp.current = new AbortController();
    const outcome = await lookUp(read, {
      foods: store,
      products,
      signal: lookingUp.current.signal,
    });
    setLooking(false);
    if (outcome.kind === 'already') {
      setAlready(outcome.food);
      return;
    }
    if (outcome.kind === 'found') {
      const figure = (grams?: number) => (grams === undefined ? '' : String(grams));
      const { product } = outcome;
      // The product becomes the form's defaults, what the user typed kept (ADR 0009).
      reset(
        {
          ...getValues(),
          name: product.name,
          protein: figure(product.protein),
          carbohydrate: figure(product.carbohydrate),
          fat: figure(product.fat),
          fibre: figure(product.fibre),
          abv: figure(product.abv),
          barcode: read,
        },
        { keepDirtyValues: true },
      );
      setFilled(true);
      setStatedKcal(product.statedKcal);
      return;
    }
    // The barcode is the form's default, not something typed: a scan alone is not discarded (PRD #317).
    resetField('barcode', { defaultValue: read });
  };

  if (already) {
    return (
      <FormPage title="Add food" onCancel={leave} action="Back to foods" onAction={close}>
        <AlreadyInFoods food={already} />
      </FormPage>
    );
  }

  return (
    <FormPage
      title="Add food"
      onCancel={leave}
      fault={formFault({ errors, isSubmitted })}
      action="Save food"
      onAction={save}
      scroll={scroll}
    >
      {looking ? (
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="Looking up…"
          className="min-h-target flex-row items-center justify-center gap-grid-1"
        >
          <ActivityIndicator color={tint['ink-mid']} />
          <Text className="font-language text-body text-ink-mid">Looking up…</Text>
        </View>
      ) : (
        <Button
          label={barcode ? 'Scan again' : 'Scan barcode'}
          sign={{ ios: 'barcode.viewfinder', android: 'barcode_scanner' }}
          secondary
          onPress={() => void scan()}
        />
      )}
      {cameraOff ? <CameraOffNote onOpenSettings={() => void scanner.openSettings()} /> : null}
      {barcode ? (
        <Text className="font-language text-label text-ink-mid">{`Barcode ${barcode}`}</Text>
      ) : null}
      {filled ? (
        <View className="gap-grid-1 rounded-card bg-surface-lift p-grid-2">
          <View className="flex-row items-center gap-grid-1">
            <SymbolView
              name={{ ios: 'sparkles', android: 'auto_awesome' }}
              size={20}
              tintColor={tint['ink-mid']}
            />
            <Text className="flex-1 font-language-bold text-body text-ink">
              Filled from Open Food Facts
            </Text>
          </View>
          <Text className="font-language text-label text-ink-mid">
            Review the values and edit anything that’s off.
          </Text>
        </View>
      ) : null}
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
      {statedKcal === undefined ? null : (
        <Text className="font-language text-label text-ink-mid">
          {`Stated on the label: ${kcal(statedKcal)} per ${grams(100)}. Calories are worked out from the macros above.`}
        </Text>
      )}
      <TagsField
        offered={offered}
        chosen={chosen}
        typed={newTag}
        onType={typeNewTag}
        onAdd={(typed) => {
          const kept = knownTag(offered, typed);
          if (!kept) setAdded([...added, typed]);
          const name = kept ?? typed;
          // Keeps the form's Tags free of repeats; a toggle and the store would both bear one.
          if (!chosen.includes(name)) choose([...chosen, name]);
        }}
        onToggle={(name) => choose(toggled(chosen, name))}
      />
    </FormPage>
  );
}
