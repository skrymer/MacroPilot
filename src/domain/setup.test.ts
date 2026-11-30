import { givesNoBudget, missingForSetup } from './setup';

const PROFILE = { sex: 'male', born: '1984-03-14', heightCm: 181, countsCalories: true } as const;
const WEIGH_IN = { day: '2026-11-27', kg: 82 };

describe('missingForSetup', () => {
  it.each([
    ['nothing', undefined, [], ['details', 'weigh-in']],
    ['a weigh-in alone', undefined, [WEIGH_IN], ['details']],
    ['a profile alone', PROFILE, [], ['weigh-in']],
    ['both', PROFILE, [WEIGH_IN], []],
  ] as const)('names what is still missing with %s', (_, profile, weighIns, missing) => {
    // Given a profile or none, and weigh-ins or none

    // When Setup is judged
    const judged = missingForSetup(profile, weighIns);

    // Then what is missing is named, and nothing once it is complete
    expect(judged).toEqual(missing);
  });
});

describe('givesNoBudget', () => {
  it('is so when Setup is complete and its maintenance is 0 or less, and not otherwise', () => {
    // Given a woman of 30 at 1 cm and 20 kg (a maintenance of -146.65 kcal), a man of 181 cm at
    // 82 kg, and the woman with no weigh-in yet
    const tiny = { sex: 'female', born: '1996-11-28', heightCm: 1, countsCalories: true } as const;
    const light = [{ day: '2026-11-28', kg: 20 }];

    // When each is judged on 28 November 2026
    const judged = [
      givesNoBudget(tiny, light, '2026-11-28', []),
      givesNoBudget(PROFILE, [WEIGH_IN], '2026-11-28', []),
      givesNoBudget(tiny, [], '2026-11-28', []),
    ];

    // Then only the complete Setup whose maintenance is not above 0 gives no budget
    expect(judged).toEqual([true, false, false]);
  });

  it('is not so while a review is held, which details changed since cannot undo (ADR 0012)', () => {
    // Given details whose maintenance is not above 0, changed after a review was run
    const tiny = { sex: 'female', born: '1996-11-28', heightCm: 1, countsCalories: true } as const;
    const held = [
      {
        day: '2026-11-27',
        trendKg: 20,
        maintenanceKcal: 1800,
        budgetKcal: 1800,
        proteinFloorG: 40,
        basis: 'seed' as const,
      },
    ];

    // When it is judged on 28 November 2026
    const judged = givesNoBudget(tiny, [{ day: '2026-11-27', kg: 20 }], '2026-11-28', held);

    // Then the held review's budget stands, so it is not so
    expect(judged).toBe(false);
  });

  it('is not so before there are details', () => {
    // Given a weigh-in of 20 kg, and no details

    // When it is judged on 28 November 2026
    const judged = givesNoBudget(undefined, [{ day: '2026-11-28', kg: 20 }], '2026-11-28', []);

    // Then Setup is not complete, so it is not so
    expect(judged).toBe(false);
  });
});
