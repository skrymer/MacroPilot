import { tagForm } from './tagForm';

describe('tagForm', () => {
  it.each([
    ['   ', 'Enter a name for this tag'],
    ['x'.repeat(31), 'A tag name is at most 30 characters'],
  ])('refuses "%s": %s', (typed, fault) => {
    // Given what was typed in the field
    const form = { name: typed };

    // When it is translated
    const translated = tagForm.safeParse(form);

    // Then the field is told its fault
    expect(translated.error?.issues.map(({ message }) => message)).toEqual([fault]);
  });
});
