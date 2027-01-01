// Έντυπα: οι ομάδες (φύλλα) ενός εντύπου με χωρισμό, και τα ονόματα των φύλλων τους.
//
// Purpose: `withMoreGroups` (θάλαμοι που έχουν μόνο γραμμές στους πίνακες 2, 3… παίρνουν κι αυτοί φύλλο, και οι παλιές ομάδες
//   `stale` γράφονται άδειες) και `uniqueSheets` (τα ονόματα των φύλλων, χωρίς διπλά).
// Does NOT: γράφει φύλλα ή κελιά (το κάνει το fillReport στο reports.ts).
// Owner layer: main. Why: moved out of `fillReport` (reports.ts) without a change, so that function stays short while it gets the
//   tables of «Αναλύσεις» (L25.8a).
// Covering test: test/reports-phase3.test.ts.
import { sheetSafe } from './xlsx';
import {
  byGroup,
  groupOf,
  splitFits,
  splitKeyOf,
  splitKind,
  type RepKind,
  type Report,
  type RepGroup,
  type Row,
} from '../shared/reports';
import type { AppState } from '../shared/domain';

/** Η ομάδα χωρίς τις γραμμές της. */
type GroupKey = Omit<RepGroup, 'rows'>;

/** Οι ομάδες μαζί με όσες φέρνουν οι πίνακες 2, 3… και τις `stale`. */
export function withMoreGroups(
  s: AppState,
  r: Report,
  groups: RepGroup[],
  extra: Row[][],
  stale: GroupKey[] = [],
): RepGroup[] {
  // ένας θάλαμος που έχει μόνο π.χ. καταστάσεις στον 2ο πίνακα παίρνει κι αυτός φύλλο
  const keys = new Set(groups.map((g) => g.key));
  let added = false;
  for (const [i, t] of (r.more || []).entries()) {
    const by = splitKeyOf(r);
    const kind = splitKind(t, extra[i]);
    if (!splitFits(s, kind, by)) continue;
    for (const x of extra[i]) {
      const g = groupOf(s, x, by, kind);
      if (!keys.has(g.key)) {
        keys.add(g.key);
        groups.push({ ...g, rows: [] });
        added = true;
      }
    }
  }
  if (added) groups.sort(byGroup);
  return [...groups, ...stale.filter((x) => !groups.some((g) => g.key === x.key)).map((x) => ({ ...x, rows: [] }))];
}

/** Οι γραμμές ενός πίνακα 2, 3… στο φύλλο της ομάδας `g`· χωρίς ομάδα, ή αν ο πίνακας δεν χωρίζεται, όλες. */
export function inGroup(s: AppState, r: Report, kind: RepKind, rows: Row[], g: GroupKey | null): Row[] {
  const by = splitKeyOf(r);
  return g && splitFits(s, kind, by) ? rows.filter((x) => groupOf(s, x, by, kind).key === g.key) : rows;
}

/** Τα ονόματα των φύλλων των ομάδων (με `prefix` το όνομα είναι «ΑΓΓΑΡΕΙΑ Θ3»), χωρίς διπλά και χωρίς το όνομα του πρώτου φύλλου. */
export function uniqueSheets(groups: RepGroup[], prefix: string | undefined, taken: Set<string>): string[] {
  const want = groups.map(
    (g) => (prefix ? prefix.slice(0, Math.max(1, 30 - g.short.length)).trim() + ' ' + g.short : g.label) || 'ΦΥΛΛΟ',
  );
  return want.map((w) => {
    let x = sheetSafe(w),
      i = 2;
    while (taken.has(x)) x = sheetSafe(w.slice(0, 27) + ' ' + i++);
    taken.add(x);
    return x;
  });
}
