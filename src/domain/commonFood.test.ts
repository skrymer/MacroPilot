import {
  catalogOffer,
  COMMON_FOODS,
  commonFoodOf,
  logOffer,
  offeredCommonFoods,
} from './commonFood';
import { newFood } from './food';
import { fold } from './foodFilter';

describe('COMMON_FOODS', () => {
  it('holds the curated catalog, a few hundred foods', () => {
    // Given the catalog that ships with the app (249 approved on its review)

    // When its foods are counted
    const count = COMMON_FOODS.length;

    // Then it is within the curated range
    expect(count).toBeGreaterThanOrEqual(200);
    expect(count).toBeLessThanOrEqual(300);
  });
});

describe('commonFoodOf', () => {
  it('takes available carbohydrate as Carbohydrate and total dietary fibre as Fibre, with Alcohol not stated', () => {
    // Given the AFCD's row for broccoli
    const row = {
      key: 'F001905',
      name: 'Broccoli',
      protein: 4,
      availableCarbohydrate: 1.2,
      fat: 0.4,
      totalDietaryFibre: 3.5,
    };

    // When it is made a Common food
    const common = commonFoodOf(row);

    // Then its Macros are the AFCD's, and no Alcohol is stated
    expect(common).toEqual({
      key: 'F001905',
      name: 'Broccoli',
      macros: { protein: 4, carbohydrate: 1.2, fat: 0.4, fibre: 3.5 },
    });
  });

  it('leaves Fibre not stated where the AFCD gives none', () => {
    // Given a row with no total dietary fibre
    const row = {
      key: 'F000001',
      name: 'Squid',
      protein: 15.6,
      availableCarbohydrate: 0,
      fat: 1.3,
      totalDietaryFibre: null,
    };

    // When it is made a Common food
    const { macros } = commonFoodOf(row);

    // Then Fibre is not stated, which is not 0
    expect(macros).toEqual({ protein: 15.6, carbohydrate: 0, fat: 1.3 });
    expect('fibre' in macros).toBe(false);
  });

  it('rounds each figure to the nearest tenth of a gram, as a filled field reads it', () => {
    // Given a row with figures past a tenth, on a half's edge
    const row = {
      key: 'F000002',
      name: 'Made up',
      protein: 1.45,
      availableCarbohydrate: 36.6666666666667,
      fat: 1.15,
      totalDietaryFibre: 2.25,
    };

    // When it is made a Common food
    const { macros } = commonFoodOf(row);

    // Then each reads as Add food's filled field reads it (toATenth): 1.45 as 1.4, 1.15 as 1.1
    expect(macros).toEqual({ protein: 1.4, carbohydrate: 36.7, fat: 1.1, fibre: 2.3 });
  });
});

describe('the catalog', () => {
  it('names every food short, as typed, never blank', () => {
    // Given the catalog that ships with the app

    // When each name is read
    const long = COMMON_FOODS.filter(
      ({ name }) => name.trim() === '' || name.trim() !== name || name.length > 30,
    );

    // Then none is blank, padded or longer than the longest short name (30 letters)
    expect(long).toEqual([]);
  });

  it('gives every food figures the Macros rules take', () => {
    // Given the catalog that ships with the app

    // When each is judged as a new Food would be
    const refused = COMMON_FOODS.filter(({ name, macros }) => {
      try {
        newFood({ name, macros });
        return false;
      } catch {
        return true;
      }
    }).map(({ name }) => name);

    // Then none is refused
    expect(refused).toEqual([]);
  });

  it('names no two foods alike once folded as Log’s filter folds', () => {
    // Given the catalog that ships with the app

    // When its names are folded for case and accents
    const folded = COMMON_FOODS.map(({ name }) => fold(name));

    // Then each is a name of its own
    expect(folded.filter((name, at) => folded.indexOf(name) !== at)).toEqual([]);
  });
});

const common = (key: string, name: string) => ({
  key,
  name,
  macros: { protein: 1, carbohydrate: 1, fat: 1 },
});

const BROCCOLI = common('F001905', 'Broccoli');
const CREME = common('F000003', 'Crème fraîche');
const CARROT = common('F001750', 'Carrot');

