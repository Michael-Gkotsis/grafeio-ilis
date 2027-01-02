// Έντυπα: οι ομάδες (φύλλα) ενός εντύπου με χωρισμό, και τα ονόματα των φύλλων τους.
//
// Purpose: `planSheets` (which sheets a form makes and which rows each table has on each: by room and so on, or one for
//   each office; test/rec-offices.test.ts), `withMoreGroups` (θάλαμοι που έχουν μόνο γραμμές στους πίνακες 2, 3… παίρνουν κι αυτοί φύλλο, και οι παλιές ομάδες
//   `stale` γράφονται άδειες) και `uniqueSheets` (τα ονόματα των φύλλων, χωρίς διπλά).
// Does NOT: γράφει φύλλα ή κελιά (το κάνει το fillReport στο reports.ts).
// Owner layer: main. Why: moved out of `fillReport` (reports.ts) without a change, so that function stays short while it gets the
//   tables of «Αναλύσεις» (L25.8a).
// Covering test: test/reports-phase3.test.ts.
import { sheetSafe } from './xlsx';
import type { OfficeSheets } from '../core/reports/recResolve';
import {
  byGroup,
  groupOf,
  groupsOf,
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

/** The sheets of a form: the groups, and the rows of each table on the sheet of a group. */
export interface SheetPlan {
  split: boolean;
  groups: RepGroup[];
  first: (g: RepGroup | null) => Row[];
  more: (i: number, g: RepGroup | null) => Row[];
}
interface PlanIn {
  rows: Row[];
  /** The rows of tables 2, 3… */
  extra: Row[][];
  stale?: GroupKey[];
  offices?: OfficeSheets;
  /** A form of number tables with no people is one sheet. */
  plain: boolean;
  warnings: string[];
}
const WHOLE = { key: '', label: '', short: '', rows: [] as Row[] };
const ofOffice = (rows: Row[], at: string[], key: string): Row[] => rows.filter((x) => at[x.id as number] === key);

/** One sheet for each office; a table whose rows are not by office is the same on every sheet. */
function officePlan(p: PlanIn, groups: GroupKey[], of: (string[] | null)[]): SheetPlan {
  const pick = (rows: Row[], i: number, g: GroupKey | null): Row[] =>
    g && of[i] ? ofOffice(rows, of[i]!, g.key) : rows;
  const all = [...groups, ...(p.stale || []).filter((x) => !groups.some((g) => g.key === x.key))];
  return {
    split: all.length > 0,
    groups: all.length ? all.map((g) => ({ ...g, rows: pick(p.rows, 0, g) })) : [{ ...WHOLE, rows: p.rows }],
    first: (g) => (g ? g.rows : p.rows),
    more: (i, g) => pick(p.extra[i], i + 1, g),
  };
}

export function planSheets(s: AppState, r: Report, p: PlanIn): SheetPlan {
  const of = p.offices?.of ?? [];
  if (p.offices?.groups) return officePlan(p, p.offices.groups, of);
  const by = splitKeyOf(r);
  const kind = splitKind(r, p.rows);
  // the rows of many offices have no θάλαμος or Σ.Ι. of the own office: such a table is one list
  const joined = !!of[0];
  if (joined && splitFits(s, kind, by))
    p.warnings.push('Ο πίνακας έχει γραμμές από πολλά γραφεία: το έντυπο δεν χωρίζεται σε φύλλα.');
  const split = !joined && splitFits(s, kind, by) && !p.plain;
  const extra = p.extra.map((x, i) => (of[i + 1] ? [] : x));
  let groups = joined ? [] : groupsOf(s, kind, p.rows, by);
  if (split) groups = withMoreGroups(s, r, groups, extra, p.stale);
  return {
    split,
    groups: groups.length ? groups : [{ ...WHOLE, rows: joined ? p.rows : [] }],
    first: (g) => (g ? g.rows : p.rows),
    more: (i, g) => (of[i + 1] ? p.extra[i] : inGroup(s, r, splitKind((r.more || [])[i], p.extra[i]), p.extra[i], g)),
  };
}
