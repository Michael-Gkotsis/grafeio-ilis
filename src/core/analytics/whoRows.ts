// The people behind the keys of an answer (`p:<id>`, `c:<id>`) as rank and name.
//
// Purpose: `WhoRow` and `whoRows` (name order; a key with no person says so).
// Does NOT: read an answer or draw.
// Owner layer: core/analytics (pure). Why: the list «Ποιοι είναι», the «Πίνακας ατόμων» and the paper made from it name a
//   person the same way.
// Covering tests: test/analytics-people.test.ts, test/analytics-people.test.ts.
import { fullName } from '../model/person';
import type { AppState } from '../model/state';
import { rankTxt } from '../people/ranks';

/** One person of the list «Ποιοι είναι». */
export interface WhoRow {
  key: string;
  rank: string;
  name: string;
}
const collator = new Intl.Collator('el');
/** The people of `keys` as rank and name, in name order; a key with no person (deleted for good) says so. */
export function whoRows(s: Pick<AppState, 'people' | 'gone' | 'cadreList'>, keys: string[]): WhoRow[] {
  const soldiers = new Map([...(s.gone ?? []), ...s.people].map((p) => [String(p.id), p]));
  const cadre = new Map((s.cadreList ?? []).map((c) => [String(c.id), c]));
  const rows = keys.map((key): WhoRow => {
    const id = key.slice(2);
    if (key.startsWith('c:')) {
      const c = cadre.get(id);
      return c
        ? { key, rank: rankTxt(c), name: c.last + ' ' + c.first }
        : { key, rank: '', name: '(άγνωστο στέλεχος)' };
    }
    const p = soldiers.get(id);
    return p ? { key, rank: rankTxt(p), name: fullName(p) } : { key, rank: '', name: '(άγνωστος)' };
  });
  return rows.sort((a, b) => collator.compare(a.name, b.name));
}
