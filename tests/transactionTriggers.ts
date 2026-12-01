import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

/**
 * A static scan, and a pragmatic one: it reads the SQL strings and the calls in the stores' source
 * with regular expressions, not a parser. A function is a `function name(...)` declaration in any
 * `Sqlite*.ts` of the directory; what it writes is every `INSERT INTO`, `UPDATE` and `DELETE FROM`
 * in its body, and every such function it calls, by name. A write reached any other way (a class
 * method, a statement built at runtime) is not seen.
 */

const WRITE = /\b(?:INSERT(?:\s+OR\s+\w+)?\s+INTO|UPDATE|DELETE\s+FROM)\s+(\w+)/gi;
const TRIGGER =
  /CREATE\s+TRIGGER\s+(?:IF\s+NOT\s+EXISTS\s+)?\w+\s+(?:BEFORE|AFTER|INSTEAD\s+OF)\s+(?:INSERT|UPDATE|DELETE)(?:\s+OF\s+[\w\s,]+?)?\s+ON\s+(\w+)/gi;
const CALL = /\b([A-Za-z_$][\w$]*)\s*\(/g;

/** The text from `open` (an opening bracket's index) to its matching close. */
function balanced(text: string, open: number): string {
  const [opener, closer] = text[open] === '(' ? ['(', ')'] : ['{', '}'];
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === opener) depth++;
    if (text[i] === closer && --depth === 0) return text.slice(open, i + 1);
  }
  return text.slice(open);
}

/** Each `function` declared in `source`, by name, to its body. */
function functionsOf(source: string): Map<string, string> {
  const bodies = new Map<string, string>();
  for (const match of source.matchAll(/\bfunction\s+(\w+)\s*(?:<[^>]*>)?\s*\(/g)) {
    const params = balanced(source, match.index + match[0].length - 1);
    const bodyAt = source.indexOf('{', match.index + match[0].length - 1 + params.length);
    if (bodyAt >= 0) bodies.set(match[1]!, balanced(source, bodyAt));
  }
  return bodies;
}

/** The tables `text` writes, directly or through the functions in `bodies` it calls. */
function tablesWritten(
  text: string,
  bodies: Map<string, string>,
  seen = new Set<string>(),
): Set<string> {
  const tables = new Set([...text.matchAll(WRITE)].map(([, table]) => table!.toLowerCase()));
  for (const [, name] of text.matchAll(CALL)) {
    const body = bodies.get(name!);
    if (body === undefined || seen.has(name!)) continue;
    seen.add(name!);
    for (const table of tablesWritten(body, bodies, seen)) tables.add(table);
  }
  return tables;
}

/** Each `<store>: <table>` a transaction in `storageDir` writes that its test never makes refuse. */
export function untriggeredTables(storageDir: string): string[] {
  const stores = readdirSync(storageDir).filter((name) => /^Sqlite\w*(?<!\.test)\.ts$/.test(name));
  const sources = new Map(
    stores.map((name) => [name, readFileSync(path.join(storageDir, name), 'utf8')]),
  );
  const bodies = new Map([...sources.values()].flatMap((source) => [...functionsOf(source)]));

  return stores.flatMap((name) => {
    const source = sources.get(name)!;
    const written = new Set<string>();
    for (const match of source.matchAll(/\bwithTransactionAsync\s*\(/g)) {
      const task = balanced(source, match.index + match[0].length - 1);
      for (const table of tablesWritten(task, bodies)) written.add(table);
    }
    const testFile = path.join(storageDir, name.replace(/\.ts$/, '.test.ts'));
    const test = existsSync(testFile) ? readFileSync(testFile, 'utf8') : '';
    const refused = new Set([...test.matchAll(TRIGGER)].map(([, table]) => table!.toLowerCase()));
    const store = name.replace(/\.ts$/, '');
    return [...written]
      .filter((table) => !refused.has(table))
      .sort()
      .map((table) => `${store}: ${table}`);
  });
}
