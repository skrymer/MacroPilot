import type { HeldReason } from '@/domain/adaptive';

/** What would let a held maintenance learn again, for each reason: the reference's words. */
const REMEDY: Record<HeldReason, string> = {
  'log and scale disagree':
    'Your logged food and your weight do not line up yet — keep logging and weighing, and MacroPilot can adapt it again.',
  'short history': 'Keep weighing in — MacroPilot needs a fortnight of readings to adapt it.',
  'thin log': 'Log more of the food you eat and MacroPilot can adapt it again.',
  'no weigh-in': 'Weigh in once and MacroPilot can adapt it again.',
};

/** Today's line under the verdict while the budget is held. */
export const heldLine = (reason: HeldReason) =>
  `Your calorie budget is being held steady. ${REMEDY[reason]}`;
