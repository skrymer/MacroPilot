import { ScrollView, View } from 'react-native';

import { Link } from '@/components/Link';
import { Text } from '@/components/Text';

/** One source's card: what it supplies, its credit, and a link that opens the browser. */
function Credit({
  heading,
  credit,
  link,
  href,
}: {
  heading: string;
  credit: string;
  link: string;
  href: `https://${string}`;
}) {
  return (
    <View className="gap-grid-1 rounded-card bg-surface p-grid-2">
      <Text accessibilityRole="header" className="font-language-bold text-body text-ink">
        {heading}
      </Text>
      <Text className="font-language text-label text-ink-mid">{credit}</Text>
      <Link href={href} className="font-language-bold text-body text-ink underline">
        {link}
      </Link>
    </View>
  );
}

/** Where the food figures come from, credited as ADR 0019 asks. */
export default function About() {
  return (
    // The page's root, or iOS's large title does not follow its scroll.
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerClassName="gap-grid-2 px-page py-grid-2"
    >
      <Credit
        heading="Common foods"
        credit="Australian Food Composition Database, Release 3. © Food Standards Australia New Zealand. Licensed under CC BY-SA 3.0 AU."
        link="The licence"
        href="https://creativecommons.org/licenses/by-sa/3.0/au/"
      />
      <Credit
        heading="Product lookups"
        credit="Open Food Facts, available under the Open Database License."
        link="Open Food Facts"
        href="https://world.openfoodfacts.org"
      />
    </ScrollView>
  );
}
