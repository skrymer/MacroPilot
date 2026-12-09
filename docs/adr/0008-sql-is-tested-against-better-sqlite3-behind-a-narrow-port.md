# The stores' SQL is tested against better-sqlite3, behind a narrow port

A table store's bugs live in the SQL: a `NULL` that comes back as `0`, parameters bound out of order, a join that drops a Food with no Entry. A stub that records calls and returns canned rows passes all of those. And expo-sqlite cannot run in Jest: it is a native module with no Node counterpart.

## The decision

**A store takes a narrow `SqlDatabase` by constructor**: the subset of expo-sqlite's async `SQLiteDatabase` it calls, and nothing else. The real one satisfies it as it stands, and `app/_layout.tsx` hands it in. In Jest a small wrapper over **`better-sqlite3`**, opened on `:memory:` per test, satisfies the same interface, so the adapter's tests run the real schema and queries against a real engine. `better-sqlite3` is a dev dependency and never reaches the bundle.

**Above the adapter, screen tests use the in-memory fake of the store's port.** Only the adapter's own test touches SQL.

This is [`0001`](./0001-a-unit-owes-its-own-test-when-it-owns-something.md)'s storage boundary drawn one layer lower, for the code that owns the translation.

**The schema is not migrated in development.** A changed one means deleting the app and reinstalling it, since an install over the app keeps its database. This ends the first time a build holds data someone would miss, and that day is its own decision.

## Alternatives rejected

- **`node:sqlite`**: needs no dependency, but is marked experimental, and a test boundary should not rest on an API that may change under a Node upgrade.
- **`expo-sqlite-mock`**: replaces the module globally, where every port here is handed in by constructor.
- **A hand-written stub**: no SQL runs, so a wrong query is found on the phone.

## Consequences

- The engine is not the phone's. A query reaching for a recent SQLite feature is checked against the version expo-sqlite bundles.
- The adapter's test owns the round trip: an unknown stays unknown, and a zero stays zero.
- The interface grows only when an adapter calls a method it lacks.

## Amended: transactions, and a connection whose calls run in turn

*28 November 2026, on #129, when the review store first wrote two statements as one.*

The port is no longer exactly a subset of expo-sqlite. It is two interfaces: **`SqlStatements`**, the three calls expo-sqlite's `SQLiteDatabase` answers as it stands (`execAsync`, `runAsync`, `getAllAsync`), and **`SqlDatabase`**, which adds `withTransactionAsync(task: (tx) => Promise<void>)`. The stores take `SqlDatabase`. `SerialDatabase` makes one from any `SqlStatements`: `app/_layout.tsx` wraps the phone's connection in it, and `BetterSqliteDatabase` is it wrapped round better-sqlite3, so the adapters' tests run the same queue and transactions the phone does.

