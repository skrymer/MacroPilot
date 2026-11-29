import type { ComponentRef, ReactNode, Ref } from 'react';
import { ScrollView, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from './Button';
import { Failure } from './Failure';
import { FormHeader } from './FormHeader';

/**
 * A form, presented the platform's way under the system's header with its X (DESIGN.md, *Forms*). Its
 * fields are the scroll view's own children, so a field's `onLayout` is measured from the top of what
 * scrolls.
 */
export function FormPage({
  title,
  onCancel,
  fault,
  line,
  action,
  onAction,
  scroll,
  children,
}: {
  title: string;
  onCancel: () => void;
  /** Why the form was not kept, said above the button. */
  fault?: string;
  /** What the entry would do to the day, said above the button and never stopping it. */
  line?: ReactNode;
  action: string;
  onAction: () => void;
  scroll?: Ref<ComponentRef<typeof ScrollView>>;
  children: ReactNode;
}) {
  return (
    // The header keeps the top inset.
    <SafeAreaView edges={['bottom', 'left', 'right']} className="flex-1 bg-ground">
      <FormHeader title={title} onCancel={onCancel} />
      {/* The platform measures where the page stands on the screen, below Android's bar or in iOS's
      sheet, against the keyboard: our own sum of it left the button under the keyboard in iOS's
      sheet, about 80 pt short on Log entry (the user, on the iPhone, 29 November 2026, on #6). */}
      <KeyboardAvoidingView behavior="padding" automaticOffset className="flex-1">
        <ScrollView
          ref={scroll}
          // iOS's bar is glass over the sheet: what scrolls starts under it unless inset for it, which
          // hid the first field (the user's word, 27 November 2026, recorded on #87).
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          // What scrolls is the one card the fields stand in, so a field's `onLayout` is still measured
          // from the top of what scrolls.
          contentContainerClassName="m-page gap-grid-2 rounded-card bg-surface p-grid-2"
        >
          {children}
        </ScrollView>
        {/* Out of the scroll view, so that the keyboard never hides them. */}
        <View className="gap-grid-1 px-page py-grid-1">
          {fault ? <Failure words={fault} /> : null}
          {line}
          <Button label={action} onPress={onAction} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
