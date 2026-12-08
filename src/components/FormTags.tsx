import { useController, type Control, type FieldValues } from 'react-hook-form';

import { tagAdded } from '@/domain/tag';
import { useTags } from '@/storage/useTags';

import { TagsField } from './TagsField';
import { toggled } from './toggled';

/** A form's Tags: the chosen, the New tags kept with it, and the New tag's text (CONTEXT.md, Tag). */
type TagFields = { chosen: string[]; newTags: string[]; newTag: string };

/**
 * The Tags field of a form that holds `TagFields`: every Tag offered, one no food carries included,
 * and each New tag offered from its adding until the form is saved with it.
 */
export function FormTags<Typed extends FieldValues & TagFields, Said>({
  control,
}: {
  control: Control<Typed, unknown, Said>;
}) {
  const { tags } = useTags();
  const fields = control as unknown as Control<TagFields>;
  const {
    field: { value: chosen, onChange: choose },
  } = useController({ control: fields, name: 'chosen' });
  const {
    field: { value: added, onChange: setAdded },
  } = useController({ control: fields, name: 'newTags' });
  const {
    field: { value: newTag, onChange: typeNewTag },
  } = useController({ control: fields, name: 'newTag' });
  const offered = [...(Array.isArray(tags) ? tags : []).map(({ name }) => name), ...added];
  return (
    <TagsField
      offered={offered}
      chosen={chosen}
      typed={newTag}
      onType={typeNewTag}
      onAdd={(typed) => {
        const next = tagAdded(offered, chosen, added, typed);
        setAdded(next.added);
        choose(next.chosen);
      }}
      onToggle={(name) => choose(toggled(chosen, name))}
    />
  );
}
