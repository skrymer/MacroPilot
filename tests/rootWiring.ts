/** Each `<SomethingProvider` element opened in `source`. */
const providers = (source: string) =>
  new Set([...source.matchAll(/<(\w+Provider)\b/g)].map((match) => match[1]!));

/** The providers the screen tests are given (`testProviders`' text) that the root layout lacks. */
export function missingProviders(testProviders: string, layout: string): string[] {
  const given = providers(layout);
  return [...providers(testProviders)].filter((provider) => !given.has(provider));
}

/**
 * The root pages that draw a form (`pages`, each name to its text) which the root layout does not
 * present with the form's options, and so shows with no title and no Cancel.
 */
export function unpresentedForms(pages: Record<string, string>, layout: string): string[] {
  return Object.entries(pages)
    .filter(([, text]) => /\b(FormPage|FormHeader)\b/.test(text))
    .map(([name]) => name)
    .filter((name) => !layout.includes(`<Stack.Screen name="${name}" options={form} />`));
}
