import { z } from 'zod';

import { isFoodName } from '@/domain/food';

/** A Recipe's name, as it is typed: kept as typed, and never blank. */
export const recipeForm = z.object({
  name: z.string().refine(isFoodName, 'Enter a name for this recipe'),
});
