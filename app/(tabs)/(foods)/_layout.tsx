import { router, Stack } from 'expo-router';

import { barButton, TAG_SIGN } from '@/components/BarButton';
import { PageStack } from '@/components/PageStack';

export default function FoodsStack() {
  return (
    <PageStack title="Foods">
      {/* DESIGN.md, Lists and rows: Manage tags in Foods' bar pushes its page. */}
      <Stack.Screen
        name="foods"
        options={barButton('right', {
          label: 'Manage tags',
          sign: TAG_SIGN,
          onPress: () => router.navigate('/manage-tags'),
        })}
      />
      <Stack.Screen name="manage-tags" options={{ title: 'Manage tags' }} />
    </PageStack>
  );
}
