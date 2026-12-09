import { zodResolver } from '@hookform/resolvers/zod';
import { type DefaultValues, type FieldValues, useForm } from 'react-hook-form';
import type { z } from 'zod';

/** A form as every form here is made: judged by its schema (ADR 0009). */
export function useTrimForm<Typed extends FieldValues, Said>(
  schema: z.ZodType<Said, Typed>,
  defaultValues: DefaultValues<Typed>,
) {
  return useForm<Typed, unknown, Said>({ resolver: zodResolver(schema), defaultValues });
}
