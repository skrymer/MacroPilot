import { lint } from './lint';

describe('screen tests over the fakes', () => {
  it.each([
    ['better-sqlite3', `import { BetterSqliteDatabase } from '@/storage/BetterSqliteDatabase';`],
    ['a SQLite store', `import { SqliteProfileStore } from '@/storage/SqliteProfileStore';`],
    ['the schema by a relative path', `import { withSchema } from '../../../src/storage/schema';`],
  ])('refuses %s in a screen test', (_, code) => {
    // Given a screen test reaching for SQL, which only the adapter's own test touches (ADR 0008)
    const source = code;

    // When it is linted
    const reported = lint(source, 'app/(tabs)/(progress)/history.test.tsx');

    // Then the import is refused
    expect(reported).toContain('no-restricted-imports');
  });

  it('still refuses a modal in a screen test, as every app file does', () => {
    // Given a screen test importing Alert, which APP_IMPORTS refuses
    const source = `import { Alert } from 'react-native';`;

    // When it is linted
    const reported = lint(source, 'app/(tabs)/(progress)/history.test.tsx');

    // Then the import is refused
    expect(reported).toContain('no-restricted-imports');
  });
});
