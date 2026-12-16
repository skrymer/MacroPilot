import type { Food } from '@/domain/food';

/** A row of `foods`, as it is read. */
export type Row = {
  id: number;
  name: string;
  protein: number;
  carbohydrate: number;
  fat: number;
  fibre: number | null;
  alcohol: number | null;
  barcode: string | null;
  common_key: string | null;
};

/** The Food a row is, a figure not stated left undefined; its Tags are the caller's to give. */
export function foodOfRow({
  id,
  name,
  protein,
  carbohydrate,
  fat,
  fibre,
  alcohol,
  barcode,
  common_key,
}: Row): Food {
  return {
    id,
    name,
    macros: {
      protein,
      carbohydrate,
      fat,
      fibre: fibre ?? undefined,
      alcohol: alcohol ?? undefined,
    },
    barcode: barcode ?? undefined,
    commonKey: common_key ?? undefined,
  };
}
