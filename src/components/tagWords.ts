import { foodCount } from './foodCount';

type Counted = { name: string; foods: number };

/** The reference's words above *Merge*: what becomes of the Tag renamed and the one it merges into. */
export const mergeWarning = (tag: Counted, into: Counted) =>
  `“${into.name}” already exists — its ${foodCount(into.foods)} and this tag’s ${foodCount(tag.foods)} become one tag.`;

/** What the system asks before a Tag carried by `foods` foods is deleted (DESIGN.md, *Lists and rows*). */
export const deleteTagQuestion = ({ name, foods }: { name: string; foods: number }) => ({
  title: `Delete “${name}”?`,
  message:
    foods === 0
      ? 'No foods carry it.'
      : `It comes off ${foodCount(foods)}. The foods stay in your catalog.`,
});
