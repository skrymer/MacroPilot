import { ScrollView, View } from 'react-native';

import { Link } from '@/components/Link';
import { Text } from '@/components/Text';

export default function About() {
  return (
    // The page's root, or iOS's large title does not follow its scroll.
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerClassName="gap-grid-2 px-page py-grid-2"
    >
      <View className="gap-grid-1 rounded-card bg-surface p-grid-2">
        <Text accessibilityRole="header" className="font-language-bold text-body text-ink">
          Common foods
        </Text>
        <Text className="font-language text-label text-ink-mid">
          Australian Food Composition Database, Release 3. © Food Standards Australia New Zealand.
          Licensed under CC BY-SA 3.0 AU.
        </Text>
        <Link
          href="https://creativecommons.org/licenses/by-sa/3.0/au/"
          className="font-language-bold text-body text-ink underline"
        >
          The licence
        </Link>
      </View>
      <View className="gap-grid-1 rounded-card bg-surface p-grid-2">
        <Text accessibilityRole="header" className="font-language-bold text-body text-ink">
          Product lookups
        </Text>
        <Text className="font-language text-label text-ink-mid">
          Open Food Facts, available under the Open Database License.
        </Text>
        <Link
          href="https://world.openfoodfacts.org"
          className="font-language-bold text-body text-ink underline"
        >
          Open Food Facts
        </Link>
      </View>
    </ScrollView>
  );
}
