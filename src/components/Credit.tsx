import { View } from 'react-native';

import { Link } from './Link';
import { Text } from './Text';

/** A source of the app's food figures, as the About page credits it (ADR 0019). */
type Source = {
  heading: string;
  credit: string;
  link: string;
  href: `https://${string}`;
};

/** The sources, in the order About lists them: the catalog's, then the barcode lookup's. */
const SOURCES: readonly Source[] = [
  {
    heading: 'Common foods',
    credit:
      'Australian Food Composition Database, Release 3. © Food Standards Australia New Zealand. Licensed under CC BY-SA 3.0 AU.',
    link: 'The licence',
    href: 'https://creativecommons.org/licenses/by-sa/3.0/au/',
  },
  {
    heading: 'Product lookups',
    credit: 'Open Food Facts, available under the Open Database License.',
    link: 'Open Food Facts',
    href: 'https://world.openfoodfacts.org',
  },
];

/** One source's card: what it supplies, its credit, and a link that opens the browser. */
function Credit({ source }: { source: Source }) {
  return (
    <View className="gap-grid-1 rounded-card bg-surface p-grid-2">
      <Text accessibilityRole="header" className="font-language-bold text-body text-ink">
        {source.heading}
      </Text>
      <Text className="font-language text-label text-ink-mid">{source.credit}</Text>
      <Link href={source.href} className="font-language-bold text-body text-ink underline">
        {source.link}
      </Link>
    </View>
  );
}

/** Every source's card, `grid-2` apart, as About and the design page both show them. */
export function Credits() {
  return (
    <View className="gap-grid-2">
      {SOURCES.map((source) => (
        <Credit key={source.heading} source={source} />
      ))}
    </View>
  );
}
