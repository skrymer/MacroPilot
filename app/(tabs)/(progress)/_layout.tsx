import { Stack } from 'expo-router';

import { PageStack } from '@/components/PageStack';

// The tab opens on Progress: a group's routes are taken in their names' order, and History's is first.
export const unstable_settings = { initialRouteName: 'progress' };

export default function ProgressStack() {
  return (
    <PageStack title="Progress">
      <Stack.Screen name="history" options={{ title: 'History' }} />
    </PageStack>
  );
}
