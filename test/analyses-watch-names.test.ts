// «Αναλύσεις» screen words (Michael 16/12): «Τι παρακολουθώ» replaces «Τα μεγέθη μου», and «μέγεθος» (one item) is «αριθμός».
// Covers: the screen sources of `src/renderer/pages/analyses` (text only; no identifiers are renamed).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '..', 'src', 'renderer', 'pages', 'analyses');

const filesOf = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesOf(path) : /\.(ts|tsx)$/.test(name) ? [path] : [];
  });

/** Code lines only: comments may quote the old word. */
const codeLines = (path: string): string[] =>
  readFileSync(path, 'utf8')
    .split('\n')
    .filter((line) => !/^\s*(\/\/|\/\*|\*)/.test(line));

describe('Αναλύσεις: «Τι παρακολουθώ»', () => {
  it('the home title says «Τι παρακολουθώ»', () => {
    const home = readFileSync(join(ROOT, 'ui', 'MeasureHome.tsx'), 'utf8');
    expect(home).toContain('title="Τι παρακολουθώ"');
  });

  it('no screen text of the page says «μέγεθος» or «μεγέθη» (no size meaning on this page)', () => {
    const hits = filesOf(ROOT).flatMap((path) =>
      codeLines(path)
        .filter((line) => /[Μμ]εγέθ|[Μμ]έγεθος/.test(line))
        .map((line) => `${path}: ${line.trim()}`),
    );
    expect(hits).toEqual([]);
  });
});
