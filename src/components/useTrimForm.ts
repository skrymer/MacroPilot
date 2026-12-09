import { zodResolver } from '@hookform/resolvers/zod';
import { type DefaultValues, type FieldValues, useForm } from 'react-hook-form';
import type { z } from 'zod';

/**
 * A form as every form here is made: judged by its schema (ADR 0009), each field once it is left and
 * then as it is typed (DESIGN.md, *Forms*).
 */
export function useTrimForm<Typed extends FieldValues, Said>(
  schema: z.ZodType<Said, Typed>,
  defaultValues: DefaultValues<Typed>,
) {
  return useForm<Typed, unknown, Said>({
    mode: 'onTouched',
    resolver: zodResolver(schema),
    defaultValues,
  });
}
