import { z } from 'zod';

/** A Tag's name as it is typed in Rename tag. */
export const tagForm = z.object({ name: z.string() });
