import { shownName } from '@/domain/shownName';
import type { LoggedEntry } from '@/storage/EntryStore';
import { useEntryStore } from '@/storage/EntryStoreContext';

import { entryFigures } from './entryWords';
import { useDelete } from './useDelete';

/** Deleting one of a day's entries, asked about by its name and figures, then reading the day again. */
export function useEntryDelete(readAgain: () => Promise<void>) {
  const store = useEntryStore();
  return useDelete<LoggedEntry>({
    question: (entry) => ({
      title: 'Delete this entry?',
      message: `${shownName(entry.name)}, ${entryFigures(entry).shown} will be removed, and that day’s totals re-derive without it.`,
    }),
    remove: ({ id }) => store.delete(id),
    failed: 'Could not delete entry',
    onDeleted: readAgain,
  });
}
