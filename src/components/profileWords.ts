/** The answers a Profile's sex is chosen from, as they are shown. */
export const SEXES = [
  { label: 'Male', value: 'male' },
  { label: 'Female', value: 'female' },
] as const;

/** The words of the answer that is `value`. */
export const wordsOf = <Value>(answers: readonly { label: string; value: Value }[], value: Value) =>
  answers.find((answer) => answer.value === value)?.label ?? '';
