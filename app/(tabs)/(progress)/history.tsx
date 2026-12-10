import { ScrollView } from 'react-native';

import { monthWords } from '@/components/dayWords';
import { MonthCalendar } from '@/components/MonthCalendar';
import { Text } from '@/components/Text';
import { useToday } from '@/lifecycle/useToday';
import { useWeighIns } from '@/storage/useWeighIns';

/** History: a calendar of the user's days, and the picked day's weight. */
export default function History() {
  const today = useToday();
  const { weighIns } = useWeighIns();
  const weighed = Array.isArray(weighIns) ? weighIns.map(({ day }) => day) : [];
  return (
    // The page's root, or iOS's large title does not follow its scroll.
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerClassName="gap-grid-2 px-page py-grid-2"
    >
      <Text className="font-language-bold text-body text-ink">{monthWords(today)}</Text>
      <MonthCalendar picked={today} weighed={weighed} />
    </ScrollView>
  );
}
