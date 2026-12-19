import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useController } from 'react-hook-form';
import { View } from 'react-native';
import { z } from 'zod';

import { AlreadyInFoods } from '@/components/AlreadyInFoods';
import { Button } from '@/components/Button';
import { HEADING_ICON } from '@/components/CardHeading';
import { CameraOffNote } from '@/components/CameraOffNote';
import {
  FOOD_FIELD_NAMES,
  FOOD_FIELDS,
  foodOf,
  formOf,
  formOfFood,
  taggedFoodForm,
} from '@/components/foodForm';
import { FormField } from '@/components/FormField';
import { FormPage } from '@/components/FormPage';
import {
  CommonFilledNote,
  FilledNote,
  LookingUp,
  LookupNote,
  StatedKcal,
} from '@/components/LookupLines';
import { FormTags } from '@/components/FormTags';
import { NO_TAGS } from '@/components/tagFields';
import { Text } from '@/components/Text';
import { useFormSave } from '@/components/useSave';
import { useTrimForm } from '@/components/useTrimForm';
import { lookUp, type LookupOutcome } from '@/device/lookUp';
import { useProductLookup } from '@/device/ProductLookupContext';
import { useScanner } from '@/device/ScannerContext';
import { commonFoodByKey } from '@/domain/commonFood';
import { filledAfter } from '@/domain/openFoodFacts';
import type { ProductOffered } from '@/domain/product';
import { useFoodStore } from '@/storage/FoodStoreContext';

// The barcode scanned is the form's too, so a failed save keeps it.
const addFoodForm = taggedFoodForm.extend({ barcode: z.string() });

/** Add food as it opens: nothing typed, nothing chosen. */
const BLANK: z.input<typeof addFoodForm> = {
  name: '',
  protein: '',
  carbohydrate: '',
  fat: '',
  fibre: '',
  abv: '',
  ...NO_TAGS,
  barcode: '',
};

/**
 * Add food's route params. Opened from Add ingredient, it is left back to that list; opened from Foods,
 * to Foods. `common` is the AFCD key of the Common food picked on the catalog page.
 */
type AddFoodParams = { then?: string; common?: string };

