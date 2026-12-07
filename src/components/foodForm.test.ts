import { foodAsEdited, foodForm, foodOf, formOf, formOfFood } from './foodForm';

/** What each field is told, by its name. */
const faults = (typed: Record<string, string>) =>
  Object.fromEntries(
    foodForm
      .safeParse({ fibre: '', abv: '', ...typed })
      .error?.issues.map(({ path, message }) => [path[0], message]) ?? [],
  );

describe('foodOf', () => {
  it.each([
    ['not stated', undefined, undefined, undefined],
    ['none', 0, 0, 0],
    ['some, its percent made grams', 16.8, 13, 10.257],
  ])('makes a food of a form whose fibre and alcohol are %s', (_, fibre, abv, alcohol) => {
    // Given what a form said
    const said = { name: 'Oats', protein: 1, carbohydrate: 2, fat: 3, fibre, abv };

    // When a food is made of it
    const food = foodOf(said);

    // Then each figure is in its own place, and nothing else with them
    expect(food).toStrictEqual({
      name: 'Oats',
      macros: { protein: 1, carbohydrate: 2, fat: 3, fibre, alcohol },
    });
  });
});

describe('foodForm', () => {
  it('asks for each of the figures and the name, when all are blank', () => {
    // Given a form as it opens
    const typed = { name: '', protein: '', carbohydrate: '', fat: '' };

    // When it is translated
    const told = faults(typed);

    // Then each field is asked for by name, a blank figure never taken as 0
    expect(told).toEqual({
      name: 'Enter a name for this food',
      protein: 'Enter protein per 100\u00a0g',
      carbohydrate: 'Enter carbohydrate per 100\u00a0g',
      fat: 'Enter fat per 100\u00a0g',
    });
  });

  it('says which of fibre and alcohol is negative, and that alcohol is over 100', () => {
    // Given the optional figures out of their range, a form each
    const oats = { name: 'Oats', protein: '1', carbohydrate: '2', fat: '3', fibre: '', abv: '' };

    // When each is translated
    const told = [
      faults({ ...oats, fibre: '-0.1', abv: '-1' }),
      faults({ ...oats, abv: '100.1' }),
      faults({ ...oats, fibre: '0', abv: '100' }),
    ];

    // Then each field is told its own fault, and 0 and 100 have none
    expect(told).toEqual([
      { fibre: 'Fibre can’t be negative', abv: 'Alcohol can’t be negative' },
      { abv: 'ABV can’t be over 100%' },
      {},
    ]);
  });

  it('refuses a name of spaces, and says which macro is negative', () => {
    // Given a name that says nothing, and each macro below zero
    const typed = { name: '  ', protein: '-1', carbohydrate: '-0,1', fat: '-20' };

    // When it is translated
    const told = faults(typed);

    // Then each field is told its own fault
    expect(told).toEqual({
      name: 'Enter a name for this food',
      protein: 'Protein can’t be negative',
      carbohydrate: 'Carbohydrate can’t be negative',
      fat: 'Fat can’t be negative',
    });
  });

  it('gives each figure in its own place, a 0 kept and the name as typed', () => {
    // Given a form filled with a comma, a point and a zero
    const macros = { protein: '13,2', carbohydrate: '56.1', fat: '0', fibre: '', abv: '' };
    const typed = { name: ' OATS ', ...macros };

    // When it is translated
    const translated = foodForm.safeParse(typed);

    // Then the figures are as typed
    expect(translated.data).toEqual({ name: ' OATS ', protein: 13.2, carbohydrate: 56.1, fat: 0 });
  });
});

describe('formOf', () => {
  it('gives a product as the form would have it typed: a 0 as 0, a figure not stated blank', () => {
    // Given Heineken as Open Food Facts offers it: 0 g protein, 3.2 g carbohydrate, no fat or fibre stated, 5% ABV
    const heineken = {
      name: 'Heineken Beer',
      barcode: '8712000900045',
      protein: 0,
      carbohydrate: 3.2,
      abv: 5,
      statedKcal: 42,
      source: 'Open Food Facts' as const,
    };

    // When it is given to the form
    const form = formOf(heineken);

    // Then each field holds its figure as text, the 0 kept and the figures not stated blank
    expect(form).toEqual({
      name: 'Heineken Beer',
      protein: '0',
      carbohydrate: '3.2',
      fat: '',
      fibre: '',
      abv: '5',
    });
  });

  it('gives each figure to a tenth of a gram, a figure stated to many digits as the tenth it is nearest', () => {
    // Given the wrap as Open Food Facts states it, figures to fifteen digits, and an ABV a hundredth under 5
    const wrap = {
      name: 'High protein low carb + fibre wraps',
      barcode: '9334169000566',
      protein: 36.6666666666667,
      carbohydrate: 12.7142857142857,
      fat: 9.28571428571429,
      fibre: 16.7142857142857,
      abv: 4.96,
      statedKcal: 246,
      source: 'Open Food Facts' as const,
    };

    // When it is given to the form
    const form = formOf(wrap);

    // Then each field holds the nearest tenth (36.7, 12.7, 9.3, 16.7), and a whole tenth carries no trailing zero (5)
    expect(form).toEqual({
      name: 'High protein low carb + fibre wraps',
      protein: '36.7',
      carbohydrate: '12.7',
      fat: '9.3',
      fibre: '16.7',
      abv: '5',
    });
  });

  it('rounds a figure at a half tenth the way the filled note says it, so the field and its note agree', () => {
    // Given a folded label whose carbohydrate offered is 1.45 (a float just under the half) and fibre 0.15
    const folded = {
      name: 'Wrap',
      barcode: '9334169000566',
      protein: 10,
      carbohydrate: 1.45,
      fat: 5,
      fibre: 0.15,
      statedKcal: 100,
      source: 'Open Food Facts' as const,
    };

    // When it is given to the form
    const form = formOf(folded);

    // Then the field holds 1.4 and 0.1, as the note's 1.4 g and 0.1 g read (toFixed(1) of the stored floats)
    expect(form.carbohydrate).toBe('1.4');
    expect(form.fibre).toBe('0.1');
  });
});

