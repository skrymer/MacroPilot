// THROWAWAY: Manage tags, reached from Foods. See app/prototype/NOTES.md.
import { Stack, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { useAsk } from '@/components/AskContext';
import { Button } from '@/components/Button';
import { ListHeading } from '@/components/CardHeading';
import { DeletableRow } from '@/components/DeletableRow';
import { FieldFrame } from '@/components/FieldFrame';
import { FormPage } from '@/components/FormPage';
import { Hairline } from '@/components/Hairline';
import { Input } from '@/components/Input';
import { usePagePresentation } from '@/components/PageStack';
import { Text } from '@/components/Text';
import { useRipple } from '@/components/useRipple';
import { useTint } from '@/components/useTint';

type Variant = 'A' | 'B';
type Tags = 'some' | 'none';
type Tag = { id: number; name: string; foods: number };

/** Someone who tags a catalog of about thirty foods by meal, and one tag nothing carries yet. */
const TAGS: Tag[] = [
  { id: 1, name: 'Breakfast', foods: 6 },
  { id: 2, name: 'Dinner', foods: 9 },
  { id: 3, name: 'Drinks', foods: 0 },
  { id: 4, name: 'High protein', foods: 7 },
  { id: 5, name: 'Lunch', foods: 5 },
  { id: 6, name: 'Pre-workout', foods: 2 },
  { id: 7, name: 'Snacks', foods: 4 },
];

const TAG_ICON = { ios: 'tag.fill', android: 'sell' } as const;
const PENCIL = { ios: 'pencil', android: 'edit' } as const;
const TRASH = { ios: 'trash', android: 'delete' } as const;
const CHEVRON = { ios: 'chevron.right', android: 'chevron_right' } as const;

const VARIANTS: { value: Variant; label: string }[] = [
  { value: 'A', label: 'A · app conventions' },
  { value: 'B', label: 'B · inline' },
];
const TAG_STATES: { value: Tags; label: string }[] = [
  { value: 'some', label: '7 tags' },
  { value: 'none', label: 'No tags' },
];

const foodCount = (n: number) => (n === 1 ? '1 food' : `${n} foods`);
const key = (name: string) => name.trim().toLowerCase();

function Chips<T extends string>({
  chips,
  chosen,
  onChoose,
}: {
  chips: { value: T; label: string }[];
  chosen: T;
  onChoose: (value: T) => void;
}) {
  return (
    <View className="flex-row flex-wrap gap-1">
      {chips.map(({ label, value }) => (
        <Pressable
          key={value}
          accessibilityRole="button"
          accessibilityState={{ selected: chosen === value }}
          onPress={() => onChoose(value)}
          className={`min-h-target min-w-target items-center justify-center rounded-full border border-ink px-3 ${
            chosen === value ? 'bg-ink' : ''
          }`}
        >
          <Text
            className={`font-language-bold text-label ${chosen === value ? 'text-ground' : 'text-ink'}`}
          >
            {label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

/** The reference's merge warning, under a name that is another tag's. */
function MergeWarning({ tag, into }: { tag: Tag; into: Tag }) {
  return (
    <Text className="font-language text-label text-ink-mid">
      {`“${into.name}” already exists — its ${foodCount(into.foods)} and this tag’s ${foodCount(tag.foods)} become one tag.`}
    </Text>
  );
}

function NewTag({ onAdd }: { onAdd: (name: string) => void }) {
  const [name, setName] = useState('');
  return (
    <View className="gap-grid-1 rounded-card bg-surface p-grid-2">
      <FieldFrame label="New tag">
        <View className="flex-row items-center gap-grid-1">
          <Input
            accessibilityLabel="New tag"
            value={name}
            onChangeText={setName}
            className="flex-1 border border-edge bg-surface-lift font-language text-body"
          />
          <Button
            label="Add"
            secondary
            onPress={() => {
              if (name.trim()) onAdd(name.trim());
              setName('');
            }}
          />
        </View>
      </FieldFrame>
    </View>
  );
}

function IconButton({
  label,
  sign,
  onPress,
}: {
  label: string;
  sign: { ios: 'pencil' | 'trash'; android: 'edit' | 'delete' };
  onPress: () => void;
}) {
  const tint = useTint();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      android_ripple={useRipple('ink')}
      className="min-h-target min-w-target items-center justify-center ios:active:opacity-60"
    >
      <SymbolView name={sign} size={22} tintColor={tint['ink-mid']} />
    </Pressable>
  );
}

/** A: rows that open a Rename form, deleted by a swipe and the system's question. */
function ConventionRow({
  tag,
  onOpen,
  onDelete,
}: {
  tag: Tag;
  onOpen: () => void;
  onDelete: () => void;
}) {
  const tint = useTint();
  return (
    <DeletableRow onDelete={onDelete}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${tag.name}, ${foodCount(tag.foods)}`}
        onPress={onOpen}
        android_ripple={useRipple('ink')}
        className="min-h-two-line min-w-target flex-row items-center gap-grid-2 px-grid-2 py-3 ios:active:opacity-60"
      >
        <View className="flex-1">
          <Text className="font-language text-body text-ink">{tag.name}</Text>
          <Text className="font-language text-label text-ink-mid">{foodCount(tag.foods)}</Text>
        </View>
        <SymbolView name={CHEVRON} size={16} tintColor={tint['ink-mid']} />
      </Pressable>
    </DeletableRow>
  );
}

/** B: the reference's row, which renames and asks about a delete inside itself. */
function InlineRow({
  tag,
  tags,
  asking,
  onAsk,
  onRename,
  onDelete,
}: {
  tag: Tag;
  tags: Tag[];
  asking: 'rename' | 'delete' | undefined;
  onAsk: (what: 'rename' | 'delete' | undefined) => void;
  onRename: (name: string) => void;
  onDelete: () => void;
}) {
  const [name, setName] = useState(tag.name);
  const into = tags.find((t) => t.id !== tag.id && key(t.name) === key(name));
  if (asking === 'rename') {
    return (
      <View className="gap-grid-1 px-grid-2 py-3">
        <Input
          accessibilityLabel={`Rename ${tag.name}`}
          value={name}
          onChangeText={setName}
          className="border border-edge bg-surface-lift font-language text-body"
        />
        {into ? <MergeWarning tag={tag} into={into} /> : null}
        <View className="flex-row gap-grid-1">
          <View className="flex-1">
            <Button label="Cancel" secondary onPress={() => onAsk(undefined)} />
          </View>
          <View className="flex-1">
            <Button label={into ? 'Merge' : 'Save'} onPress={() => onRename(name.trim())} />
          </View>
        </View>
      </View>
    );
  }
  if (asking === 'delete') {
    return (
      <View className="gap-grid-1 px-grid-2 py-3">
        <Text className="font-language text-body text-ink">
          {tag.foods === 0
            ? `Delete “${tag.name}”? No foods carry it.`
            : `Delete “${tag.name}”? It comes off ${foodCount(tag.foods)}. The foods stay in your catalog.`}
        </Text>
        <View className="flex-row gap-grid-1">
          <View className="flex-1">
            <Button label="Cancel" secondary onPress={() => onAsk(undefined)} />
          </View>
          <View className="flex-1">
            <Button label="Delete tag" onPress={onDelete} />
          </View>
        </View>
      </View>
    );
  }
  return (
    <View className="min-h-two-line flex-row items-center gap-grid-1 py-1 pl-grid-2 pr-grid-1">
      <View className="flex-1">
        <Text className="font-language text-body text-ink">{tag.name}</Text>
        <Text className="font-language text-label text-ink-mid">{foodCount(tag.foods)}</Text>
      </View>
      <IconButton label={`Rename ${tag.name}`} sign={PENCIL} onPress={() => onAsk('rename')} />
      <IconButton label={`Delete ${tag.name}`} sign={TRASH} onPress={() => onAsk('delete')} />
    </View>
  );
}

/** A's Rename form, presented as every form is: a field in its card, the button at the foot. */
function RenameForm({
  tag,
  tags,
  onCancel,
  onSave,
}: {
  tag: Tag;
  tags: Tag[];
  onCancel: () => void;
  onSave: (name: string) => void;
}) {
  const [name, setName] = useState(tag.name);
  const into = tags.find((t) => t.id !== tag.id && key(t.name) === key(name));
  return (
    <FormPage
      title="Rename tag"
      onCancel={onCancel}
      action={into ? 'Merge' : 'Save'}
      onAction={() => onSave(name.trim())}
    >
      <FieldFrame label="Name">
        <Input
          accessibilityLabel="Name"
          value={name}
          onChangeText={setName}
          autoFocus
          className="border border-edge bg-surface-lift font-language text-body"
        />
      </FieldFrame>
      <Text className="font-language text-label text-ink-mid">{foodCount(tag.foods)}</Text>
      {into ? <MergeWarning tag={tag} into={into} /> : null}
    </FormPage>
  );
}

export default function ManageTagsPrototype() {
  const { variant: asked } = useLocalSearchParams<{ variant?: string }>();
  const [variant, setVariant] = useState<Variant>(asked === 'B' ? 'B' : 'A');
  const [state, setState] = useState<Tags>('some');
  const [tags, setTags] = useState<Tag[]>(TAGS);
  const [renaming, setRenaming] = useState<Tag>();
  const [asking, setAsking] = useState<{ id: number; what: 'rename' | 'delete' }>();
  const page = usePagePresentation();
  const ask = useAsk();
  const shown = state === 'none' ? [] : tags;

  const sorted = (list: Tag[]) => [...list].sort((a, b) => key(a.name).localeCompare(key(b.name)));
  const add = (name: string) => {
    if (tags.some((t) => key(t.name) === key(name))) return;
    setState('some');
    setTags(sorted([...tags, { id: Math.max(0, ...tags.map((t) => t.id)) + 1, name, foods: 0 }]));
  };
  const rename = (tag: Tag, name: string) => {
    const into = tags.find((t) => t.id !== tag.id && key(t.name) === key(name));
    setTags(
      sorted(
        into
          ? tags
              .filter((t) => t.id !== tag.id)
              .map((t) => (t.id === into.id ? { ...t, foods: t.foods + tag.foods } : t))
          : tags.map((t) => (t.id === tag.id ? { ...t, name } : t)),
      ),
    );
    setRenaming(undefined);
    setAsking(undefined);
  };
  const remove = (tag: Tag) => setTags(tags.filter((t) => t.id !== tag.id));
  const askDelete = async (tag: Tag) => {
    const yes = await ask.ask({
      title: `Delete “${tag.name}”?`,
      message:
        tag.foods === 0
          ? 'No foods carry it.'
          : `It comes off ${foodCount(tag.foods)}. The foods stay in your catalog.`,
      loses: 'Delete',
    });
    if (yes) remove(tag);
  };

  if (variant === 'A' && renaming) {
    return (
      <RenameForm
        tag={renaming}
        tags={tags}
        onCancel={() => setRenaming(undefined)}
        onSave={(name) => rename(renaming, name)}
      />
    );
  }

  return (
    <>
      <Stack.Screen
        options={{
          ...page,
          title: 'Manage tags',
          headerLeft: undefined,
          unstable_headerLeftItems: undefined,
        }}
      />
      <ScrollView
        className="flex-1 bg-ground"
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-grid-2 px-page pb-16 pt-grid-2"
      >
        <View className="gap-1 rounded-2xl border border-line bg-surface p-2">
          <Chips
            chips={VARIANTS}
            chosen={variant}
            onChoose={(v) => {
              setVariant(v);
              setAsking(undefined);
            }}
          />
          <Chips chips={TAG_STATES} chosen={state} onChoose={setState} />
          <Button label="Put the tags back" secondary onPress={() => setTags(TAGS)} />
        </View>
        <NewTag onAdd={add} />
        <View className="overflow-hidden rounded-card bg-surface">
          <ListHeading title="Tags" icon={TAG_ICON} />
          {shown.length === 0 ? (
            <>
              <Hairline />
              <View className="px-grid-2 py-3">
                <Text className="font-language text-body text-ink-mid">No tags yet.</Text>
              </View>
            </>
          ) : (
            shown.map((tag) => (
              <View key={`${variant}-${tag.id}`}>
                <Hairline />
                {variant === 'A' ? (
                  <ConventionRow
                    tag={tag}
                    onOpen={() => setRenaming(tag)}
                    onDelete={() => void askDelete(tag)}
                  />
                ) : (
                  <InlineRow
                    tag={tag}
                    tags={tags}
                    asking={asking?.id === tag.id ? asking.what : undefined}
                    onAsk={(what) => setAsking(what ? { id: tag.id, what } : undefined)}
                    onRename={(name) => rename(tag, name)}
                    onDelete={() => {
                      remove(tag);
                      setAsking(undefined);
                    }}
                  />
                )}
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </>
  );
}
