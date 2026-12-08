import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { untriggeredTables, untriggeredWrites } from './transactionTriggers';

/**
 * rn-dev, *Transactions*: every statement of a transaction is made to fail with a trigger, and the
 * save leaves all as it was. On #223 `markReached` and `endGoal` were added to transactions with no
 * rollback test of their own, and check-adrs found it. This reads which tables each
 * `withTransactionAsync` task writes, through the store helpers it calls, and asks that the store's
 * test makes each refuse.
 */

/** A storage directory holding `files`, each name to its text. */
const storage = (files: Record<string, string>) => {
  const dir = mkdtempSync(path.join(tmpdir(), 'storage-'));
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    writeFileSync(path.join(dir, name), text);
  }
  return dir;
};

const GOALS = `
export async function writeGoal(db: SqlStatements, { setOn }: Goal): Promise<void> {
  await endGoal(db);
  await db.runAsync('INSERT INTO goals (set_on, running) VALUES (?, 1)', [setOn]);
}
export async function endGoal(db: SqlStatements): Promise<void> {
  await db.runAsync('UPDATE goals SET running = 0 WHERE running = 1', []);
}
`;

const REVIEWS = `
export async function writeReview(db: SqlStatements, day: string): Promise<void> {
  await db.runAsync(
    'INSERT OR REPLACE INTO reviews (day) VALUES (?)',
    [day],
  );
}
`;

const REVIEWING = `
import { endGoal, writeGoal } from './SqliteGoalStore';
import { writeReview } from './SqliteReviewStore';

async function runReview(tx: SqlStatements, today: string): Promise<void> {
  if (today) await writeReview(tx, today);
}

export class SqliteReviewingStore {
  async saveGoal(goal: Goal): Promise<void> {
    await db.withTransactionAsync(async (tx) => {
      await writeGoal(tx, goal);
      await runReview(tx, goal.setOn);
    });
  }
  async switchToMaintenance(today: string): Promise<void> {
    await db.withTransactionAsync(async (tx) => {
      await endGoal(tx);
      await runReview(tx, today);
    });
  }
}
`;

const refuse = (event: string, table: string) =>
  `await db.execAsync("CREATE TRIGGER refuse BEFORE ${event} ON ${table} BEGIN SELECT RAISE(ABORT, 'refused'); END;");`;

describe('untriggeredTables', () => {
  it('names a table a transaction writes through a helper when its test never makes it refuse', () => {
    // Given transactions that write goals and reviews through helpers, and a test that refuses only reviews
    const dir = storage({
      'SqliteGoalStore.ts': GOALS,
      'SqliteReviewStore.ts': REVIEWS,
      'SqliteReviewingStore.ts': REVIEWING,
      'SqliteReviewingStore.test.ts': refuse('INSERT', 'reviews'),
    });

    // When the transactions are read
    const found = untriggeredTables(dir);

    // Then goals is named, once, against the store
    expect(found).toEqual(['SqliteReviewingStore: goals']);
  });

  it('names nothing when the test makes every written table refuse', () => {
    // Given the same transactions, and a test that refuses reviews and goals
    const dir = storage({
      'SqliteGoalStore.ts': GOALS,
      'SqliteReviewStore.ts': REVIEWS,
      'SqliteReviewingStore.ts': REVIEWING,
      'SqliteReviewingStore.test.ts': `${refuse('INSERT', 'reviews')}\n${refuse('UPDATE', 'goals')}`,
    });

    // When the transactions are read
    const found = untriggeredTables(dir);

    // Then nothing is named
    expect(found).toEqual([]);
  });

  it('names every written table when the store has no test', () => {
    // Given the transactions, and no test beside them
    const dir = storage({
      'SqliteGoalStore.ts': GOALS,
      'SqliteReviewStore.ts': REVIEWS,
      'SqliteReviewingStore.ts': REVIEWING,
    });

    // When the transactions are read
    const found = untriggeredTables(dir);

    // Then both tables are named
    expect(found).toEqual(['SqliteReviewingStore: goals', 'SqliteReviewingStore: reviews']);
  });

  it('reads no table a store writes outside a transaction', () => {
    // Given a store that writes goals with no transaction, and no test
    const dir = storage({ 'SqliteGoalStore.ts': GOALS });

    // When the transactions are read
    const found = untriggeredTables(dir);

    // Then nothing is named
    expect(found).toEqual([]);
  });
});

describe('untriggeredWrites', () => {
  it('names a write its test refuses only by another event on the same table', () => {
    // Given transactions that INSERT and UPDATE goals and INSERT reviews, and a test refusing UPDATE goals and INSERT reviews
    const dir = storage({
      'SqliteGoalStore.ts': GOALS,
      'SqliteReviewStore.ts': REVIEWS,
      'SqliteReviewingStore.ts': REVIEWING,
      'SqliteReviewingStore.test.ts': `${refuse('UPDATE', 'goals')}\n${refuse('INSERT', 'reviews')}`,
    });

    // When the transactions' writes are read (#394)
    const found = untriggeredWrites(dir);

    // Then the INSERT on goals is named, though goals is refused for its UPDATE
    expect(found).toEqual(['SqliteReviewingStore: INSERT goals']);
  });
});

/**
 * Writes made in a transaction whose store's test refuses that table by no trigger on that event:
 * the two tables' gaps below, and goals' INSERT, refused only for its UPDATE when this was written
 * (#394's post-mortem). This list only shrinks.
 */
const KNOWN_WRITE_GAPS = [
  'SqliteReviewingStore: INSERT goals',
  'SqliteReviewingStore: INSERT profile',
  'SqliteReviewingStore: INSERT weigh_ins',
];

describe('src/storage, by event', () => {
  it("makes each write a transaction makes refuse by its own event in the store's test", () => {
    // Given the stores' transactions and their tests
    const found = untriggeredWrites(path.join(__dirname, '../src/storage'));

    // When the writes never refused by their event are read
    const fresh = found.filter((gap) => !KNOWN_WRITE_GAPS.includes(gap));

    // Then there are none beyond the known gaps (on #394's test before check-adrs' fix: DELETE recipe_ingredients and DELETE food_tags)
    expect(fresh).toEqual([]);
  });
});

/**
 * Tables written in a transaction whose tests make a later statement refuse, and so test their
 * rollback, but never refuse a statement on the table itself. Each is a gap rn-dev's rule names (#249);
 * this list only shrinks, and the case below fails when one gains its trigger and is still listed.
 */
const KNOWN_GAPS = ['SqliteReviewingStore: profile', 'SqliteReviewingStore: weigh_ins'];

describe('src/storage', () => {
  const found = untriggeredTables(path.join(__dirname, '../src/storage'));

  it("makes each table a transaction writes refuse in the store's test", () => {
    // Given the stores' transactions and their tests

    // When the tables written but never refused are read
    const fresh = found.filter((gap) => !KNOWN_GAPS.includes(gap));

    // Then there are none beyond the known gaps
    expect(fresh).toEqual([]);
  });

  it('lists no known gap that has since gained its trigger', () => {
    // Given the known gaps

    // When each is looked for among the tables never refused
    const closed = KNOWN_GAPS.filter((gap) => !found.includes(gap));

    // Then each is still one
    expect(closed).toEqual([]);
  });
});
