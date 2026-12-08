import { z } from 'zod';

/** A form's Tags: the chosen, the New tags kept with it, and the New tag's text (CONTEXT.md, Tag). */
export const tagFields = z.object({
  chosen: z.array(z.string()),
  newTags: z.array(z.string()),
  newTag: z.string(),
});

export type TagFields = z.infer<typeof tagFields>;

/** A form's Tags as it opens: none chosen, none new, nothing typed. */
export const NO_TAGS: TagFields = { chosen: [], newTags: [], newTag: '' };
