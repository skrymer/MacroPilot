import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { useController, useForm } from 'react-hook-form';
import { View } from 'react-native';
import { z } from 'zod';

import { Button } from '@/components/Button';
import { CameraOffNote } from '@/components/CameraOffNote';
import { grams } from '@/components/figures';
import { foodForm, foodOf } from '@/components/foodForm';
import { formFault } from '@/components/formFault';
import { FormField } from '@/components/FormField';
import { FormPage } from '@/components/FormPage';
import { per100gWords } from '@/components/per100gWords';
import { useDiscard } from '@/components/useDiscard';
import { useFirstFault } from '@/components/useFirstFault';
import { useScanner } from '@/components/ScannerContext';
import { VALID_SIGN } from '@/components/signs';
import { Text } from '@/components/Text';
import { TagsField } from '@/components/TagsField';
import { useSave } from '@/components/useSave';
import { useTint } from '@/components/useTint';
import { toggled } from '@/components/toggled';
import type { Food } from '@/domain/food';
import { shownName } from '@/domain/shownName';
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
  // Every Tag, one no food carries included (Manage tags keeps it).
  const { tags } = useTags();
  const router = useRouter();
  const {
    control,
    handleSubmit,
    setError,
    resetField,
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
  const { scroll, onLayoutOf, show } = useFirstFault(FIELDS.map(([name]) => name));
  const save = useSave({
    form: { handleSubmit, setError },
    write: (said) =>
      store.add({ ...foodOf(said), barcode: said.barcode || undefined }, said.chosen),
    failed: 'Could not add food. What you typed is still here.',
    leave: () => {
      letGo();
      leave();
    },
    onRefused: show,
  });
  const [cameraOff, setCameraOff] = useState(false);
  const scan = async () => {
    const access = await scanner.camera();
    setCameraOff(access === 'refused');
    if (access === 'refused') return;
    const read = await scanner.scan();
    if (!read) return;
    // The Foods first (ADR 0015): a barcode a Food carries adds nothing.
    const kept = await store.findByBarcode(read);
    if (kept) {
      setAlready(kept);
      return;
    }
    // The barcode is the form's default, not something typed: a scan alone is not discarded (PRD #317).
    resetField('barcode', { defaultValue: read });
  };
  const [already, setAlready] = useState<Food>();
  const tint = useTint();

  if (already) {
    const words = per100gWords(already.macros);
    return (
      <FormPage
        title="Add food"
        onCancel={leave}
        action="Back to foods"
        // Nothing is added, so nothing typed is lost by it: the X alone asks (#324).
        onAction={() => {
          letGo();
          leave();
        }}
      >
        <View>
          <View className="flex-row items-center gap-grid-1">
            <SymbolView name={VALID_SIGN} size={20} tintColor={tint.valid} />
            <Text className="flex-1 font-language-bold text-body text-ink">
              Already in your foods
            </Text>
          </View>
          <Text className="font-language text-body text-ink">{shownName(already.name)}</Text>
          <Text className="font-language text-label text-ink-mid">
            {`${words.figure} · ${words.detail}`}
          </Text>
        </View>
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
      <Button
        label={barcode ? 'Scan again' : 'Scan barcode'}
        sign={{ ios: 'barcode.viewfinder', android: 'barcode_scanner' }}
        secondary
        onPress={() => void scan()}
      />
      {cameraOff ? <CameraOffNote onOpenSettings={() => void scanner.openSettings()} /> : null}
      {barcode ? (
        <Text className="font-language text-label text-ink-mid">{`Barcode ${barcode}`}</Text>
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
