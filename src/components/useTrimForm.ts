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
  return { ...form, fault: formFault(form.formState) };
}