**Why our own transaction, not expo-sqlite's.** The stores share one connection, and SQLite holds one transaction per connection: a call made while one is open joins it, whoever made it. expo-sqlite's `withTransactionAsync` is `BEGIN`, the task and `COMMIT` on that connection, and its documentation says other async queries "will be included in the transaction": a screen's write landing between the two statements is rolled back with them, and two saves that overlap fail with *cannot start a transaction within a transaction* (both reproduced against better-sqlite3 before this change). Its `withExclusiveTransactionAsync` opens a new connection for each call instead: foreign keys are off on it, competing writes fail with *database is locked* rather than wait, and better-sqlite3 on `:memory:` cannot open a second connection to mirror it. `SerialDatabase` runs every call on the one connection in turn; a transaction holds the turn from `BEGIN` to `COMMIT`, and a `ROLLBACK` that fails is swallowed, so the caller hears the task's fault. Usually it fails because SQLite has already rolled back (after a full disk or an I/O error). One that failed with the transaction still open (SQLITE_BUSY, or an I/O error while the journal is held) would leave the connection inside it, and every later call would join it. It has not been shown on either engine; [#152](https://github.com/skrymer/MacroPilot/issues/152) holds it.

**Consequences.** A task calls the `tx` it is given, never the database, which would wait for the turn the task holds. Nothing slow goes in a task: every screen's reads wait for it. Each transaction is tested for commit and rollback when either statement fails (rn-dev, *Transactions*); `SerialDatabase.test.ts` holds the queue's own guarantees, a call made during a transaction kept out of it among them. **Overlapping calls are tested once, there, and not again for each transaction** (the user's word, 9 December 2026): a task run whole in one turn cannot interleave with another, so on #394 three such tests stayed green with the transaction removed and a pause put between its statements, and no mutant could turn them red. A store's own overlap test is owed only where its calls can interleave: a write made across more than one call to the database (a read, then a write in a later call), outside one task.

## Amended: a save and the review it causes are one transaction

Saving details, a weigh-in or a Goal can make a **Weekly Review** due, and both were written by separate stores in turn. Killed or failed between the two, the app kept the save and lost its review: a Setup completed with no ring (#154), or a Goal kept while the form said it was not set (#166). The user chose, on 29 November 2026, to make the pair all-or-nothing rather than heal it on a later read.

**`ReviewingStore` is the port for a save that can make a review due.** Its `saveProfile`, `saveWeighIn` and `saveGoal` each run, in one `withTransactionAsync`, the save, the reads the review needs, `reviewDue`, and the review's write. A failure anywhere keeps neither, and the caller hears the first fault. The stores' SQL is shared as functions over `SqlStatements` (`writeProfile`, `listReviews`, …), so the transaction and the single-store calls run the same statements. Its in-memory fake keeps the same promise over the in-memory stores, whose writes fail only where a test makes them: it tries the review's store before it writes anything, so a refused review leaves neither. When a save lands, its provider tells the readers of every table it writes (`useSavedReading`), since a save can land after the user has left its form.

The rejected alternative: keep two writes, and run any due review when Today reads, as the reference does at its summary read. It repairs #154 at the next open, but leaves #166's form wrong, and a window in which the stored targets disagree with what was saved.

## Amended: the schema is migrated from epic 6

*The schema is not migrated in development* ended on 7 December 2026, with epic 6's first schema change (ADR 0018's Retired Food). The user has tested four epics on the iPhone, and its database holds Foods and Entries they would miss; issue #388 asked for a migration that keeps every one, and that is the decision the line above left for its own day.

So a change to the schema is now made in `withSchema` (`src/storage/schema.ts`) in a way that runs on a database of any earlier shape, every time a store opens it:

- **A new table or index** is `CREATE … IF NOT EXISTS`, as before.
- **A new column** is added with `ALTER TABLE … ADD COLUMN` when `PRAGMA table_info` does not list it, with a `DEFAULT` that is what every row already held means (a Food made before it is not Retired).
- **An index whose definition changes** is made under a new name, and the old name dropped (`DROP INDEX IF EXISTS`), since `CREATE … IF NOT EXISTS` would keep the old definition on an old database. An index on a migrated column is made after the column is added.
- **Each step is idempotent**, so a phone stopped half way through finishes on the next open, and no version number is kept.
- **The look and the change are one turn.** A step that reads the schema and then changes it (`PRAGMA table_info`, then `ALTER TABLE`) runs in one `withTransactionAsync`: store calls made at once each run `withSchema`, and on #388 the first build let each see no column and each add it, so every call after the first failed (found by code review, on the first launch after the update and on every fresh install).
- **Each migration is tested** against better-sqlite3, on a database made with the schema as it was before (its DDL written into the test, never read from the code), holding a row of every table the change touches: every row kept, and the new rule holding on it. Its first tests are three: that one; two store calls made at once on a new database, both succeeding; and a step made to fail on an old database (a trigger, or two rows an index refuses), which leaves nothing of the migration behind and rejects with that fault.

A change no `ALTER TABLE` can make (a column's type, a `CHECK`, a column removed) is a table rebuilt in a transaction, and is its own decision when one is needed.
