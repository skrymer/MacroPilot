import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useForm, useWatch } from 'react-hook-form';

import { FormField } from '@/components/FormField';
import { FormPage } from '@/components/FormPage';
import { UnreadablePage } from '@/components/UnreadablePage';
import { tagForm } from '@/components/tagForm';
import { mergeWarning } from '@/components/tagWords';
import { Text } from '@/components/Text';
import { useDiscard } from '@/components/useDiscard';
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
    formState: { errors, isDirty, isSubmitting },
  } = useForm({
    mode: 'onTouched',
    resolver: zodResolver(tagForm),
    defaultValues: { name: tag.name },
  });
  const into = mergeTarget(tags, tag.id, useWatch({ control, name: 'name' }));
  // Every form asks before what was typed is thrown away; what is being saved is not there to be.
  const letGo = useDiscard(isDirty && !isSubmitting, 'Discard changes?');
  const leave = () => router.back();
  const save = useSave({
    form: { handleSubmit, setError },
    write: async ({ name }) => store.rename(tag.id, name),
    failed: 'Could not rename tag',
    // Saved: what was typed is kept, so nothing asks.
    leave: () => {
      letGo();
      leave();
    },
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
      <UnreadablePage
        title="Rename tag"
        words="Couldn’t load your tags"
        onCancel={() => router.back()}
        onRetry={() => void readAgain()}
      />
    );
  }
  const all = Array.isArray(tags) ? tags : [];
  const tag = all.find((t) => String(t.id) === id);
  // A link can put another Tag on this page, and what was typed is not of it.
  return tag ? <RenameForm key={tag.id} tag={tag} tags={all} /> : null;
}
