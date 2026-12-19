import { ScrollView } from 'react-native';

import { Credit, SOURCES } from '@/components/Credit';

/** Where the food figures come from, credited as ADR 0019 asks. */
export default function About() {
  return (
    // The page's root, or iOS's large title does not follow its scroll.
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerClassName="gap-grid-2 px-page py-grid-2"
    >
      {SOURCES.map((source) => (
        <Credit key={source.heading} source={source} />
      ))}
    </ScrollView>
  );
}