export default function AddFood() {
  const store = useFoodStore();
  const scanner = useScanner();
  const products = useProductLookup();
  const router = useRouter();
  // Add food's own route, whose params change even while the scanner page still stands over it.
  const navigation = useNavigation<{ setParams: (params: Partial<AddFoodParams>) => void }>();
  const form = useTrimForm(addFoodForm, BLANK, FOOD_FIELD_NAMES);
  const { control, resetField, reset, fault, scroll, onLayoutOf } = form;
  const {
    field: { value: barcode },
  } = useController({ control, name: 'barcode' });
  const { then, common } = useLocalSearchParams<AddFoodParams>();
  // The Common food the form stands filled from, whose key the Food is saved with.
  const filledCommon = commonFoodByKey(common);
  // The Common food picked fills the form as a product found does: its name and Macros become the
  // form's defaults over a blank form, and what the user typed or chose stays theirs. A barcode scanned
  // goes, as the form's default and not typed: a Food from the catalog carries none (CONTEXT.md,
  // **Common food**). The product's fill it takes down below.
  useEffect(() => {
    if (filledCommon) {
      reset({ ...BLANK, ...formOfFood(filledCommon) }, { keepDirtyValues: true });
    }
  }, [filledCommon, reset]);
  const leave = () => (then === 'back' ? router.back() : router.dismissTo('/foods'));
  const save = useFormSave({
    form,
    discard: 'Discard this food?',
    write: (said) =>
      store.add(
        {
          ...foodOf(said),
          barcode: said.barcode || undefined,
          // The Common food it was filled from, which the catalog then leaves out.
          commonKey: filledCommon?.key,
        },
        said.chosen,
      ),
    failed: 'Could not add food. What you typed is still here.',
    leave,
  });
  const [cameraOff, setCameraOff] = useState(false);
  const [looking, setLooking] = useState(false);
  // How the last lookup ended (CONTEXT.md, **Lookup**): a Food carries the barcode, a product fills the
  // form, or an empty-handed end that is told in a note.
  const [answer, setAnswer] = useState<LookupOutcome>();
  // The product the form stands filled from, which an outage on its own barcode leaves (`filledAfter`).
  const [filledFrom, setFilledFrom] = useState<ProductOffered>();
  // One fill stands at a time: a Common food picked takes down the product's fill and the last
  // lookup's note, set as the pick arrives rather than in an effect, which fills the form above.
  const [pickSeen, setPickSeen] = useState(common);
  if (common !== pickSeen) {
    setPickSeen(common);
    if (filledCommon) {
      setFilledFrom(undefined);
      setAnswer(undefined);
    }
  }
  // Leaving Add food cancels a lookup in flight, so a late answer fills no form (ADR 0015).
  const lookingUp = useRef<AbortController>(undefined);
  useEffect(() => () => lookingUp.current?.abort(), []);
  const scan = async () => {
    // What the form stood filled from when Scan was pressed: the lookup below takes the notes down.
    const was = filledFrom;
    const access = await scanner.camera();
    setCameraOff(access === 'refused');
    if (access === 'refused') return;
    const read = await scanner.scan();
    if (!read) return;
    // The barcode is the form's default, not something typed: a scan alone is not discarded (PRD #317).
    // It is kept at once, so a Save food pressed while the lookup runs keeps it.
    resetField('barcode', { defaultValue: read });
    // One fill stands at a time: the scan's replaces a Common food's, and its link with it, at once,
    // since a Food carrying the barcode is linked to no Common food. Cleared from the route, so the same
    // Common food picked again is a new pick that fills again. With no link standing there is nothing to
    // clear, and the route is left alone.
    if (common) navigation.setParams({ common: undefined });
    // The Foods first, then Open Food Facts (ADR 0015): a barcode a Food carries adds nothing.
    setLooking(true);
    // The last lookup's note is about the last barcode, and says nothing of this one while it runs.
    setAnswer(undefined);
    setFilledFrom(undefined);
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
    if (outcome.kind !== 'already') {
      const fill = filledAfter(was, read, outcome);
      reset({ ...BLANK, ...(fill ? formOf(fill) : {}), barcode: read }, { keepDirtyValues: true });
      setFilledFrom(fill);
    }
    setAnswer(outcome);
  };

  if (answer?.kind === 'already') {
    return (
      <FormPage title="Add food" onCancel={leave} action="Back to foods" onAction={leave}>
        <AlreadyInFoods food={answer.food} />
      </FormPage>
    );
  }

  return (
    <FormPage
      title="Add food"
      onCancel={leave}
      fault={fault}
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
        <>
          <Button
            label={barcode ? 'Scan again' : 'Scan barcode'}
            sign={{ ios: 'barcode.viewfinder', android: 'barcode_scanner' }}
            secondary
            onPress={() => void scan()}
          />
          {/* Stands aside while a lookup runs, whose answer would replace the Common food picked. */}
          <Button
            label="Fill from a common food"
            sign={HEADING_ICON.common}
            secondary
            // Not `push`, which opens a second page over the first when it is pressed twice.
            // `then` goes with it and comes back with the pick, which the catalog's return to Add food
            // would otherwise drop.
            onPress={() => router.navigate({ pathname: '/common-foods', params: { then } })}
          />
        </>
      )}
      {cameraOff ? <CameraOffNote onOpenSettings={() => void scanner.openSettings()} /> : null}
      {barcode ? (
        <Text className="font-language text-label text-ink-mid">{`Barcode ${barcode}`}</Text>
      ) : null}
      {filledFrom ? <FilledNote product={filledFrom} /> : null}
      {filledCommon ? <CommonFilledNote /> : null}
      {FOOD_FIELDS.map(([name, label]) => (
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
      <FormTags control={control} />
    </FormPage>
  );
}
