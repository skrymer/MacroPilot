import type { WeighIn } from '@/domain/weighIn';

import { withSchema } from './schema';
import type { SqlDatabase, SqlStatements } from './SqlDatabase';
import type { WeighInStore } from './WeighInStore';

/** Keeps `weighIn` in place of any on its day. */
export async function writeWeighIn(db: SqlStatements, { day, kg }: WeighIn): Promise<void> {
  await db.runAsync('INSERT OR REPLACE INTO weigh_ins (day, kg) VALUES (?, ?)', [day, kg]);
}

/** Removes the weigh-in of `day`, as `2026-11-24`, if there is one. */
export async function deleteWeighIn(db: SqlStatements, day: string): Promise<void> {
  await db.runAsync('DELETE FROM weigh_ins WHERE day = ?', [day]);
}

/** Every weigh-in kept, oldest first. */
export function listWeighIns(db: SqlStatements): Promise<WeighIn[]> {
  return db.getAllAsync<WeighIn>('SELECT day, kg FROM weigh_ins ORDER BY day', []);
}

export class SqliteWeighInStore implements WeighInStore {
  constructor(private readonly db: SqlDatabase) {}

  async list(): Promise<WeighIn[]> {
    return listWeighIns(await withSchema(this.db));
  }
}