describe('offeredCommonFoods', () => {
  it.each([
    ['BROC', [BROCCOLI]],
    ['creme', [CREME]],
    ['FRAÎCHE', [CREME]],
  ])(
    'offers the Common foods whose name holds %s, folded for case and accents',
    (query, offered) => {
      // Given a catalog of broccoli, crème fraîche and carrot
      const catalog = [BROCCOLI, CREME, CARROT];

      // When Log's filter holds the query
      const found = offeredCommonFoods(catalog, query, undefined);

      // Then those whose name holds it are offered
      expect(found).toEqual(offered);
    },
  );

  it.each(['', '   '])('offers none for the query %j', (query) => {
    // Given a catalog
    const catalog = [BROCCOLI, CREME, CARROT];

    // When Log's filter holds nothing but blanks, or nothing at all
    const found = offeredCommonFoods(catalog, query, undefined);

    // Then no Common food is listed unasked
    expect(found).toEqual([]);
  });

  it('offers none while a Tag is chosen', () => {
    // Given a catalog
    const catalog = [BROCCOLI, CREME, CARROT];

    // When Log's filter holds "broc" with the Tag Breakfast (7) chosen
    const found = offeredCommonFoods(catalog, 'broc', 7);

    // Then none is offered: a Common food carries no Tags
    expect(found).toEqual([]);
  });

  it('offers them in name order, whatever order the catalog holds them in', () => {
    // Given a catalog holding a steak before an apple, and a banana last
    const steak = common('F000010', 'Porterhouse steak, grilled');
    const apple = common('F000110', 'apple');
    const banana = common('F000020', 'Banana');

    // When Log's filter holds "a", which all three hold
    const found = offeredCommonFoods([steak, apple, banana], 'a', undefined);

    // Then they are offered by name, ignoring case
    expect(found).toEqual([apple, banana, steak]);
  });
});

