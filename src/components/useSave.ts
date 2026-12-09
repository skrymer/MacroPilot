import { useNavigation } from 'expo-router';
import { useRef } from 'react';
import type { FieldErrors, FieldValues, UseFormReturn, UseFormSetError } from 'react-hook-form';

/**
 * A write made one at a time. One that fails says `failed` on the form and lets the next be made; one
 * that works is the last, and leaves, unless the page was left while it went.
 */
export function useWrite<Typed extends FieldValues, Input>({
  setError,
  write,
  failed,
  leave,
}: {
  setError: UseFormSetError<Typed>;
  write: (input: Input) => Promise<unknown>;
  failed: string;
  leave: () => void;
}) {
  const navigation = useNavigation();
  const writing = useRef(false);
  /** Whether this press may write: not while one is going, nor after one worked. */
  const begin = () => {
    if (writing.current) return false;
    writing.current = true;
    return true;
  };
  const end = () => {
    writing.current = false;
  };
  const run = async (input: Input) => {
    try {
      await write(input);
    } catch {
      setError('root', { message: failed });
      end();
      return;
    }
    // The user may have left while it was written, and is not taken from where they went.
    if (navigation.isFocused()) leave();
  };
  return { begin, end, run };
}

/**
 * Saves a form, one save at a time. A write that fails says `failed` and leaves the form as it was. One
 * that works is the last, since the page can still be pressed while it goes.
 */
export function useSave<Typed extends FieldValues, Said>({
  form: { handleSubmit, setError, onRefused },
  write,
  failed,
  leave,
}: {
  /** The form, with what `useTrimForm` does when a save is refused: brings its first fault into view. */
  form: Pick<UseFormReturn<Typed, unknown, Said>, 'handleSubmit' | 'setError'> & {
    onRefused?: (faults: FieldErrors<Typed>) => void;
  };
  write: (said: Said) => Promise<unknown>;
  failed: string;
  leave: () => void;
}): () => void {
  const saving = useWrite({ setError, write, failed, leave });
  const refuse = (faults: FieldErrors<Typed>) => {
    saving.end();
    onRefused?.(faults);
  };
  return () => {
    if (saving.begin()) void handleSubmit(saving.run, refuse)();
  };
}
