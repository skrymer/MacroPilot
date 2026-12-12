const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sept Oct Nov Dec'.split(' ');

/** A day as it is kept, `2026-11-24`, in words: its own date, whatever zone the phone is in. */
export function dayWords(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  return `${WEEKDAYS[date.getUTCDay()]} ${monthDayWords(day)}`;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** A month, `2026-11`, as a calendar heads it: `November 2026`. */
export function monthWords(month: string): string {
  return `${MONTH_NAMES[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;
}

/** A month, `2026-11`, short as a day's month reads: `Nov`, and September `Sept`. */
export function shortMonthWords(month: string): string {
  return `${MONTHS[Number(month.slice(5, 7)) - 1]}`;
}

/** A day as it is kept, `2026-11-21`, as `21 Nov`, where the weekday and year go without saying. */
export function monthDayWords(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`;
}
