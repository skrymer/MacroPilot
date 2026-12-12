import { dayWords, monthWords, shortMonthWords } from './dayWords';

describe('dayWords', () => {
  it.each([
    ['2026-11-24', 'Tue 24 Nov'],
    ['2026-01-05', 'Mon 5 Jan'],
    ['2026-09-08', 'Tue 8 Sept'],
    ['2028-02-29', 'Tue 29 Feb'],
    ['2026-12-31', 'Thu 31 Dec'],
    ['2027-08-01', 'Sun 1 Aug'],
    ['2026-11-25', 'Wed 25 Nov'],
    ['2026-11-27', 'Fri 27 Nov'],
    ['2026-11-28', 'Sat 28 Nov'],
  ])('says %s as %s, whatever the phone’s language and zone', (day, words) => {
    // Given a day as it is kept
    const kept = day;

    // When it is put in words
    const said = dayWords(kept);

    // Then it has its weekday, and no year
    expect(said).toBe(words);
  });
});

describe('monthWords', () => {
  it('names each month in full, with its year', () => {
    // Given the twelve months of 2027
    const months = Array.from({ length: 12 }, (_, n) => `2027-${String(n + 1).padStart(2, '0')}`);

    // When each is put in words
    const said = months.map(monthWords);

    // Then each is named in full, as a calendar heads it
    expect(said).toEqual([
      'January 2027',
      'February 2027',
      'March 2027',
      'April 2027',
      'May 2027',
      'June 2027',
      'July 2027',
      'August 2027',
      'September 2027',
      'October 2027',
      'November 2027',
      'December 2027',
    ]);
  });
});

describe('shortMonthWords', () => {
  it('names each month short, as the days shorten it, with no year', () => {
    // Given the twelve months of 2027
    const months = Array.from({ length: 12 }, (_, n) => `2027-${String(n + 1).padStart(2, '0')}`);

    // When each is put in short words
    const said = months.map(shortMonthWords);

    // Then each is as a day's month reads, September as Sept
    expect(said).toEqual([
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sept',
      'Oct',
      'Nov',
      'Dec',
    ]);
  });
});
