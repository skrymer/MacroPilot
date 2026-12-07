/** A name the user gives a group of Foods (CONTEXT.md, **Tag**). */
export type Tag = { id: number; name: string };

/** Tags in the phone's own alphabetical order, ignoring case. */
export function inTagOrder<T extends Tag>(tags: readonly T[]): T[] {
  const { compare } = new Intl.Collator(undefined, { sensitivity: 'accent' });
  return [...tags].sort((a, b) => compare(a.name, b.name));
}

/** Each Tag the foods carry, once, in the phone's alphabetical order. */
export function tagsCarried(foods: readonly { tags?: readonly Tag[] }[]): Tag[] {
  const byId = new Map(foods.flatMap((food) => food.tags ?? []).map((tag) => [tag.id, tag]));
  return inTagOrder([...byId.values()]);
}

/** A Tag's name folded for matching: case gone, across the whole of Unicode; accents kept. */
export const foldedTagName = (name: string): string => name.toLowerCase();

/** Whether two names are one Tag's: equal but for case, across the whole of Unicode; accents count. */
export const sameTagName = (a: string, b: string): boolean => foldedTagName(a) === foldedTagName(b);

/**
 * The Tag a rename of the Tag `id` merges into: another Tag already holding the name typed, in any
 * case; none when it is a rename, the Tag's own name re-cased included.
 */
export const mergeTarget = <T extends Tag>(
  tags: readonly T[],
  id: number,
  typed: string,
): T | undefined => tags.find((tag) => tag.id !== id && sameTagName(tag.name, typed.trim()));

/** The offered Tag a typed name is, in its kept spelling, or none: a new Tag (CONTEXT.md, Tag). */
export const knownTag = (offered: readonly string[], typed: string): string | undefined =>
  offered.find((kept) => sameTagName(kept, typed));

/**
 * A name typed as a New tag, added to a form's Tags: one the offered Tags have in any case is that
 * Tag, spelt as kept, and any other is a New tag; either way it is chosen once, never twice.
 */
export function tagAdded(
  offered: readonly string[],
  chosen: readonly string[],
  added: readonly string[],
  typed: string,
): { chosen: string[]; added: string[] } {
  const kept = knownTag(offered, typed);
  const name = kept ?? typed;
  return {
    added: kept ? [...added] : [...added, typed],
    chosen: chosen.includes(name) ? [...chosen] : [...chosen, name],
  };
}

/** The longest a Tag's name is, in characters. */
export const TAG_NAME_MAX = 30;

/** What is wrong with a name typed for a Tag, or nothing: the rules `tagName` keeps, for a form. */
export function tagNameFault(given: string): 'blank' | 'too long' | undefined {
  const name = given.trim();
  if (name === '') return 'blank';
  if (name.length > TAG_NAME_MAX) return 'too long';
  return undefined;
}

/** A Tag's name as it is kept: trimmed, refused when blank or longer than `TAG_NAME_MAX`. */
export function tagName(given: string): string {
  const fault = tagNameFault(given);
  if (fault === 'blank') throw new Error('a Tag name must not be blank');
  if (fault === 'too long') {
    throw new Error(`a Tag name must be at most ${TAG_NAME_MAX} characters`);
  }
  return given.trim();
}
