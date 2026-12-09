import { zodResolver } from '@hookform/resolvers/zod';
import { type DefaultValues, type FieldValues, useForm } from 'react-hook-form';
import type { z } from 'zod';

import { formFault } from './formFault';
import { useFirstFault } from './useFirstFault';

/**
 * A form as every form here is made: judged by its schema (ADR 0009), each field once it is left and
 * then as it is typed, and refused with its first fault brought into view (DESIGN.md, *Forms*).
 * `defaultValues` lists the fields from the top, the order a fault among them is shown in. What it
 * gives back beside the form is for `FormPage` (`scroll`, `fault`), for `useSave` (`onRefused`), and for
 * the view each field stands in (`onLayoutOf`).
 */
export function useTrimForm<Typed extends FieldValues, Said>(
  schema: z.ZodType<Said, Typed>,
  defaultValues: DefaultValues<Typed>,
) {
  const form = useForm<Typed, unknown, Said>({
    mode: 'onTouched',
    resolver: zodResolver(schema),
    defaultValues,
  });
  const names = Object.keys(defaultValues);
  const { scroll, onLayoutOf, show } = useFirstFault(names);
  // The form is one object that react-hook-form changes in place; its state is a new one each render,
  // and is handed on by name so that what reads it from here reads the latest.
  const { formState } = form;
  const { errors, isSubmitted } = formState;
  // A form of one field has its fault beside the field, which the keyboard keeps in view.
  const several = names.length > 1;
  return {
    ...form,
    formState,
    fault: several ? formFault({ errors, isSubmitted }) : errors.root?.message,
    scroll,
    onLayoutOf,
    onRefused: show,
  };
}
