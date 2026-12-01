import { Failure } from './Failure';
import { kg } from './figures';
import { TellingCard, TellingLine } from './TellingCard';

/**
 * Above every other card on Today once the running Goal is Reached: it asks how to go on, in the
 * reference's words (PRD #218, *Today*). Reaching changes nothing by itself.
 */
export function ReachedCard({
  targetKg,
  onMaintain,
  onLower,
  failed = false,
}: {
  targetKg: number;
  onMaintain: () => void;
  onLower: () => void;
  /** The last switch to maintenance failed: said above the buttons, where it happened. */
  failed?: boolean;
}) {
  return (
    <TellingCard
      sign={{ ios: 'flag.checkered', android: 'sports_score' }}
      title="You reached your goal!"
      action="Switch to maintenance"
      onAction={onMaintain}
      then={{ label: 'Set a lower goal', onPress: onLower }}
    >
      <TellingLine>
        {`Your trend weight has reached your target of ${kg(targetKg)}. Choose how to continue.`}
      </TellingLine>
      {failed ? <Failure words="Could not switch to maintenance" /> : null}
    </TellingCard>
  );
}
