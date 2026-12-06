import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useController, useForm } from 'react-hook-form';
import { View } from 'react-native';
import { z } from 'zod';

import { AlreadyInFoods } from '@/components/AlreadyInFoods';
import { Button } from '@/components/Button';
import { CameraOffNote } from '@/components/CameraOffNote';
import { grams } from '@/components/figures';
import { foodForm, foodOf, formOf } from '@/components/foodForm';
import { formFault } from '@/components/formFault';
import { FormField } from '@/components/FormField';
import { FormPage } from '@/components/FormPage';
import { FilledNote, LookingUp, LookupNote, StatedKcal } from '@/components/LookupLines';
import { lookUp, type LookupOutcome } from '@/components/lookUp';
import { useProductLookup } from '@/components/ProductLookupContext';
import { useDiscard } from '@/components/useDiscard';
import { useFirstFault } from '@/components/useFirstFault';
import { useScanner } from '@/components/ScannerContext';
import { Text } from '@/components/Text';
import { TagsField } from '@/components/TagsField';
import { useSave } from '@/components/useSave';
import { toggled } from '@/components/toggled';
import type { ProductOffered } from '@/domain/product';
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

/** Add food as it opens: nothing typed, nothing chosen. */
const BLANK: z.input<typeof addFoodForm> = {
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
};

export default function AddFood() {
  const store = useFoodStore();
  const scanner = useScanner();
  const products = useProductLookup();
  // Every Tag, one no food carries included (Manage tags keeps it).
  const { tags } = useTags();
  const router = useRouter();
  const {
    control,
    handleSubmit,
    setError,
    resetField,
    reset,
    formState: { errors, isDirty, isSubmitting, isSubmitted },
  } = useForm({
    mode: 'onTouched',
    resolver: zodResolver(addFoodForm),
    defaultValues: BLANK,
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
  const [looking, setLooking] = useState(false);
  // How the last lookup ended (CONTEXT.md, **Lookup**): a Food carries the barcode, a product fills the
  // form, or an empty-handed end that is told in a note.
  // An outage on the barcode the form is filled from keeps that fill, so it carries the product (#363).
  const [answer, setAnswer] = useState<
    LookupOutcome | { kind: 'no answer'; filled: ProductOffered }
  >();
  // The product the form was last filled from: an outage for its barcode says nothing against it.
  const filled = useRef<ProductOffered>(undefined);
  // Leaving Add food cancels a lookup in flight, so a late answer fills no form (ADR 0015).
  const lookingUp = useRef<AbortController>(undefined);
  useEffect(() => () => lookingUp.current?.abort(), []);
  const scan = async () => {
    const access = await scanner.camera();
    setCameraOff(access === 'refused');
    if (access === 'refused') return;
    const read = await scanner.scan();
    if (!read) return;
    // The barcode is the form's default, not something typed: a scan alone is not discarded (PRD #317).
    // It is kept at once, so a Save food pressed while the lookup runs keeps it.
    resetField('barcode', { defaultValue: read });
    // The Foods first, then Open Food Facts (ADR 0015): a barcode a Food carries adds nothing.
    setLooking(true);
    // The last lookup's note is about the last barcode, and says nothing of this one while it runs.
    setAnswer(undefined);
    lookingUp.current = new AbortController();
    const outcome = await lookUp(read, {
      foods: store,
      products,
      signal: lookingUp.current.signal,
    });
    setLooking(false);
    // A Food that carries the barcode fills nothing. Otherwise a product's figures, or none, become the
    // form's defaults over a blank form: what the user typed or chose stays theirs and still asks before
    // it is discarded, and an earlier product's untouched figures go (ADR 0009).
    const kept =
      outcome.kind === 'no answer' && filled.current?.barcode === read ? filled.current : undefined;
    if (outcome.kind !== 'already' && !kept) {
      const figures = outcome.kind === 'found' ? formOf(outcome.product) : {};
      reset({ ...BLANK, ...figures, barcode: read }, { keepDirtyValues: true });
    }
    filled.current = outcome.kind === 'found' ? outcome.product : kept;
    setAnswer(kept ? { kind: 'no answer', filled: kept } : outcome);
  };

  const filledFrom =
    answer?.kind === 'found'
      ? answer.product
      : answer && 'filled' in answer
        ? answer.filled
        : undefined;
  if (answer?.kind === 'already') {
    return (
      <FormPage title="Add food" onCancel={leave} action="Back to foods" onAction={close}>
        <AlreadyInFoods food={answer.food} />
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
      {answer?.kind === 'not known' || answer?.kind === 'no answer' ? (
        <LookupNote kind={answer.kind} />
      ) : null}
      {looking ? (
        <LookingUp />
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
      {filledFrom ? <FilledNote product={filledFrom} /> : null}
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
      {filledFrom?.statedKcal === undefined ? null : (
        <StatedKcal calories={filledFrom.statedKcal} />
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
