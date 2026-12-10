import { Stack } from 'expo-router';

import { PageStack } from '@/components/PageStack';

export default function ProgressStack() {
  return (
    <PageStack title="Progress">
      <Stack.Screen name="history" options={{ title: 'History' }} />
    </PageStack>
  );
}
