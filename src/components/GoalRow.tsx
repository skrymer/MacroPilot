import type { GoalProgress } from '@/domain/progress';

import { DayCardRow } from './DayCardRow';
import { kg, percent, spokenKg, spokenPercent } from './figures';
import { GoalRing } from './GoalRing';
import { PACE_WORDS } from './paceWords';

/**
 * The day card's last row while a Goal runs, under the weight: a small arc of its percent, its kg to
 * go, its percent and pace, opening Progress (the `today-goal` prototype's verdict C).
 */
export function GoalRow({
  progress,
  reachedKg,
  onPress,
}: {
  progress: GoalProgress;
  /** The target of a Goal Reached, which the row then says, its arc closed. */
  reachedKg?: number;
  onPress: () => void;
}) {
  const pace = progress.pace ? PACE_WORDS[progress.pace] : undefined;
  const words =
    reachedKg === undefined
      ? {
          spoken: `Goal, ${spokenKg(progress.kgToGo)} to go, ${spokenPercent(progress.percent)}${pace ? `, ${pace.toLowerCase()}` : ''}`,
          first: `Goal · ${kg(progress.kgToGo)} to go`,
          second: pace ? `${percent(progress.percent)} · ${pace}` : percent(progress.percent),
        }
      : {
          spoken: `Goal reached, ${spokenKg(reachedKg)}`,
          first: `Goal reached · ${kg(reachedKg)}`,
          second: 'Choose how to continue',
        };
  return (
    <DayCardRow
      {...words}
      sign={<GoalRing percent={reachedKg === undefined ? progress.percent : 100} size={44} />}
      onPress={onPress}
    />
  );
}
