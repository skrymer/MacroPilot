import { zodResolver } from '@hookform/resolvers/zod';
import { type DefaultValues, type FieldValues, useForm } from 'react-hook-form';
import type { z } from 'zod';

import { formFault } from './formFault';

/**
 * A form as every form here is made: judged by its schema (ADR 0009), each field once it is left and
 * then as it is typed (DESIGN.md, *Forms*).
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
  // Read here, so that the form answers to them: the form state is a proxy that never changes.
  const { errors, isSubmitted } = form.formState;
  // A form of one field has its fault beside the field, which the keyboard keeps in view.
  const several = Object.keys(defaultValues).length > 1;
  return { ...form, fault: several ? formFault({ errors, isSubmitted }) : errors.root?.message };
}
