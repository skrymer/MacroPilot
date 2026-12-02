/** A list of names with one turned on or off: added when absent, taken out when there. */
export const toggled = (names: readonly string[], name: string): readonly string[] =>
  names.includes(name) ? names.filter((n) => n !== name) : [...names, name];
