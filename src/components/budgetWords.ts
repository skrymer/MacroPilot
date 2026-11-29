import { BUDGET_FLOOR_KCAL } from '@/domain/goal';

import { kcal } from './figures';

/** What Today, Profile and the goal form say where the details give no calorie budget (ADR 0013). */
export const NO_BUDGET = 'Your details don’t give a calorie budget. Check your height and weight.';

/** What Profile and the goal form say where a maintenance, in kcal a day, leaves no room for a Goal. */
export const noRoom = (maintenanceKcal: number) =>
  `At your maintenance of ${kcal(maintenanceKcal)} a day there’s no room for a deficit above the ${kcal(BUDGET_FLOOR_KCAL)} floor.`;
