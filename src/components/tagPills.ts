/** The most pills a Foods row shows whole; past it, one fewer and the count of the rest. */
const WHOLE = 5;

/** A Foods row's tags as pills: five whole, or with six or more the first four and how many more. */
export function tagPills(tags: readonly string[]) {
  if (tags.length <= WHOLE) return { shown: [...tags], more: 0 };
  return { shown: tags.slice(0, WHOLE - 1), more: tags.length - (WHOLE - 1) };
}
