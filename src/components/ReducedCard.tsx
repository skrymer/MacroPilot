import { BUDGET_FLOOR_KCAL } from '@/domain/goal';

import { kcal } from './figures';
import { TellingCard, TellingLine } from './TellingCard';

/**
 * Above Today's ring while the Goal's deficit is reduced (CONTEXT.md, *Reduced Deficit*): a pause
 * sign, what is applied, and the way to ease the goal.
 */
export function ReducedCard({ onEase }: { onEase: () => void }) {
  return (
    <TellingCard
      sign={{ ios: 'pause.circle', android: 'pause_circle' }}
      title="Your deficit is reduced"
      action="Ease your goal"
      onAction={onEase}
    >
      <TellingLine>
        {`Your goal’s rate needs more of a deficit than your maintenance can give without taking your budget under ${kcal(BUDGET_FLOOR_KCAL)} a day, so MacroPilot applies only what fits. You’ll lose more slowly than your goal asks, or not at all.`}
      </TellingLine>
    </TellingCard>
  );
}
