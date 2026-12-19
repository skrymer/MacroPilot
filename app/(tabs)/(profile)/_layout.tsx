import { Stack } from 'expo-router';

import { PageStack } from '@/components/PageStack';

export default function ProfileStack() {
  return (
    <PageStack title="Profile">
      <Stack.Screen name="about" options={{ title: 'About' }} />
    </PageStack>
  );
}
