import { knownTag, mergeTarget, sameTagName, tagAdded, tagName, tagNameFault } from './tag';

describe('mergeTarget', () => {
  const breakfast = { id: 1, name: 'Breakfast' };
  const dinner = { id: 2, name: 'Dinner' };

  it.each([
    ['another Tag’s name', 'Dinner', dinner],
    ['another Tag’s name in another case', ' dinner ', dinner],
    ['its own name re-cased, a rename', 'BREAKFAST', undefined],
    ['a new name, a rename', 'Brunch', undefined],
  ])('takes Breakfast renamed to %s', (_, typed, target) => {
    // Given Breakfast and Dinner
    const tags = [breakfast, dinner];

    // When Breakfast's new name is judged
    const into = mergeTarget(tags, breakfast.id, typed);

    // Then it merges into the Tag that holds the name, or is a rename
    expect(into).toEqual(target);
  });
});

describe('knownTag', () => {
  it.each([
    ['breakfast', 'Breakfast'],
    ['Lunch', 'Lunch'],
    ['Dinner', undefined],
  ])('finds %j among Breakfast and Lunch as %j', (typed, found) => {
    // Given Breakfast and Lunch offered
    const offered = ['Breakfast', 'Lunch'];

    // When a typed name is looked for
    const kept = knownTag(offered, typed);

    // Then it is the offered spelling, or none
    expect(kept).toBe(found);
  });
});

describe('tagNameFault', () => {
  it.each([
    ['', 'blank'],
    ['   ', 'blank'],
    ['a'.repeat(31), 'too long'],
    [` ${'a'.repeat(30)} `, undefined],
  ])('judges %j as %s', (given, fault) => {
    // Given a name as typed
    const typed = given;

    // When it is judged
    const judged = tagNameFault(typed);

    // Then the fault is named, or there is none
    expect(judged).toBe(fault);
  });
});

describe('tagName', () => {
  it.each(['', '   '])('refuses a blank name, %j', (given) => {
    // Given a name of nothing, or of blanks
    const typed = given;

    // When it is made a Tag's name
    const naming = () => tagName(typed);

    // Then it is refused
    expect(naming).toThrow('a Tag name must not be blank');
  });

  it('keeps a name of 30 characters, and refuses one of 31', () => {
    // Given a name of 30 characters and one of 31
    const thirty = 'a'.repeat(30);

    // When each is made a Tag's name
    const naming = () => tagName(`${thirty}b`);

    // Then the 30 is kept and the 31 refused
    expect(tagName(thirty)).toBe(thirty);
    expect(naming).toThrow('a Tag name must be at most 30 characters');
  });

  it('keeps a name trimmed, in the case it was typed', () => {
    // Given a name with blanks around it, in mixed case
    const typed = '  High Protein ';

    // When it is made a Tag's name
    const name = tagName(typed);

    // Then it is trimmed, and its case kept
    expect(name).toBe('High Protein');
  });
});

describe('sameTagName', () => {
  it.each([
    ['Breakfast', 'breakfast', true],
    ['ÆBLE', 'æble', true],
    ['Café', 'Cafe', false],
  ])('takes %s and %s as one Tag: %s', (a, b, one) => {
    // Given two names
    const names = [a, b] as const;

    // When they are compared
    const same = sameTagName(...names);

    // Then they are one Tag when they differ only in case, and accents are letters of their own
    expect(same).toBe(one);
  });

  it('keeps Straße and STRASSE apart, folding to lower case rather than upper', () => {
    // Given ß, whose capital is two letters
    const names = ['Straße', 'STRASSE'] as const;

    // When they are compared
    const same = sameTagName(...names);

    // Then they are two Tags
    expect(same).toBe(false);
  });
});

describe('tagAdded', () => {
  it('chooses a Tag once, whether it is typed as one already on or as a New tag twice', () => {
    // Given Breakfast offered and on, and Lunch a New tag already added and on
    const offered = ['Breakfast', 'Lunch'];
    const chosen = ['Breakfast', 'Lunch'];
    const added = ['Lunch'];

    // When breakfast and Lunch are typed again, in other cases
    const again = tagAdded(offered, chosen, added, 'breakfast');
    const alsoAgain = tagAdded(offered, chosen, added, 'lunch');

    // Then each stays chosen once, and no New tag is added
    expect(again).toEqual({ chosen: ['Breakfast', 'Lunch'], added: ['Lunch'] });
    expect(alsoAgain).toEqual({ chosen: ['Breakfast', 'Lunch'], added: ['Lunch'] });
  });
});
