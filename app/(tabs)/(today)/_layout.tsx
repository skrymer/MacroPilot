import { router, Stack } from 'expo-router';

import { barButton, LOG_SIGN } from '@/components/BarButton';
import { PageStack } from '@/components/PageStack';

export default function TodayStack() {
  return (
    <PageStack title="Today">
      {/* DESIGN.md, Navigation: Log opens from the + at the top right of Today's bar. */}
      <Stack.Screen
        name="index"
        options={barButton('right', {
          label: 'Log',
          sign: LOG_SIGN,
          onPress: () => router.navigate('/log'),
        })}
      />
    </PageStack>
  );
}
