import { isRemovable, isWeight, newWeighIn, weighingIn, weighInOn } from './weighIn';

describe('isRemovable', () => {
  it('removes a weigh-in while another remains, and never the last', () => {
    // Given two weigh-ins, and one alone
    const two = [
      { day: '2026-11-27', kg: 83 },
      { day: '2026-11-28', kg: 82.4 },
    ];
    const one = [{ day: '2026-11-28', kg: 82.4 }];

    // When each is asked whether its weigh-in can go
    const removable = [isRemovable(two), isRemovable(one)];

    // Then two leave one behind, and the last is only corrected (CONTEXT.md, *Weigh-in*)
    expect(removable).toEqual([true, false]);
  });
});

describe('weighInOn', () => {
  it('finds the weigh-in of a day, and none for a day without one', () => {
    // Given weigh-ins on two days
    const weighIns = [
      { day: '2026-11-27', kg: 83 },
      { day: '2026-11-28', kg: 82.4 },
    ];

    // When the 28th and the 29th are asked for
    const found = [weighInOn(weighIns, '2026-11-28'), weighInOn(weighIns, '2026-11-29')];

    // Then the 28th's is found, and the 29th has none
    expect(found).toEqual([{ day: '2026-11-28', kg: 82.4 }, undefined]);
  });
});

describe('weighingIn', () => {
  it('is today’s first on a today without one, and a replacement on a day that has one', () => {
    // Given weigh-ins kept on the 27th and the 28th
    const before = [
      { day: '2026-11-27', kg: 83 },
      { day: '2026-11-28', kg: 82.4 },
    ];

    // When a weigh-in is saved for the 28th on the 28th, and for the 29th on the 29th
    const saved = [
      weighingIn(before, '2026-11-28', '2026-11-28'),
      weighingIn(before, '2026-11-29', '2026-11-29'),
    ];

    // Then the 28th's replaces the one there, and the 29th's is today's first
    expect(saved).toEqual(['replaced', 'today']);
  });

  it('is new to today’s review when it replaces a past day’s', () => {
    // Given weigh-ins kept on the 27th and the 28th, today
    const before = [
      { day: '2026-11-27', kg: 83 },
      { day: '2026-11-28', kg: 82.4 },
    ];

    // When a weigh-in is saved for the 27th, on the 28th
    const saved = weighingIn(before, '2026-11-27', '2026-11-28');

    // Then it is the first for today's review, which only today's own weigh-in runs again
    expect(saved).toBe('first');
  });
});

describe('newWeighIn', () => {
  it('refuses a weigh-in for a day after today', () => {
    // Given today, 28 November 2026

    // When a weigh-in for tomorrow is made
    const making = () => newWeighIn({ day: '2026-11-29', kg: 82 }, '2026-11-28');

    // Then it is refused
    expect(making).toThrow('A weigh-in is for today or a day before it');
  });

  it('refuses a weight that is not one', () => {
    // Given today, 28 November 2026

    // When a weigh-in of 820 kg is made for today
    const making = () => newWeighIn({ day: '2026-11-28', kg: 820 }, '2026-11-28');

    // Then it is refused
    expect(making).toThrow('A weight is from 20 to 400 kg');
  });
});

describe('isWeight', () => {
  it('refuses a weight under 20 kg', () => {
    // Given nothing

    // When 19.9 kg is given
    const refused = isWeight(19.9);

    // Then it is not a weight
    expect(refused).toBe(false);
  });

  it('takes 20 kg and 400 kg, the ends (Stryker: `>=` and `<=` taken for `>` and `<`)', () => {
    // Given nothing

    // When each end is given
    const ends = [isWeight(20), isWeight(400)];

    // Then both are weights
    expect(ends).toEqual([true, true]);
  });

  it('refuses a weight over 400 kg', () => {
    // Given nothing

    // When 400.1 kg is given
    const refused = isWeight(400.1);

    // Then it is not a weight
    expect(refused).toBe(false);
  });
});
