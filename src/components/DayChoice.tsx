import { daysAfter } from '@/domain/day';
import { useToday } from '@/lifecycle/useToday';

import { dayWords } from './dayWords';
import { Segments } from './Segments';

/** Which of the two days an entry can be logged on it is for. */
export type LogDay = 'today' | 'tomorrow';

/** The date a `LogDay` is, from `today`. */
export const dateOf = (day: LogDay, today: string) =>
  day === 'tomorrow' ? daysAfter(today, 1) : today;

/**
 * Today or tomorrow, each with its date, named from the phone's day as it stands: a form left open
 * over midnight names the days it will now log on.
 */
export function DayChoice({ value, onChange }: { value: LogDay; onChange: (day: LogDay) => void }) {
  const today = useToday();
  return (
    <Segments
      label="Day to log for"
      options={[
        { label: `Today · ${dayWords(today)}`, value: 'today' },
        { label: `Tomorrow · ${dayWords(dateOf('tomorrow', today))}`, value: 'tomorrow' },
      ]}
      value={value}
      onChange={onChange}
    />
  );
}
