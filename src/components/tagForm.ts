import { z } from 'zod';

import { TAG_NAME_MAX, tagNameFault } from '@/domain/tag';

/** What a Tag name's fault says, under its field. */
export const TAG_NAME_FAULT_WORDS = {
  blank: 'Enter a name for this tag',
  'too long': `A tag name is at most ${TAG_NAME_MAX} characters`,
} as const;

/** A Tag's name as it is typed in Rename tag, judged by the domain. */
export const tagForm = z.object({
  name: z.string().superRefine((typed, context) => {
    const fault = tagNameFault(typed);
    if (fault) context.addIssue({ code: 'custom', message: TAG_NAME_FAULT_WORDS[fault] });
  }),
});
