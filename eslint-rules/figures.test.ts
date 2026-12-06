import { lint } from './lint';

describe('figures/own-the-rounding', () => {
  it.each([
    [
      'a screen rounding',
      'app/(tabs)/(today)/index.tsx',
      `const centre = String(Math.round(kcal));`,
    ],
    ['a component rounding', 'src/components/GoalCard.tsx', `const now = Math.round(percent);`],
    [
      'a component formatting to a place',
      'src/components/PastGoals.tsx',
      `const s = kg.toFixed(1);`,
    ],
    [
      'a form helper formatting to a place',
      'src/components/goalForm.ts',
      `const s = (x).toFixed(2);`,
    ],
  ])('reports %s', (_, file, code) => {
    // Given a screen or a component rounding or formatting a figure where it shows it (#374: the
    // field rounded one way and the note another, and 1.45 read 1.5 in one and 1.4 in the other)
    const source = code;

    // When it is linted
    const reported = lint(source, file);

    // Then the rule reports it
    expect(reported).toContain('figures/own-the-rounding');
  });

  it.each([
    [
      'figures.ts, where a figure is rounded',
      'src/components/figures.ts',
      `const w = Math.round(weight);`,
    ],
    [
      'the domain, which rounds for its own sums',
      'src/domain/abv.ts',
      `const a = Math.round(x * 1e6) / 1e6;`,
    ],
    [
      'a test, which works expected values out',
      'src/components/figures.test.ts',
      `const w = (1.45).toFixed(1);`,
    ],
    ['a use of a figures helper', 'app/add-food.tsx', `const label = wholeKcal(calories);`],
  ])('accepts %s', (_, file, code) => {
    // Given code that does not round where a figure is shown
    const source = code;

    // When it is linted
    const reported = lint(source, file);

    // Then the rule does not report it
    expect(reported).not.toContain('figures/own-the-rounding');
  });
});

describe('figures/own-the-rounding, what is not a rounding of a figure', () => {
  it.each([
    ['a round of something that is not Math', `const s = clock.round(now);`],
    ['a floor of something that is not Math', `const s = list.floor(index);`],
  ])('accepts %s', (_, code) => {
    // Given a call named like a rounding on an object that is not Math
    const source = code;

    // When it is linted as a component
    const reported = lint(source, 'src/components/Calendar.tsx');

    // Then the rule does not report it: only Math's roundings are a figure's
    expect(reported).not.toContain('figures/own-the-rounding');
  });
});

describe('figures/own-the-rounding, the other ways to round and format', () => {
  it.each([
    ['Math.floor', 'src/components/proteinWords.ts', `const known = Math.floor(grams);`],
    ['Math.ceil', 'src/components/proteinWords.ts', `const left = Math.ceil(grams);`],
    ['Math.trunc', 'app/(tabs)/(today)/index.tsx', `const whole = Math.trunc(kcal);`],
    ['toPrecision', 'src/components/PastGoals.tsx', `const s = kg.toPrecision(3);`],
    ['toLocaleString', 'src/components/ReviewLedger.tsx', `const s = kcal.toLocaleString();`],
  ])('reports %s', (_, file, code) => {
    // Given a screen or a component rounding or formatting a figure another way than round or toFixed
    // (#380's altitude review: proteinWords.ts rounds the Protein Floor up where the ledger rounds it
    // to the nearest, and the rule's first net let it through)
    const source = code;

    // When it is linted
    const reported = lint(source, file);

    // Then the rule reports it
    expect(reported).toContain('figures/own-the-rounding');
  });
});
