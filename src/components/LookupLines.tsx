import { ActivityIndicator, View } from 'react-native';

import type { EmptyHanded } from '@/domain/openFoodFacts';
import type { ProductOffered } from '@/domain/product';

import { HEADING_ICON } from './CardHeading';
import { grams, gramsToATenth, kcal } from './figures';
import { QuietNote } from './QuietNote';
import type { Sign } from './signs';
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

/** What both fills' notes ask: whatever filled the form, its values are the user's to check. */
const REVIEW = 'Review the values and edit anything that’s off.';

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
    <TitledNote
      sign={{ ios: 'sparkles', android: 'auto_awesome' }}
      title="Filled from Open Food Facts"
      words={`${REVIEW}${adjusted}`}
    />
  );
}

/** Add food's quiet note once a Common food filled it, under the catalog's leaf sign. */
export function CommonFilledNote() {
  return <TitledNote sign={HEADING_ICON.common} title="Filled from a common food" words={REVIEW} />;
}

/** What each end of a lookup that came back empty-handed says (CONTEXT.md, **Lookup**). */
const EMPTY_HANDED: Record<EmptyHanded, { sign: Sign; title: string; words: string }> = {
  'not known': {
    sign: { ios: 'questionmark.circle', android: 'help' },
    title: 'Open Food Facts doesn’t know this product',
    words: 'Fill in the details from its label. The barcode is kept with the food.',
  },
  'no answer': {
    sign: { ios: 'icloud.slash', android: 'cloud_off' },
    title: 'Couldn’t look that up',
    words:
      'The lookup didn’t get through, so MacroPilot can’t say whether this product is known. Try again in a moment, or fill in the details from the label.',
  },
};

/**
 * A lookup that came back empty-handed, told in a quiet note: Open Food Facts *answered* and knows
 * nothing usable, or *gave no answer*. The two are never told as one: the first is an answer, the
 * second the lack of one.
 */
export function LookupNote({ kind }: { kind: EmptyHanded }) {
  return <TitledNote {...EMPTY_HANDED[kind]} />;
}

/** A quiet note told in words: a bold `ink` title, and its words in `ink-mid` under it. */
function TitledNote({ sign, title, words }: { sign: Sign; title: string; words: string }) {
  return (
    <QuietNote
      sign={sign}
      title={<Text className="flex-1 font-language-bold text-body text-ink">{title}</Text>}
    >
      <Text className="font-language text-label text-ink-mid">{words}</Text>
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
