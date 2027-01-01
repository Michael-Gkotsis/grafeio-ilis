// Which parts of «Έντυπα» belong to an open function: the kind of a table, a count, a saved form.
//
// Purpose: `kindShown`, `typeShown`, `catShown`, `metricShown`, `formShown`.
// Does NOT: change a form or a paper: a hidden form stays saved and the background runs still make it.
// Owner layer: renderer/shared/lib, next to functions.ts. Why: «Έντυπα», the «Τα χαρτιά της μέρας» window and «Σήμερα»
//   must hide the same forms, and features/day-forms cannot import a page (@decision Michael 23/12).
// Covering test: test/closed-reports.test.ts.
import type { Report, RepKind, RepTable, StCat, ValueTable } from '../../../core/model/reportTypes';
import { TYPES, type TypeKey } from '../../../core/model/status';
import { DEF_CATS } from '../../../core/reports/options';
import { plainMetric } from '../../../core/reports/ownMark';
import { DAY_PREFIX, isDayMetric, noPeople } from '../../../core/reports/valueRows';
import type { Settings } from '../../../core/model/settings';
import { idShown } from './colFn';
import { fnShown, sideShown, statusFn, type Fn } from './functions';

type Hide = Pick<Settings, 'hide'>;

/** A status type shows on a table of soldiers: its function is open. */
export const typeShown = (st: Hide, type: TypeKey): boolean => sideShown(st, 'p') && fnShown(st, statusFn({ type }));

/** A group of «Καταστάσεις» shows when one of its types does. */
export const catShown = (st: Hide, cat: StCat): boolean =>
  (Object.keys(TYPES) as TypeKey[]).some((k) => TYPES[k].cat === cat && typeShown(st, k));

const STATUS_CATS: readonly StCat[] = ['med', 'pun', 'abs', 'other', 'out'];

/** The rows of a table of this kind belong to an open function. */
export function kindShown(st: Hide, kind: RepKind): boolean {
  if (kind === 'people') return sideShown(st, 'p');
  if (kind === 'cadre') return sideShown(st, 'c');
  if (kind === 'status') return STATUS_CATS.some((c) => catShown(st, c));
  if (kind === 'duty') return fnShown(st, 'guard');
  if (kind === 'weapon') return fnShown(st, 'weapons');
  if (kind === 'wmove') return fnShown(st, 'weapons.moves');
  return true;
}

// the function of a count by the start of its id; a list, so the first match wins
const METRIC_FN: readonly [start: string, fn: Fn | null, side?: 'p' | 'c'][] = [
  ['str.all', null],
  ['str.', null, 'p'],
  ['si:', null, 'p'],
  ['med.', 'records.med', 'p'],
  ['req.', 'records.req', 'p'],
  ['out.', 'outs', 'p'],
  ['ret.', 'outs', 'p'],
  ['kol.', 'strength', 'p'],
  ['duty.', 'guard'],
  ['cadre.', null, 'c'],
  ['w.', 'weapons'],
  ['hk.soldiers', 'hkai', 'p'],
  ['hk.cadre', 'hkai', 'c'],
  ['hk.', 'hkai'],
];

/** A count of «Πίνακας με αριθμούς» is offered. A count of a row in use keeps its number whatever this says. */
export function metricShown(st: Hide, stored: string): boolean {
  const id = plainMetric(stored);
  // a day column of «Αναλύσεις» follows the rule of the column
  if (isDayMetric(id)) return idShown(st, id.slice(DAY_PREFIX.length));
  if (id.startsWith('st.')) return typeShown(st, id.slice(3) as TypeKey);
  if (id.startsWith('cat.')) return catShown(st, id.slice(4) as StCat);
  const hit = METRIC_FN.find(([start]) => id.startsWith(start));
  if (!hit) return true;
  const [, fn, side] = hit;
  return (!fn || fnShown(st, fn)) && (!side || sideShown(st, side));
}

// a form with only numbers: one of its counts is offered, or it has none from the app
function valsShown(st: Hide, vals: ValueTable[]): boolean {
  const ids = vals.flatMap((t) => t.rows.flatMap((r) => r.expr.map((e) => e.metric)));
  return !ids.length || ids.some((id) => metricShown(st, id));
}

// a «Καταστάσεις» table is of the groups it takes: with all of them closed it has nothing to say
const tableShown = (st: Hide, t: Report | RepTable): boolean =>
  t.kind === 'status'
    ? (t.pick?.cats?.length ? t.pick.cats : DEF_CATS).some((c) => catShown(st, c))
    : kindShown(st, t.kind);

/**
 * A saved form is listed: one of its tables has an open kind (a «ΗΚΑΙ» table needs `hkai`, a table of «Αναλύσεις»
 * always counts); a form with only numbers, one of its counts.
 * @see test/closed-reports.test.ts
 */
export function formShown(st: Hide, r: Report): boolean {
  const tables: (Report | RepTable)[] = [...(noPeople(r) ? [] : [r]), ...(r.more || [])];
  if (!tables.length) return valsShown(st, r.vals || []);
  return tables.some((t) => !!t.ana || (t.hk ? fnShown(st, 'hkai') : tableShown(st, t)));
}
