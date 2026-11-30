import { observedRate, trendChangeSince, trendWeight } from './trend';

describe('trendWeight', () => {
  it('has none before the first weigh-in, never 0 kg', () => {
    // Given no weigh-ins

    // When the trend is taken
    const trend = trendWeight([]);

    // Then there is none
    expect(trend).toBeUndefined();
  });

  it('is the first weigh-in when there is only one', () => {
    // Given one weigh-in of 82.4 kg

    // When the trend is taken
    const trend = trendWeight([{ day: '2026-11-27', kg: 82.4 }]);

    // Then it is that weight
    expect(trend).toBe(82.4);
  });

  it('moves a tenth of the way to a weigh-in a day later', () => {
    // Given 82 kg, and 80 kg the next day

    // When the trend is taken
    const trend = trendWeight([
      { day: '2026-11-27', kg: 82 },
      { day: '2026-11-28', kg: 80 },
    ]);

    // Then it is 81.8 kg
    expect(trend).toBeCloseTo(81.8, 10);
  });

  it('moves further for a weigh-in after days without one, compounding, filling nothing in', () => {
    // Given 82 kg, and 80 kg three days later

    // When the trend is taken
    const trend = trendWeight([
      { day: '2026-11-25', kg: 82 },
      { day: '2026-11-28', kg: 80 },
    ]);

    // Then it keeps 0.9³ of 82 and takes the rest from 80: 81.458 kg
    expect(trend).toBeCloseTo(0.729 * 82 + 0.271 * 80, 10);
  });
});

describe('trendChangeSince', () => {
  it('is the trend’s move from the latest weigh-in on or before a day to the newest, its lag undone', () => {
    // Given weigh-ins of 100 kg on 1 November and 90 kg a fortnight on
    const weighIns = [
      { day: '2026-11-01', kg: 100 },
      { day: '2026-11-15', kg: 90 },
    ];

    // When the change since 1 November is asked for
    const change = trendChangeSince(weighIns, '2026-11-01');

    // Then the smoothing's lag is undone: the whole 10 kg, over 14 days
    expect(change?.kg).toBeCloseTo(-10, 10);
    expect(change?.overDays).toBe(14);
  });

  it('at most doubles the change the trend shows', () => {
    // Given weigh-ins of 100 kg and then 90 kg a day later: the trend shows a tenth, 1 kg
    const weighIns = [
      { day: '2026-11-14', kg: 100 },
      { day: '2026-11-15', kg: 90 },
    ];

    // When the change since the 14th is asked for
    const change = trendChangeSince(weighIns, '2026-11-14');

    // Then the share shown is taken as half, not a tenth: 2 kg
    expect(change?.kg).toBeCloseTo(-2, 10);
  });

  it('is no change across no days when the newest weigh-in is the one on or before the day', () => {
    // Given weigh-ins on the 1st and the 10th
    const weighIns = [
      { day: '2026-11-01', kg: 100 },
      { day: '2026-11-10', kg: 95 },
    ];

    // When the change since the 12th is asked for
    const change = trendChangeSince(weighIns, '2026-11-12');

    // Then it is 0 kg over 0 days, not a division by none
    expect(change).toEqual({ kg: 0, overDays: 0 });
  });

  it('is none with no weigh-in on or before the day', () => {
    // Given a weigh-in on the 10th alone
    const weighIns = [{ day: '2026-11-10', kg: 95 }];

    // When the change since the 1st is asked for
    const change = trendChangeSince(weighIns, '2026-11-01');

    // Then there is none to measure from
    expect(change).toBeUndefined();
  });
});

describe('observedRate', () => {
  it('is the lag-undone loss from 28 days back to the newest, over the days to today, a week', () => {
    // Given a weigh-in every day from 1 to 29 November, 0.1 kg lighter each day
    const weighIns = Array.from({ length: 29 }, (_, i) => ({
      day: `2026-11-${String(i + 1).padStart(2, '0')}`,
      kg: 90 - 0.1 * i,
    }));

    // When the rate is read on 1 December, two days after the newest
    const rate = observedRate(weighIns, '2026-12-01');

    // Then 0.1 kg a day across the 26 days from the 3rd, spread over the 28 to today: 0.65 kg a week
    expect(rate).toBeCloseTo(0.65, 10);
  });

  it('has none until the first weigh-in is 14 days old, never 0', () => {
    // Given weigh-ins of 90 kg on 18 November and 89 kg on 30 November
    const weighIns = [
      { day: '2026-11-18', kg: 90 },
      { day: '2026-11-30', kg: 89 },
    ];

    // When the rate is read on 1 December, 13 days after the first, and on the 2nd, 14 days after
    const [early, due] = ['2026-12-01', '2026-12-02'].map((day) => observedRate(weighIns, day));

    // Then there is none on the 1st, and one on the 2nd
    expect(early).toBeUndefined();
    expect(due).toBeGreaterThan(0);
  });
});
