import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { FormField } from '@/components/FormField';
import { FormPage } from '@/components/FormPage';
import { foodCount } from '@/components/foodCount';
import { tagForm } from '@/components/tagForm';
import { Text } from '@/components/Text';
import { useSave } from '@/components/useSave';
import { mergeTarget } from '@/domain/tag';
import type { CountedTag } from '@/storage/TagStore';
import { useTagStore } from '@/storage/TagStoreContext';
import { useReading } from '@/storage/useReading';

/** The reference's words above *Merge*: what becomes of the two Tags. */
function MergeWarning({ tag, into }: { tag: CountedTag; into: CountedTag }) {
  return (
    <Text className="font-language text-label text-ink-mid">
      {`“${into.name}” already exists — its ${foodCount(into.foods)} and this tag’s ${foodCount(tag.foods)} become one tag.`}
    </Text>
  );
}

/** The form, given the Tag it renames and every Tag, which it may be merged into. */
function RenameForm({ tag, tags }: { tag: CountedTag; tags: CountedTag[] }) {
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
  const into = mergeTarget(tags, tag.id, useWatch({ control, name: 'name' }));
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
      line={into ? <MergeWarning tag={tag} into={into as CountedTag} /> : undefined}
      action={into ? 'Merge' : 'Save'}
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
  return tag ? <RenameForm tag={tag} tags={tags as CountedTag[]} /> : null;
}
