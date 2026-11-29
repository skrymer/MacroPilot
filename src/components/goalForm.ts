import { z } from 'zod';

import {
  BUDGET_FLOOR_KCAL,
  fastestRate,
  goalRoom,
  isTargetWeight,
  leavesFood,
  MAX_RATE_KG_A_WEEK,
  MIN_RATE_KG_A_WEEK,
  ratePast,
} from '@/domain/goal';

import { NO_BUDGET } from './budgetWords';
import { optionalFigure } from './figureText';
import { kcal } from './figures';

/**
 * A Goal as it is typed: a target weight in kg and a rate in kg a week, judged against today's Trend
 * Weight and maintenance.
 */
export const goalForm = ({
  trendKg,
  maintenanceKcal,
}: {
  trendKg: number;
  maintenanceKcal: number;
}) =>
  z.object({
    targetKg: optionalFigure
      .pipe(z.number('Enter a target weight'))
      .refine(
        (targetKg) => isTargetWeight(targetKg, trendKg),
        `A weight-loss goal needs a target below your current trend weight (${trendKg.toFixed(1)} kg)`,
      ),
    rateKgPerWeek: optionalFigure
      .pipe(z.number('Enter a weekly rate'))
      .refine(
        (rate) => ratePast(rate) !== 'least',
        `Rate must be at least ${MIN_RATE_KG_A_WEEK} kg a week`,
      )
      .refine(
        (rate) => ratePast(rate) !== 'most',
        `Rate must be at most ${MAX_RATE_KG_A_WEEK} kg a week`,
      )
      .refine((rate) => leavesFood(rate, maintenanceKcal), {
        error: ({ input }) =>
          ({
            room: `At your maintenance of ${kcal(maintenanceKcal)} a day, ${input} kg a week would take your budget under ${kcal(BUDGET_FLOOR_KCAL)}. The fastest is ${fastestRate(maintenanceKcal)} kg a week.`,
            'no room': `At your maintenance of ${kcal(maintenanceKcal)} a day there’s no room for a deficit above the ${kcal(BUDGET_FLOOR_KCAL)} floor.`,
            'no budget': NO_BUDGET,
          })[goalRoom(maintenanceKcal)],
      }),
  });
