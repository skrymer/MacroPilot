// THROWAWAY: the Tags field on Add food. See app/prototype/NOTES.md.
import { Stack, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button } from '@/components/Button';
import { FieldFrame } from '@/components/FieldFrame';
import { useFormPresentation } from '@/components/FormHeader';
import { FormPage } from '@/components/FormPage';
import { grams } from '@/components/figures';
import { Hairline } from '@/components/Hairline';
import { Input } from '@/components/Input';
import { Text } from '@/components/Text';
import { useRipple } from '@/components/useRipple';
import { useTint } from '@/components/useTint';

type Variant = 'A' | 'B' | 'C';
type Library = 'some' | 'none';

/** Someone's tags by meal, as Manage tags would list them. */
const TAGS = ['Breakfast', 'Dinner', 'Drinks', 'High protein', 'Lunch', 'Pre-workout', 'Snacks'];

/** Skyr, as its label gives it. */
const FIELDS: [string, string][] = [
  ['Name', 'Skyr'],
  [`Protein per ${grams(100)}`, '11'],
  [`Carbohydrate per ${grams(100)}`, '4'],
  [`Fat per ${grams(100)}`, '0.2'],
  [`Fibre per ${grams(100)}, optional`, ''],
  ['Alcohol % volume, optional', ''],
];

const CHECK = { ios: 'checkmark', android: 'check' } as const;
const CHEVRON = { ios: 'chevron.right', android: 'chevron_right' } as const;
const REMOVE = { ios: 'xmark', android: 'close' } as const;
const PLUS = { ios: 'plus', android: 'add' } as const;

const VARIANTS: { value: Variant; label: string }[] = [
  { value: 'A', label: 'A · chips' },
  { value: 'B', label: 'B · a page' },
  { value: 'C', label: 'C · type to find' },
];
const LIBRARIES: { value: Library; label: string }[] = [
  { value: 'some', label: '7 tags' },
  { value: 'none', label: 'No tags yet' },
];

const key = (name: string) => name.trim().toLowerCase();
const byName = (names: string[]) => [...names].sort((a, b) => key(a).localeCompare(key(b)));

function BarChips<T extends string>({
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

/** A tag that is on or off: filled in `accent` when on, outlined in `edge` when off. */
function TagChip({ name, on, onPress }: { name: string; on: boolean; onPress: () => void }) {
  const tint = useTint();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={name}
      onPress={onPress}
      android_ripple={useRipple(on ? 'on-accent' : 'ink')}
      className={`min-h-target min-w-target flex-row items-center gap-1 rounded-full px-3 ios:active:opacity-60 ${
        on ? 'bg-accent' : 'border border-edge'
      }`}
    >
      {on ? <SymbolView name={CHECK} size={14} tintColor={tint['on-accent']} /> : null}
      <Text className={`font-language text-label ${on ? 'text-on-accent' : 'text-ink'}`}>
        {name}
      </Text>
    </Pressable>
  );
}

/** A new tag's field and its Add, which puts the tag on at once. */
function NewTag({ onAdd, label = 'New tag' }: { onAdd: (name: string) => void; label?: string }) {
  const [name, setName] = useState('');
  return (
    <View className="flex-row items-center gap-grid-1">
      <Input
        accessibilityLabel={label}
        placeholder={label}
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
  );
}

/** A: every tag as a chip in the form, and a field for a new one. */
function ChipsField({
  library,
  on,
  toggle,
  add,
}: {
  library: string[];
  on: string[];
  toggle: (name: string) => void;
  add: (name: string) => void;
}) {
  return (
    <FieldFrame label="Tags, optional">
      <View className="gap-grid-1">
        {library.length > 0 ? (
          <View className="flex-row flex-wrap gap-grid-1">
            {library.map((name) => (
              <TagChip key={name} name={name} on={on.includes(name)} onPress={() => toggle(name)} />
            ))}
          </View>
        ) : null}
        <NewTag onAdd={add} />
      </View>
    </FieldFrame>
  );
}

/** B: a row in the form saying which tags, opening a page of them. */
function TagsRow({ on, onOpen }: { on: string[]; onOpen: () => void }) {
  const tint = useTint();
  return (
    <FieldFrame label="Tags, optional">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Tags, ${on.length ? on.join(', ') : 'none'}`}
        onPress={onOpen}
        android_ripple={useRipple('ink')}
        className="min-h-target min-w-target flex-row items-center gap-grid-1 rounded-2xl border border-edge bg-surface-lift px-3 py-2 ios:active:opacity-60"
      >
        <Text
          className={`flex-1 font-language text-body ${on.length ? 'text-ink' : 'text-ink-mid'}`}
        >
          {on.length ? on.join(', ') : 'None'}
        </Text>
        <SymbolView name={CHEVRON} size={16} tintColor={tint['ink-mid']} />
      </Pressable>
    </FieldFrame>
  );
}

/** B's page: a new tag's field, then every tag with a tick on the ones on. */
function TagsPage({
  library,
  on,
  toggle,
  add,
  onDone,
}: {
  library: string[];
  on: string[];
  toggle: (name: string) => void;
  add: (name: string) => void;
  onDone: () => void;
}) {
  const tint = useTint();
  const ripple = useRipple('ink');
  return (
    <FormPage title="Tags" onCancel={onDone} action="Done" onAction={onDone}>
      <NewTag onAdd={add} />
      {library.length === 0 ? (
        <Text className="font-language text-body text-ink-mid">No tags yet.</Text>
      ) : (
        <View className="-mx-grid-2">
          {library.map((name) => (
            <View key={name}>
              <Hairline />
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on.includes(name) }}
                accessibilityLabel={name}
                onPress={() => toggle(name)}
                android_ripple={ripple}
                className="min-h-target min-w-target flex-row items-center px-grid-2 py-3 ios:active:opacity-60"
              >
                <Text className="flex-1 font-language text-body text-ink">{name}</Text>
                {on.includes(name) ? (
                  <SymbolView name={CHECK} size={20} tintColor={tint['accent-edge']} />
                ) : null}
              </Pressable>
            </View>
          ))}
        </View>
      )}
    </FormPage>
  );
}

/** C: the tags on as chips with an X, and a field that finds a tag or adds the one typed. */
function FindField({
  library,
  on,
  toggle,
  add,
}: {
  library: string[];
  on: string[];
  toggle: (name: string) => void;
  add: (name: string) => void;
}) {
  const tint = useTint();
  const ripple = useRipple('ink');
  const [typed, setTyped] = useState('');
  const found = typed.trim()
    ? library.filter((name) => !on.includes(name) && key(name).includes(key(typed)))
    : [];
  const exact = library.some((name) => key(name) === key(typed));
  const pick = (name: string) => {
    if (library.includes(name)) toggle(name);
    else add(name);
    setTyped('');
  };
  return (
    <FieldFrame label="Tags, optional">
      <View className="gap-grid-1">
        {on.length > 0 ? (
          <View className="flex-row flex-wrap gap-grid-1">
            {on.map((name) => (
              <Pressable
                key={name}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${name}`}
                onPress={() => toggle(name)}
                android_ripple={ripple}
                className="min-h-target min-w-target flex-row items-center gap-1 rounded-full border border-edge pl-3 pr-2 ios:active:opacity-60"
              >
                <Text className="font-language text-label text-ink">{name}</Text>
                <SymbolView name={REMOVE} size={14} tintColor={tint['ink-mid']} />
              </Pressable>
            ))}
          </View>
        ) : null}
        <Input
          accessibilityLabel="Add a tag"
          placeholder="Add a tag"
          value={typed}
          onChangeText={setTyped}
          onSubmitEditing={() => typed.trim() && pick(typed.trim())}
          submitBehavior="submit"
          className="border border-edge bg-surface-lift font-language text-body"
        />
        {typed.trim() ? (
          <View className="overflow-hidden rounded-2xl border border-edge">
            {found.map((name, i) => (
              <View key={name}>
                {i > 0 ? <Hairline /> : null}
                <Pressable
                  accessibilityRole="button"
                  onPress={() => pick(name)}
                  android_ripple={ripple}
                  className="min-h-target min-w-target justify-center px-3 py-2 ios:active:opacity-60"
                >
                  <Text className="font-language text-body text-ink">{name}</Text>
                </Pressable>
              </View>
            ))}
            {exact ? null : (
              <View>
                {found.length > 0 ? <Hairline /> : null}
                <Pressable
                  accessibilityRole="button"
                  onPress={() => pick(typed.trim())}
                  android_ripple={ripple}
                  className="min-h-target min-w-target flex-row items-center gap-grid-1 px-3 py-2 ios:active:opacity-60"
                >
                  <SymbolView name={PLUS} size={16} tintColor={tint['accent-edge']} />
                  <Text className="font-language-bold text-body text-accent-edge">
                    {`Add “${typed.trim()}”`}
                  </Text>
                </Pressable>
              </View>
            )}
          </View>
        ) : null}
      </View>
    </FieldFrame>
  );
}

