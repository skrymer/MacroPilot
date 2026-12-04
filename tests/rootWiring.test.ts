import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { missingProviders, unpresentedForms } from './rootWiring';

/**
 * The screen tests render through `TestProviders`, so a store the root layout never provides passes
 * every one of them and crashes the app: on #286 Manage tags threw *useTagStore needs a
 * TagStoreProvider* on the emulator, and Rename tag, unregistered, showed no title and no Cancel. This
 * reads the files as text and asks that the root layout gives every provider the tests give, and
 * presents every root page that is a form as a form.
 */

const root = path.join(__dirname, '..');
const read = (file: string) => readFileSync(path.join(root, file), 'utf8');

/** Each page at the root of app/, by route name, to its text. */
const rootPages = () =>
  Object.fromEntries(
    readdirSync(path.join(root, 'app'))
      .filter((file) => /^[a-z][\w-]*\.tsx$/.test(file) && !file.endsWith('.test.tsx'))
      .map((file) => [file.replace(/\.tsx$/, ''), read(`app/${file}`)]),
  );

describe('the root layout', () => {
  it('finds a provider the screen tests are given that the layout lacks, as on #286', () => {
    // Given test providers with a TagStoreProvider, and a layout without one
    const tests = '<FoodStoreProvider store={foods}><TagStoreProvider store={tags}>';
    const layout = '<FoodStoreProvider store={foodStore}><EntryStoreProvider store={entries}>';

    // When they are compared
    const missing = missingProviders(tests, layout);

    // Then TagStoreProvider is named
    expect(missing).toEqual(['TagStoreProvider']);
  });

  it('finds a form page the layout leaves unpresented, as Rename tag was', () => {
    // Given two form pages and a layout presenting only one, and a page that is no form
    const pages = {
      'add-food': '<FormPage title="Add food">',
      'rename-tag': '<FormPage title="Rename tag">',
      seed: '<Today />',
    };
    const layout = '<Stack.Screen name="add-food" options={form} />';

    // When they are compared
    const unpresented = unpresentedForms(pages, layout);

    // Then rename-tag alone is named
    expect(unpresented).toEqual(['rename-tag']);
  });

  it('gives every provider the screen tests are given', () => {
    // Given the providers TestProviders hands every screen test, and the root layout
    const tests = read('src/components/TestProviders.tsx');

    // When the root layout is read for them
    const missing = missingProviders(tests, read('app/_layout.tsx'));

    // Then it lacks none
    expect(missing).toEqual([]);
  });

  it('presents every root page that is a form as a form', () => {
    // Given each page at the root of app/
    const pages = rootPages();

    // When the root layout is read for those that draw a form
    const unpresented = unpresentedForms(pages, read('app/_layout.tsx'));

    // Then none is left to the root stack's default, with no title and no Cancel
    expect(Object.keys(pages).length).toBeGreaterThan(5);
    expect(unpresented).toEqual([]);
  });
});
