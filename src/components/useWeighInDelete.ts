import type { WeighIn } from '@/domain/weighIn';
import { useClock } from '@/lifecycle/ClockContext';
import { dayAt } from '@/lifecycle/dayAt';
import { useReviewingStore } from '@/storage/ReviewingStoreContext';

import { dayWords } from './dayWords';
import { kg } from './figures';
import { useDelete } from './useDelete';

/**
 * Deleting one weigh-in, asked about by its weight and day, and judged on the day it is answered.
 * Its readers read again when the delete lands, as on every save of the ReviewingStore's.
 */
export function useWeighInDelete() {
  const reviewing = useReviewingStore();
  const clock = useClock();
  const deletion = useDelete<WeighIn & { id: string }>({
    question: (weighIn) => ({
      title: 'Delete this weigh-in?',
      message: `${kg(weighIn.kg)} on ${dayWords(weighIn.day)} will be removed, and your trend re-derives without it.`,
    }),
    remove: ({ day }) => reviewing.removeWeighIn(day, dayAt(clock, clock.now())),
    failed: 'Could not delete weigh-in',
    onDeleted: async () => {},
  });
  return {
    begin: (weighIn: WeighIn) => deletion.begin({ ...weighIn, id: weighIn.day }),
    /** Why the weigh-in of `day` is still there, or undefined. */
    faultOn: (day: string) => deletion.faultOn(day),
  };
}
