import type { ReactNode } from 'react';

type NativeBarItem = { type: string; title?: string; buttonId?: string };
type Press = (event: { nativeEvent: { buttonId?: string } }) => void;

// The system's header, as a screen reader hears it (ADR 0001's boundary list): iOS's bar buttons at
// its left, each a button named by its label, such as a form's X heard as Cancel; what React draws
// in it, such as that X on Android; then a heading named the page's title; then iOS's bar buttons at
// its right, such as Today's + heard as Log. The platform draws the bar's buttons and title outside
// React, from props, so without this no screen test could find them.
jest.mock('react-native-screens/lib/commonjs/fabric/ScreenStackHeaderConfigNativeComponent', () => {
  const { createElement, Fragment } = jest.requireActual('react');
  const { Pressable, Text } = jest.requireActual('react-native');
  const buttons = (items: NativeBarItem[], onPress?: Press) =>
    items
      .filter((item) => item.type === 'button')
      .map((item) =>
        createElement(Pressable, {
          key: item.buttonId,
          accessibilityRole: 'button',
          accessibilityLabel: item.title,
          onPress: () => onPress?.({ nativeEvent: item }),
        }),
      );
  return {
    __esModule: true,
    default: ({
      title,
      hidden,
      children,
      headerLeftBarButtonItems = [],
      headerRightBarButtonItems = [],
      onPressHeaderBarButtonItem,
    }: {
      title?: string;
      hidden?: boolean;
      children?: ReactNode;
      headerLeftBarButtonItems?: NativeBarItem[];
      headerRightBarButtonItems?: NativeBarItem[];
      onPressHeaderBarButtonItem?: Press;
    }) =>
      hidden
        ? null
        : createElement(
            Fragment,
            null,
            ...buttons(headerLeftBarButtonItems, onPressHeaderBarButtonItem),
            children,
            title ? createElement(Text, { accessibilityRole: 'header' }, title) : null,
            ...buttons(headerRightBarButtonItems, onPressHeaderBarButtonItem),
          ),
  };
});