export default function TagFieldPrototype() {
  const { variant: asked } = useLocalSearchParams<{ variant?: string }>();
  const [variant, setVariant] = useState<Variant>(asked === 'B' || asked === 'C' ? asked : 'A');
  const [state, setState] = useState<Library>('some');
  const [added, setAdded] = useState<string[]>([]);
  const [on, setOn] = useState<string[]>([]);
  const [picking, setPicking] = useState(false);
  const form = useFormPresentation();
  const library = byName([...(state === 'some' ? TAGS : []), ...added]);

  const toggle = (name: string) =>
    setOn(on.includes(name) ? on.filter((n) => n !== name) : byName([...on, name]));
  // A name that is a tag already, in any case, is that tag; a new one is kept with the food on Save.
  const add = (name: string) => {
    const existing = library.find((n) => key(n) === key(name));
    if (existing) {
      if (!on.includes(existing)) setOn(byName([...on, existing]));
      return;
    }
    setAdded([...added, name]);
    setOn(byName([...on, name]));
  };
  const reset = (next: () => void) => {
    next();
    setAdded([]);
    setOn([]);
    setPicking(false);
  };

  if (variant === 'B' && picking) {
    return (
      <>
        <Stack.Screen options={form} />
        <TagsPage
          library={library}
          on={on}
          toggle={toggle}
          add={add}
          onDone={() => setPicking(false)}
        />
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={form} />
      <FormPage
        title="Add food"
        onCancel={() => undefined}
        action="Save food"
        onAction={() => undefined}
      >
        <View className="gap-1 rounded-2xl border border-line p-2">
          <BarChips
            chips={VARIANTS}
            chosen={variant}
            onChoose={(v) => reset(() => setVariant(v))}
          />
          <BarChips chips={LIBRARIES} chosen={state} onChoose={(s) => reset(() => setState(s))} />
        </View>
        {FIELDS.map(([label, value]) => (
          <FieldFrame key={label} label={label}>
            <Input
              accessibilityLabel={label}
              defaultValue={value}
              className="border border-edge bg-surface-lift font-language text-body"
            />
          </FieldFrame>
        ))}
        {variant === 'A' ? (
          <ChipsField library={library} on={on} toggle={toggle} add={add} />
        ) : variant === 'B' ? (
          <TagsRow on={on} onOpen={() => setPicking(true)} />
        ) : (
          <FindField library={library} on={on} toggle={toggle} add={add} />
        )}
      </FormPage>
    </>
  );
}
