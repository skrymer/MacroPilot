/** Whether two names are one Tag's: equal but for case, across the whole of Unicode; accents count. */
export const sameTagName = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

/** The longest a Tag's name is, in characters. */
export const TAG_NAME_MAX = 30;

/** A Tag's name as it is kept: trimmed, refused when blank or longer than `TAG_NAME_MAX`. */
export function tagName(given: string): string {
  const name = given.trim();
  if (name === '') throw new Error('a Tag name must not be blank');
  if (name.length > TAG_NAME_MAX) {
    throw new Error(`a Tag name must be at most ${TAG_NAME_MAX} characters`);
  }
  return name;
}
