import type { TargetsChanged } from '@/domain/review';

import { grams, kcal } from './figures';
import { TellingCard, TellingLine } from './TellingCard';

/**
 * Above Today's day card when a review changed the targets: each figure that moved from what to what,
 * the way to the review, and the card's own close.
 */
export function ChangedCard({
  changed,
  onSee,
  onClose,
}: {
  changed: TargetsChanged;
  onSee: () => void;
  onClose: () => void;
}) {
  return (
    <TellingCard
      sign={{ ios: 'arrow.up.arrow.down.circle', android: 'swap_vert' }}
      title="Your weekly review changed your targets"
      action="See your review"
      onAction={onSee}
      onClose={onClose}
    >
      {changed.budgetKcal ? (
        <TellingLine>
          {`Calorie Budget: ${changed.budgetKcal.from} → ${kcal(changed.budgetKcal.to)}`}
        </TellingLine>
      ) : null}
      {changed.proteinFloorG ? (
        <TellingLine>
          {`Protein Floor: ${changed.proteinFloorG.from} → ${grams(changed.proteinFloorG.to)}`}
        </TellingLine>
      ) : null}
    </TellingCard>
  );
}
