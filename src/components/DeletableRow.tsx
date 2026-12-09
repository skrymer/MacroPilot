import { useRef, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { View } from 'react-native';
import ReanimatedSwipeable, {
  type SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { Failure } from './Failure';
import { pressGuard } from './pressGuard';
import { Text } from './Text';

/**
 * What a swipe to the left shows, as iOS's own lists: drawn only, since the row swiped open asks. Hidden
 * from a screen reader, which has the row's own *Delete* action.
 */
function SwipedDelete({ progress }: { progress: SharedValue<number> }) {
  // Not drawn at rest: the card's rounded edge lets a red under the row show through its corners.
  // Its dependency named, since Stryker wraps the callback where the worklets plugin cannot see it.
  const drawn = useAnimatedStyle(() => ({ opacity: progress.value > 0 ? 1 : 0 }), [progress]);
  return (
    <Animated.View style={drawn}>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        className="min-w-target flex-1 items-center justify-center bg-fault px-5"
      >
        <Text className="font-language-bold text-body text-ground">Delete</Text>
      </View>
    </Animated.View>
  );
}

/**
 * A row deleted by a swipe to the left, and over it why it is still there: under the lowest row is
 * out of view. A screen reader, which cannot swipe, has the row's own *Delete* action.
 */
export function DeletableRow({
  ref,
  onDelete,
  fault,
  onPress,
  children,
}: {
  ref?: Ref<ComponentRef<typeof View>>;
  onDelete: () => void;
  fault?: string;
  /** The row's press, which a touch that swipes it never fires. */
  onPress: () => void;
  /**
   * Draws the row, given the press to put on it in place of `onPress`, and `onDelete` for the screen
   * reader's *Delete* among its actions, so the swipe and that action are one.
   */
  children: (press: () => void, remove: () => void) => ReactNode;
}) {
  const swipe = useRef<SwipeableMethods>(null);
  const [guard] = useState(pressGuard);
  const deleteSwiped = () => {
    swipe.current?.close();
    onDelete();
  };
  return (
    <View ref={ref}>
      {fault ? (
        <View className="px-grid-2 pt-grid-2">
          <Failure words={fault} />
        </View>
      ) : null}
      <ReanimatedSwipeable
        ref={swipe}
        friction={2}
        rightThreshold={40}
        // Swiped open, the row asks the system's question, as iOS's lists and Material's swipe to dismiss.
        onSwipeableOpen={deleteSwiped}
        onSwipeableOpenStartDrag={guard.swiped}
        renderRightActions={(progress) => <SwipedDelete progress={progress} />}
      >
        <View className="bg-surface" onTouchStart={guard.touched}>
          {children(guard.press(onPress), onDelete)}
        </View>
      </ReanimatedSwipeable>
    </View>
  );
}
