import { foldedTagName, inTagOrder, tagName, type Tag } from '@/domain/tag';

import { withSchema } from './schema';
import type { SqlDatabase } from './SqlDatabase';
import type { CountedTag, TagStore } from './TagStore';

export class SqliteTagStore implements TagStore {
  constructor(private readonly db: SqlDatabase) {}

  async list(): Promise<CountedTag[]> {
    const db = await withSchema(this.db);
    const rows = await db.getAllAsync<CountedTag>(
      // A Retired Food carries its Tags still, and is counted on none.
      `SELECT tags.id, tags.name, COUNT(foods.id) AS foods FROM tags
       LEFT JOIN food_tags ON food_tags.tag_id = tags.id
       LEFT JOIN foods ON foods.id = food_tags.food_id AND foods.retired = 0
       GROUP BY tags.id`,
      [],
    );
    return inTagOrder(rows);
  }

  async add(given: string): Promise<Tag> {
    const name = tagName(given);
    const folded = foldedTagName(name);
    const db = await withSchema(this.db);
    // A name another Tag holds in any case is that Tag: its first spelling is kept (CONTEXT.md, Tag).
    await db.runAsync('INSERT OR IGNORE INTO tags (name, folded) VALUES (?, ?)', [name, folded]);
    const [tag] = await db.getAllAsync<Tag>('SELECT id, name FROM tags WHERE folded = ?', [folded]);
    return tag!;
  }

  async rename(id: number, given: string): Promise<void> {
    const name = tagName(given);
    const folded = foldedTagName(name);
    const db = await withSchema(this.db);
    // Another Tag holding the name in any case is a merge (`mergeTarget`), found by its folded name.
    const [into] = await db.getAllAsync<Tag>(
      'SELECT id, name FROM tags WHERE folded = ? AND id != ?',
      [folded, id],
    );
    if (!into) {
      await db.runAsync('UPDATE tags SET name = ?, folded = ? WHERE id = ?', [name, folded, id]);
      return;
    }
    // A merge: the other Tag keeps its spelling and takes this one's foods, once each; this one goes.
    await db.withTransactionAsync(async (tx) => {
      await tx.runAsync(
        'INSERT OR IGNORE INTO food_tags (food_id, tag_id) SELECT food_id, ? FROM food_tags WHERE tag_id = ?',
        [into.id, id],
      );
      await tx.runAsync('DELETE FROM tags WHERE id = ?', [id]);
    });
  }

  async delete(id: number): Promise<void> {
    const db = await withSchema(this.db);
    // Its links go with it (food_tags cascades); the foods stay.
    await db.runAsync('DELETE FROM tags WHERE id = ?', [id]);
  }
}
