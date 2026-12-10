import { zodResolver } from '@hookform/resolvers/zod';
import { type DefaultValues, type FieldValues, useForm } from 'react-hook-form';
import type { z } from 'zod';

import { formFault } from './formFault';
import { useFirstFault } from './useFirstFault';

/**
 * A form as every form here is made: judged by its schema (ADR 0009), each field once it is left and
 * then as it is typed, and refused with its first fault brought into view (DESIGN.md, *Forms*).
 * `fields` are the fields it draws, from the top, the order a fault among them is shown in; by default
 * the keys of `defaultValues`, and a page that draws its fields from a list hands that list in. What it
 * gives back beside the form is for `FormPage` (`scroll`, `fault`), for `useSave` (`onRefused`), and for
 * the view each field stands in (`onLayoutOf`). It is a new object each render, so an effect takes the
 * form's functions by name (`reset`), which last, and never the whole.
 */
export function useTrimForm<Typed extends FieldValues, Said>(
  schema: z.ZodType<Said, Typed>,
  defaultValues: DefaultValues<Typed>,
  fields: readonly string[] = Object.keys(defaultValues),
) {
  const form = useForm<Typed, unknown, Said>({
    mode: 'onTouched',
    resolver: zodResolver(schema),
    defaultValues,
  });
  const { scroll, onLayoutOf, show } = useFirstFault(fields);
  // Read here, in the render, and handed on by name: without it, a page asking whether its form is
  // changed (useFormDiscard) read the state of a render before, and Add food left without asking.
  const { formState } = form;
  const { errors, isSubmitted } = formState;
  // A form of one field has its fault beside the field, which the keyboard keeps in view.
  const several = fields.length > 1;
  return {
    ...form,
    formState,
    fault: several ? formFault({ errors, isSubmitted }) : errors.root?.message,
    scroll,
    onLayoutOf,
    onRefused: show,
  };
}
