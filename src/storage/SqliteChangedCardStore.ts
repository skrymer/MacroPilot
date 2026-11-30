import type { ChangedCardStore } from './ChangedCardStore';
import { withSchema } from './schema';
import type { SqlDatabase } from './SqlDatabase';

export class SqliteChangedCardStore implements ChangedCardStore {
  constructor(private readonly db: SqlDatabase) {}

  async closed(): Promise<string[]> {
    const db = await withSchema(this.db);
    const rows = await db.getAllAsync<{ day: string }>(
      'SELECT day FROM changed_card_closed ORDER BY day',
      [],
    );
    return rows.map(({ day }) => day);
  }

  async close(day: string): Promise<void> {
    const db = await withSchema(this.db);
    await db.runAsync('INSERT OR IGNORE INTO changed_card_closed (day) VALUES (?)', [day]);
  }
}