describe('foodAsEdited', () => {
  it('keeps a stored figure the form shows to a tenth and was left as shown, and takes a figure that was changed', () => {
    // Given a Food stored at 1.45 g protein, 3.04 carbohydrate, 0.25 fat, no fibre and 3.945 g alcohol (5 %), shown as 1.4, 3, 0.3, blank and 5
    const stored = {
      id: 1,
      name: 'Cake',
      macros: { protein: 1.45, carbohydrate: 3.04, fat: 0.25, alcohol: 3.945 },
    };

    // When the form says the name changed, the protein left as shown, the carbohydrate changed to 4, the fat as shown, and the alcohol as shown
    const food = foodAsEdited(
      { name: 'Sponge', protein: 1.4, carbohydrate: 4, fat: 0.3, fibre: undefined, abv: 5 },
      stored,
    );

    // Then the name and the carbohydrate are the new ones, and the other figures are as stored
    expect(food).toEqual({
      name: 'Sponge',
      macros: {
        protein: 1.45,
        carbohydrate: 4,
        fat: 0.25,
        fibre: undefined,
        alcohol: 3.945,
      },
    });
  });
});

describe('foodAsEdited, alcohol', () => {
  it('keeps the stored alcohol when its percent is left as the field showed it to a tenth, and takes one that was changed or newly given', () => {
    // Given a Food stored at 3.58995 g alcohol (4.55 %, shown to a tenth), and one with none
    const stored = {
      id: 1,
      name: 'Cider',
      macros: { protein: 0, carbohydrate: 3, fat: 0, alcohol: 3.58995 },
    };
    const none = { id: 2, name: 'Water', macros: { protein: 0, carbohydrate: 0, fat: 0 } };
    const shown = formOfFood(stored).abv;
    const form = { name: 'Cider', protein: 0, carbohydrate: 3, fat: 0, fibre: undefined };

    // When the percent is left as shown, changed to 6, and given to the Food with none
    const left = foodAsEdited({ ...form, abv: Number(shown) }, stored);
    const changed = foodAsEdited({ ...form, abv: 6 }, stored);
    const given = foodAsEdited({ ...form, abv: 5 }, none);

    // Then the stored alcohol stays, the changed percent is 6 % of grams (4.734 g), and the new one 5 % (3.945 g)
    expect(left.macros.alcohol).toBe(3.58995);
    expect(changed.macros.alcohol).toBeCloseTo(4.734, 6);
    expect(given.macros.alcohol).toBeCloseTo(3.945, 6);
  });
});

describe('formOfFood', () => {
  it('gives a kept Food as typed: each figure to a tenth, a stated 0 as 0, alcohol as the percent it was typed as, and a figure not stated blank', () => {
    // Given a beer that states a fibre of 0 and 3.945 g of alcohol (5 % by volume), and oats that state neither
    const beer = {
      id: 1,
      name: 'Beer',
      macros: { protein: 1.45, carbohydrate: 3.04, fat: 0, fibre: 0, alcohol: 3.945 },
    };
    const oats = { id: 2, name: 'Oats', macros: { protein: 13.2, carbohydrate: 56.1, fat: 6.5 } };

    // When each is given as the form would have it typed
    const typedBeer = formOfFood(beer);
    const typedOats = formOfFood(oats);

    // Then the beer reads 1.4 (1.45 is 1.4, as every note says it), 3, 0, 0 and 5, and the oats leave fibre and alcohol blank
    expect(typedBeer).toEqual({
      name: 'Beer',
      protein: '1.4',
      carbohydrate: '3',
      fat: '0',
      fibre: '0',
      abv: '5',
    });
    expect(typedOats).toEqual({
      name: 'Oats',
      protein: '13.2',
      carbohydrate: '56.1',
      fat: '6.5',
      fibre: '',
      abv: '',
    });
  });
});

describe('formOfFood, a stated 0 alcohol', () => {
  it('opens a Food that states 0 alcohol at 0, not blank', () => {
    // Given a Food that states 0 g alcohol and 0 g fibre
    const water = {
      id: 1,
      name: 'Water',
      macros: { protein: 0, carbohydrate: 0, fat: 0, fibre: 0, alcohol: 0 },
    };

    // When it is given as the form would have it typed
    const typed = formOfFood(water);

    // Then the alcohol percent and the fibre read 0
    expect(typed.abv).toBe('0');
    expect(typed.fibre).toBe('0');
  });
});
