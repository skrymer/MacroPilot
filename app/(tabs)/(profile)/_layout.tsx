import { Stack } from 'expo-router';

import { PageStack } from '@/components/PageStack';

// The tab opens on Profile: a group's routes are taken in their names' order, and About's is first.
export const unstable_settings = { initialRouteName: 'profile' };

export default function ProfileStack() {
  return (
    <PageStack title="Profile">
      <Stack.Screen name="about" options={{ title: 'About' }} />
    </PageStack>
  );
}