describe('logOffer', () => {
  const food = (id: number, name: string) => ({
    id,
    name,
    macros: { protein: 0, carbohydrate: 0, fat: 0 },
  });
  const CARROT_CAKE = food(1, 'Carrot cake');
  const SKYR = food(2, 'Skyr');

  it('offers the Common foods that match below the Foods that match', () => {
    // Given the user's carrot cake and skyr, and a catalog of broccoli and carrot
    const catalog = [BROCCOLI, CARROT];

    // When "carrot" is typed in Log's filter
    const offered = logOffer([CARROT_CAKE, SKYR], catalog, 'carrot', undefined);

    // Then the carrot cake is listed, and the catalog's carrot offered
    expect(offered).toMatchObject({ listed: [CARROT_CAKE], common: [CARROT] });
  });

  it('lists a Common food made a Food only as that Food, whatever it is renamed to', () => {
    // Given the user's Food made from the catalog's broccoli, renamed Broccoli (Coles)
    const made = { ...food(3, 'Broccoli (Coles)'), commonKey: BROCCOLI.key };

    // When "broc" is typed in Log's filter
    const offered = logOffer([made], [BROCCOLI, CARROT], 'broc', undefined);

    // Then the Food is listed, and the catalog's broccoli is not offered
    expect(offered).toMatchObject({ listed: [made], common: [] });
  });

  it('hides a Common food made a Food that is left out, listing neither', () => {
    // Given the user's Food made from the catalog's broccoli, and skyr, the broccoli left out
    const made = { ...food(3, 'Broccoli'), commonKey: BROCCOLI.key };

    // When "broc" is typed in the filter
    const offered = logOffer([made, SKYR], [BROCCOLI, CARROT], 'broc', undefined, new Set([3]));

    // Then neither the Food nor the catalog's broccoli is offered
    expect(offered).toMatchObject({ listed: [], common: [] });
  });

  it('has nothing to find by typing where every Food is left out and there is no catalog', () => {
    // Given the user's skyr alone, left out, and no catalog
    // When the list offers it with nothing typed
    const offered = logOffer([SKYR], [], '', undefined, new Set([2]));

    // Then the filter has nothing to find
    expect(offered.findable).toBe(false);
  });

  it('offers a Common food beside a Food of its name typed in by hand', () => {
    // Given the user's own Broccoli, typed in by hand with no link to the catalog
    const typed = { id: 4, name: 'Broccoli', macros: { protein: 2, carbohydrate: 3, fat: 0 } };

    // When "broc" is typed in Log's filter
    const offered = logOffer([typed], [BROCCOLI, CARROT], 'broc', undefined);

    // Then both are listed: the user's Broccoli and the catalog's
    expect(offered).toMatchObject({ listed: [typed], common: [BROCCOLI] });
  });

  it.each([
    ['one of the Foods alone', 'skyr', false],
    ['a Common food alone', 'broc', false],
    ['both', 'carrot', false],
    ['neither', 'quinoa', true],
    ['nothing, being blank', '  ', false],
  ])('says nothing matched only where a query matches neither: %s', (_, query, nothingMatched) => {
    // Given the user's carrot cake and skyr, and a catalog of broccoli and carrot
    const catalog = [BROCCOLI, CARROT];

    // When the query is typed in Log's filter
    const offered = logOffer([CARROT_CAKE, SKYR], catalog, query, undefined);

    // Then whether nothing matched
    expect(offered.nothingMatched).toBe(nothingMatched);
  });

  it.each([
    ['Foods and a catalog', [CARROT_CAKE], [BROCCOLI], true],
    ['Foods alone', [CARROT_CAKE], [], true],
    ['a catalog alone, with no Foods yet', [], [BROCCOLI], true],
    ['neither', [], [], false],
  ])(
    'has something to find by typing only where there is a Food or a Common food: %s',
    (_, foods, catalog, findable) => {
      // Given those Foods and that catalog
      // When Log offers them with nothing typed
      const offered = logOffer(foods, catalog, '', undefined);

      // Then whether the filter has anything to find
      expect(offered.findable).toBe(findable);
    },
  );

  it('offers nothing over Foods not read, claiming nothing matched', () => {
    // Given the user's Foods unknown, being unread, and a catalog of broccoli and carrot
    const catalog = [BROCCOLI, CARROT];

    // When "carrot" is typed in Log's filter
    const offered = logOffer(null, catalog, 'carrot', undefined);

    // Then no Common food is offered, one of which may already be a Food, nothing is said to have
    // matched nothing, and there is nothing to find by typing
    expect(offered).toMatchObject({
      listed: [],
      common: [],
      nothingMatched: false,
      findable: false,
    });
  });
});

describe('catalogOffer', () => {
  it('leaves out a Common food made a Food', () => {
    // Given the user's Food made from the catalog's broccoli, renamed Broccoli (Coles)
    const made = { commonKey: BROCCOLI.key };

    // When Add food's catalog lists the Common foods with nothing typed
    const offered = catalogOffer([made], [BROCCOLI, CARROT], '');

    // Then only the carrot is offered
    expect(offered).toEqual([CARROT]);
  });

  it('narrows to the Common foods whose name holds the query', () => {
    // Given no Foods, and a catalog of broccoli and carrot
    const catalog = [BROCCOLI, CARROT];

    // When "carr" is typed in the catalog's filter
    const offered = catalogOffer([], catalog, 'carr');

    // Then only the carrot is offered
    expect(offered).toEqual([CARROT]);
  });

  it('offers them in name order, whatever order the catalog holds them in', () => {
    // Given no Foods, and a catalog holding carrot before broccoli
    const catalog = [CARROT, BROCCOLI];

    // When the catalog lists them with nothing typed
    const offered = catalogOffer([], catalog, '');

    // Then broccoli comes first
    expect(offered).toEqual([BROCCOLI, CARROT]);
  });

  it('offers nothing it can claim over Foods not read', () => {
    // Given the user's Foods unknown, being unread, and a catalog of broccoli and carrot
    const catalog = [BROCCOLI, CARROT];

    // When the catalog lists them with nothing typed
    const offered = catalogOffer(null, catalog, '');

    // Then what it offers is unknown, since any Common food may already be a Food
    expect(offered).toBeNull();
  });
});
