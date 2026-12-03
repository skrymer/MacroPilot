import { inTagOrder } from '@/domain/tag';

import { withSchema } from './schema';
import type { SqlDatabase } from './SqlDatabase';
import type { CountedTag, TagStore } from './TagStore';

export class SqliteTagStore implements TagStore {
  constructor(private readonly db: SqlDatabase) {}

  async list(): Promise<CountedTag[]> {
    const db = await withSchema(this.db);
    const rows = await db.getAllAsync<CountedTag>(
      'SELECT tags.id, tags.name, COUNT(food_tags.food_id) AS foods FROM tags LEFT JOIN food_tags ON food_tags.tag_id = tags.id GROUP BY tags.id',
      [],
    );
    return inTagOrder(rows);
  }
}
