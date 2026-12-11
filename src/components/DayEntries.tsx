import { useCallback } from 'react';
import { View } from 'react-native';

import { shownName } from '@/domain/shownName';
import { useEntryStore } from '@/storage/EntryStoreContext';
import { useReading } from '@/storage/useReading';

import { entryWords } from './entryWords';
import { Row } from './Row';

/** Under History's calendar, the picked day's entries, read-only. */
export function DayEntries({ day }: { /** As `2026-11-26`. */ day: string }) {
  const store = useEntryStore();
  const list = useCallback(() => store.listOn(day), [store, day]);
  const { found } = useReading(list);
  if (!Array.isArray(found)) return null;
  return (
    <View>
      {found.map((entry) => {
        const name = shownName(entry.name);
        return <Row key={entry.id} name={name} {...entryWords(name, entry)} />;
      })}
    </View>
  );
}
