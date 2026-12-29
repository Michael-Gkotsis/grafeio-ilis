// The unit kind and the header lines of an office, from the names of its tree.
//
// Purpose: `kindOfName`, `headerLines`: what the sample data needs to know about an office from its name and the
//   names of the offices above it.
// Does NOT: write data or load the app (main.ts uses it, so it stays light).
// Owner layer: scripts (dev tool only).
// Why: the tree gives names only; the report name (ΗΚΑΙ, ΗΚΑΛ, ΗΚΑΠ) and the paper header follow from them.
// Covering test: test/dev-offices-sample.test.ts.
import type { UnitKind } from '../../src/core/model/settings';
import { norm, upper } from '../../src/core/lib/text';

/** ΙΛΗ → ίλη, ΜΟΙΡΑ or ΠΥΡΟΒΟΛΑΡΧΙΑ → πυροβολαρχία, anything else → λόχος. Accents do not count. */
export function kindOfName(name: string): UnitKind {
  const n = norm(name);
  // a whole word: ΠΥΡΟΒΟΛΙΚΟΥ must not count, «ΙΛΗ Α/Β» must
  if (/(^|[^Α-Ω])ΙΛ(Η|ΗΣ)($|[^Α-Ω])/.test(n)) return 'ili';
  return /ΜΟΙΡΑ|ΠΥΡΟΒΟΛΑΡΧΙΑ/.test(n) ? 'pyr' : 'lochos';
}

/** The last three of `names` (the offices above, top first, then the office itself), in capitals, padded with ''. */
export function headerLines(names: string[]): [string, string, string] {
  const last = names.slice(-3).map((n) => upper(n));
  return [last[0] ?? '', last[1] ?? '', last[2] ?? ''];
}
