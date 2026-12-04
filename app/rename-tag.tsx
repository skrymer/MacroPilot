import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useForm, useWatch } from 'react-hook-form';

import { ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FormField } from '@/components/FormField';
import { FormHeader } from '@/components/FormHeader';
import { FormPage } from '@/components/FormPage';
import { Unreadable } from '@/components/Unreadable';
import { tagForm } from '@/components/tagForm';
import { mergeWarning } from '@/components/tagWords';
import { Text } from '@/components/Text';
import { useSave } from '@/components/useSave';
import { mergeTarget } from '@/domain/tag';
import type { CountedTag } from '@/storage/TagStore';
import { useTagStore } from '@/storage/TagStoreContext';
import { useTags } from '@/storage/useTags';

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
      line={
        into ? (
          <Text className="font-language text-label text-ink-mid">{mergeWarning(tag, into)}</Text>
        ) : undefined
      }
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
  const router = useRouter();
  const { tags, readAgain } = useTags();
  if (tags === 'unreadable') {
    return (
      <SafeAreaView edges={['bottom', 'left', 'right']} className="flex-1 bg-ground">
        <FormHeader title="Rename tag" onCancel={() => router.back()} />
        {/* iOS's bar is glass over the sheet, and what stands under it is hidden unless inset for it. */}
        <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerClassName="p-page">
          <Unreadable words="Couldn’t load your tags" onRetry={() => void readAgain()} />
        </ScrollView>
      </SafeAreaView>
    );
  }
  const all = Array.isArray(tags) ? tags : [];
  const tag = all.find((t) => String(t.id) === id);
  return tag ? <RenameForm tag={tag} tags={all} /> : null;
}
