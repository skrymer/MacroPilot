import { ActivityIndicator, View } from 'react-native';

import type { ProductOffered } from '@/domain/product';

import { grams, gramsToATenth, kcal } from './figures';
import { QuietNote } from './QuietNote';
import { Text } from './Text';
import { useTint } from './useTint';

/** Where *Scan barcode* stands while Open Food Facts is asked: a spinner and its words, heard as one. */
export function LookingUp() {
  const tint = useTint();
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Looking up…"
      className="min-h-target flex-row items-center justify-center gap-grid-1"
    >
      <ActivityIndicator color={tint['ink-mid']} />
      <Text className="font-language text-body text-ink-mid">Looking up…</Text>
    </View>
  );
}

/** Add food's quiet note once Open Food Facts filled it: the source, and the ask to review it. */
export function FilledNote({ product }: { product?: ProductOffered }) {
  const asGiven = product?.carbohydrateAsGiven;
  // Folded-in fibre (CONTEXT.md): where the carbohydrate was adjusted, the note says from what and why.
  // `productOffered` sets the figure as given only with a carbohydrate and a fibre beside it, so the
  // last two checks never fire; they narrow the optional fields' types.
  const adjusted =
    asGiven === undefined || product?.carbohydrate === undefined || product.fibre === undefined
      ? ''
      : ` Carbohydrate adjusted from ${gramsToATenth(asGiven)} to ${gramsToATenth(product.carbohydrate)}: Open Food Facts’ carbohydrate included the ${gramsToATenth(product.fibre)} of fibre.`;
  return (
    <QuietNote
      sign={{ ios: 'sparkles', android: 'auto_awesome' }}
      title={
        <Text className="flex-1 font-language-bold text-body text-ink">
          Filled from Open Food Facts
        </Text>
      }
    >
      <Text className="font-language text-label text-ink-mid">
        {`Review the values and edit anything that’s off.${adjusted}`}
      </Text>
    </QuietNote>
  );
}

/**
 * A lookup that came back empty-handed (CONTEXT.md, **Lookup**), told in a quiet note: Open Food Facts
 * *answered* and knows nothing usable, or *gave no answer*. The two are never told as one: the first is
 * an answer, the second the lack of one.
 */
export function LookupNote({ kind }: { kind: 'not known' | 'no answer' }) {
  const unanswered = kind === 'no answer';
  return (
    <QuietNote
      sign={
        unanswered
          ? { ios: 'icloud.slash', android: 'cloud_off' }
          : { ios: 'questionmark.circle', android: 'help' }
      }
      title={
        <Text className="flex-1 font-language-bold text-body text-ink">
          {unanswered ? 'Couldn’t look that up' : 'Open Food Facts doesn’t know this product'}
        </Text>
      }
    >
      <Text className="font-language text-label text-ink-mid">
        {unanswered
          ? 'The lookup didn’t get through, so MacroPilot can’t say whether this product is known. Try again in a moment, or fill in the details from the label.'
          : 'Fill in the details from its label. The barcode is kept with the food.'}
      </Text>
    </QuietNote>
  );
}

/** The kcal a label states, under the fields: a cross-check, never stored (CONTEXT.md, Calories). */
export function StatedKcal({ calories }: { calories: number }) {
  return (
    <Text className="font-language text-label text-ink-mid">
      {`Stated on the label: ${kcal(calories)} per ${grams(100)}. Calories are worked out from the macros above.`}
    </Text>
  );
}
