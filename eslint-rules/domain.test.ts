import { lint } from './lint';

describe('the framework-free domain, and the phone’s camera and network', () => {
  it.each([
    ['the Scanner port', `import type { Scanner } from '@/device/Scanner';`],
    ['the lookup over the ports', `import { lookUp } from '@/device/lookUp';`],
    [
      'an adapter by a relative path',
      `import { OpenFoodFactsLookup } from '../device/OpenFoodFactsLookup';`,
    ],
  ])('refuses %s', (_, code) => {
    // Given domain code reaching for what src/device holds (#375)
    const source = code;

    // When it is linted
    const reported = lint(source, 'src/domain/product.ts');

    // Then the import is refused
    expect(reported).toContain('no-restricted-imports');
  });
});

describe('the framework-free domain', () => {
  it.each([
    ['React', `import { useState } from 'react';`],
    ['React Native', `import { View } from 'react-native';`],
    ['Expo', `import * as SQLite from 'expo-sqlite';`],
    ['a storage adapter', `import { SqliteEntryStore } from '@/storage/SqliteEntryStore';`],
    ['the Clock port', `import type { Clock } from '@/lifecycle/Clock';`],
  ])('refuses %s', (_, code) => {
    // Given domain code reaching outside the domain
    const source = code;

    // When it is linted
    const reported = lint(source, 'src/domain/day.ts');

    // Then the import is refused
    expect(reported).toContain('no-restricted-imports');
  });
});
