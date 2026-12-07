import { ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FormHeader } from './FormHeader';
import { Unreadable } from './Unreadable';

/**
 * A form's page when what it edits could not be read: its bar with the way out, and the words with
 * Retry, in the frame `FormPage` gives a form.
 */
export function UnreadablePage({
  title,
  words,
  onCancel,
  onRetry,
}: {
  title: string;
  words: string;
  onCancel: () => void;
  onRetry: () => void;
}) {
  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} className="flex-1 bg-ground">
      <FormHeader title={title} onCancel={onCancel} />
      {/* iOS's bar is glass over the sheet, and what stands under it is hidden unless inset for it. */}
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerClassName="p-page">
        <Unreadable words={words} onRetry={onRetry} />
      </ScrollView>
    </SafeAreaView>
  );
}
