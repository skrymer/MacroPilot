import { goalForm } from './goalForm';

/** The space DESIGN.md joins a figure to its unit with. */
const NBSP = String.fromCharCode(0xa0);

/**
 * Today's figures the form judges against: a trend of 82.4 kg and a maintenance of 2700 kcal, which
 * the fastest rate (1650 kcal a day) leaves above the 1000 kcal floor.
 */
const NOW = { trendKg: 82.4, maintenanceKcal: 2700 };

/** What the form says of `form`, field by field. */
const faults = (form: { targetKg: string; rateKgPerWeek: string }) =>
  Object.fromEntries(
    (goalForm(NOW).safeParse(form).error?.issues ?? []).map(({ path, message }) => [
      path.join('.'),
      message,
    ]),
  );

describe('goalForm', () => {
  it('asks for a target and a rate left blank, never taking a blank as 0', () => {
    // Given both fields left blank
    const form = { targetKg: '', rateKgPerWeek: '' };

    // When it is translated
    const said = faults(form);

    // Then each field says what it needs
    expect(said).toEqual({
      targetKg: 'Enter a target weight',
      rateKgPerWeek: 'Enter a weekly rate',
    });
  });

  it.each(['82.4', '90', '0', '-1'])(
    'refuses a target of "%s", not above 0 and below the trend',
    (typed) => {
      // Given a target typed that is not below the trend or not above 0, and a rate that is fine
      const form = { targetKg: typed, rateKgPerWeek: '0.5' };

      // When it is translated
      const said = faults(form);

      // Then the target is told why, with the trend it must be below
      expect(said).toEqual({
        targetKg:
          'A weight-loss goal needs a target weight below your current trend weight (82.4 kg)',
      });
    },
  );

  it.each([
    ['0.04', 'Rate must be at least 0.05 kg a week'],
    ['1.51', 'Rate must be at most 1.5 kg a week'],
  ])('refuses a rate of "%s": %s', (typed, fault) => {
    // Given a rate typed just outside its limits, and a target that is fine
    const form = { targetKg: '75', rateKgPerWeek: typed };

    // When it is translated
    const said = faults(form);

    // Then the rate is told its limit
    expect(said).toEqual({ rateKgPerWeek: fault });
  });

  it.each(['0.05', '1.5'])('takes a rate of "%s", at its limit', (typed) => {
    // Given a rate typed at one of its limits, and a target that is fine
    const form = { targetKg: '75', rateKgPerWeek: typed };

    // When it is translated
    const translated = goalForm(NOW).safeParse(form);

    // Then it is taken as typed
    expect(translated.data).toEqual({ targetKg: 75, rateKgPerWeek: Number(typed) });
  });

  it('says the details give no budget where today’s maintenance is not above 0, stating no figure', () => {
    // Given a maintenance today of -40 kcal a day, from details changed since a goal was set
    const form = { targetKg: '75', rateKgPerWeek: '0,5' };

    // When it is translated
    const translated = goalForm({ trendKg: 82.4, maintenanceKcal: -40 }).safeParse(form);

    // Then the rate is told what Today and Profile say
    expect(translated.error?.issues.map(({ message }) => message)).toEqual([
      'Your details don’t give a calorie budget. Check your height and weight.',
    ]);
  });

  it('says there is no room when no rate keeps the floor, naming no fastest rate', () => {
    // Given a maintenance of 1050 kcal a day, which even 0.05 kg a week takes under the floor
    const form = { targetKg: '75', rateKgPerWeek: '0,05' };

    // When it is translated
    const translated = goalForm({ trendKg: 82.4, maintenanceKcal: 1050 }).safeParse(form);

    // Then the rate is told there is no room for a deficit, each figure joined to its unit
    expect(translated.error?.issues.map(({ message }) => message)).toEqual([
      `At your maintenance of 1050${NBSP}kcal a day there’s no room for a deficit above the 1000${NBSP}kcal floor.`,
    ]);
  });

  it('refuses a rate that would take the budget under the floor, naming the fastest that fits', () => {
    // Given a maintenance of 1980 kcal a day, and 1.5 kg a week typed (1650 kcal a day)
    const form = { targetKg: '75', rateKgPerWeek: '1,5' };

    // When it is translated
    const translated = goalForm({ trendKg: 82.4, maintenanceKcal: 1980 }).safeParse(form);

    // Then the rate is told it passes the floor, and the fastest rate that keeps it
    expect(translated.error?.issues.map(({ message }) => message)).toEqual([
      `At your maintenance of 1980${NBSP}kcal a day, 1.5 kg a week would take your budget under 1000${NBSP}kcal. The fastest is 0.89 kg a week.`,
    ]);
  });
});
