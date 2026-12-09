import { useRouter } from 'expo-router';
import type { ComponentRef, Ref } from 'react';
import type { View } from 'react-native';

import { shownName } from '@/domain/shownName';
import type { LoggedEntry } from '@/storage/EntryStore';

import { DeletableRow } from './DeletableRow';
import { entryWords } from './entryWords';
import { Row } from './Row';
import type { useEntryDelete } from './useEntryDelete';

/**
 * One of a day's entries as its row: its name, figures and detail, deleted by a swipe or a screen
 * reader's Delete, and why it is still there when a delete failed.
 */
export function EntryRow({
  ref,
  entry,
  deletion,
}: {
  ref?: Ref<ComponentRef<typeof View>>;
  entry: LoggedEntry;
  deletion: ReturnType<typeof useEntryDelete>;
}) {
  const router = useRouter();
  const name = shownName(entry.name);
  return (
    <DeletableRow
      ref={ref}
      onDelete={() => void deletion.begin(entry)}
      fault={deletion.faultOn(entry.id)}
      onPress={() => router.navigate({ pathname: '/correct-entry', params: { id: entry.id } })}
    >
      {(press) => (
        <Row
          name={name}
          {...entryWords(name, entry)}
          onPress={press}
          onDelete={() => void deletion.begin(entry)}
        />
      )}
    </DeletableRow>
  );
}
