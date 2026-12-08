import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { isPortion } from '@/domain/entry';

import { optionalFigure } from './figureText';

/** The grams eaten of a food, as they are typed. */
export const gramsForm = z.object({
  grams: optionalFigure
    .pipe(z.number('Enter the weight in grams'))
    .refine(isPortion, 'Grams must be greater than 0'),
});

/** A form of one weight in grams, judged once left and then as typed (DESIGN.md, *Forms*). */
export const useGramsForm = () =>
  useForm({ mode: 'onTouched', resolver: zodResolver(gramsForm), defaultValues: { grams: '' } });
