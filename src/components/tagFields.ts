import { z } from 'zod';

import type { Tag } from '@/domain/tag';

/** A form's Tags: the chosen, the New tags kept with it, and the New tag's text (CONTEXT.md, Tag). */
export const tagFields = z.object({
  chosen: z.array(z.string()),
  newTags: z.array(z.string()),
  newTag: z.string(),
});

export type TagFields = z.infer<typeof tagFields>;

/** A form's Tags as it opens: none chosen, none new, nothing typed. */
export const NO_TAGS: TagFields = { chosen: [], newTags: [], newTag: '' };

/** A form's Tags as it opens on a Food's: each of them chosen, none new, nothing typed. */
export const tagFieldsOf = (tags: readonly Tag[] = []): TagFields => ({
  ...NO_TAGS,
  chosen: tags.map(({ name }) => name),
});
