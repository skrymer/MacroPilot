import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { useForm } from 'react-hook-form';

import { FormField } from '@/components/FormField';
import { FormPage } from '@/components/FormPage';
import { tagForm } from '@/components/tagForm';
import { useSave } from '@/components/useSave';
import type { CountedTag } from '@/storage/TagStore';
import { useTagStore } from '@/storage/TagStoreContext';
import { useReading } from '@/storage/useReading';

/** The form, given the Tag it renames. */
function RenameForm({ tag }: { tag: CountedTag }) {
  const store = useTagStore();
  const router = useRouter();
  const {
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    mode: 'onTouched',
    resolver: zodResolver(tagForm),
    defaultValues: { name: tag.name },
  });
  const leave = () => router.back();
  const save = useSave({
    form: { handleSubmit, setError },
    write: async ({ name }) => store.rename(tag.id, name),
    failed: 'Could not rename tag',
    leave,
  });
  return (
    <FormPage
      title="Rename tag"
      onCancel={leave}
      fault={errors.root?.message}
      action="Save"
      onAction={save}
    >
      <FormField control={control} name="name" label="Name" autoFocus />
    </FormPage>
  );
}

/** Rename tag, presented as every form is, from a Tag's row on Manage tags (DESIGN.md, *Lists and rows*). */
export default function RenameTag() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const store = useTagStore();
  const list = useCallback(() => store.list(), [store]);
  const { found: tags } = useReading(list);
  const tag = Array.isArray(tags) ? tags.find((t) => String(t.id) === id) : undefined;
  return tag ? <RenameForm tag={tag} /> : null;
}
