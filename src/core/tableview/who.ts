// The records behind one number of a table («Ποιοι είναι»).
//
// Purpose: `whoList(state, def, rowKey, colId, when)` = title, column heads, the lines and the number of the cell.
// Does NOT: compute a table or merge offices.
// Owner layer: core/tableview (pure).
// Why: the list must add up to the number that was pressed, so it uses the same counters.
// Covering tests: test/tableview-who.test.ts.
import type { AppState } from '../model/state';
import type { Person } from '../model/person';
import { colById } from './catalogue';
import { colDefs, membersCell } from './cells';
import { testsOf } from './filter';
import { shapeTable } from './shape';
import { Ctx } from './ctx';
import { splitBy, canSplit } from './groups';
import { withoutOwn } from './own/plan';
import { isOwnId } from './own/types';
import { passOf } from './pass';
import { periodOf } from './period';
import { fmtDayName, fmtNum } from './fmt';
import { dayList, type Listed } from './whoDay';
import { perDoer } from './cataloguePeriod';
import { perList } from './whoPer';
import { soldierRow } from './whoCommon';
import { isThingDef } from './things/run';
import { whoThing } from './things/who';
import type { ColDef } from './colDef';
import type { TableDef, TableError, WhoResult, When, GroupKey } from './types';

const fail = (error: string): WhoResult => ({ ok: false, error });
const UNCUT = 'Αυτός ο αριθμός δεν χωρίζεται σε στρατιώτες';
/** The answer for the number of an own column. */
export const NO_OWN_LIST = 'Αυτός ο αριθμός δεν έχει λίστα ανθρώπων';

interface Target {
  title: string;
  /** null = everybody (a day row). */
  members: Person[] | null;
  person?: Person;
  day?: string;
  kind: 'group' | 'office' | 'total' | 'person' | 'day';
}

const groupKeyOf = (def: TableDef): GroupKey | undefined =>
  def.row.by === 'group' ? def.row.key : def.row.by === 'person' ? def.row.under : undefined;

function target(c: Ctx, def: TableDef, rowKey: string): Target | null {
  if (def.row.by === 'day' && rowKey !== 'total')
    return rowKey >= c.period.from && rowKey <= c.period.to
      ? { title: fmtDayName(rowKey), members: null, day: rowKey, kind: 'day' }
      : null;
  if (rowKey === 'office') return { title: '', members: c.base, kind: 'office' };
  if (rowKey === 'total') return { title: 'Σύνολο', members: c.base, kind: 'total' };
  if (rowKey.startsWith('p')) {
    const p = c.byId.get(Number(rowKey.slice(1)));
    return p ? { title: p.last + ' ' + p.first, members: [p], person: p, kind: 'person' } : null;
  }
  // the line of an office in «Όλη η Μονάδα» above soldiers that are not under groups
  if (def.row.by === 'person' && !def.row.under && rowKey === 'g:')
    return { title: 'Όλοι', members: c.base, kind: 'total' };
  const key = groupKeyOf(def);
  if (!key || !rowKey.startsWith('g:')) return null;
  if (!canSplit(c.s, key)) return { title: 'Όλοι', members: c.base, kind: 'group' };
  const g = splitBy(c.s, key, c.base).find((x) => 'g:' + x.id === rowKey);
  return g ? { title: g.label, members: g.members, kind: 'group' } : null;
}

/** The soldiers of a group with their number (the men with nothing are left out, except in «Στρατιώτες»). */
function groupList(c: Ctx, col: ColDef, members: Person[]): Listed {
  const values = members.map((p) => ({
    p,
    v: col.id === 'pd.men' ? 1 : col.id === 'pd.per' ? c.duties(p.id) : col.per!(c, p),
  }));
  const rows = values
    .filter((x) => col.id === 'pd.men' || Number(x.v) !== 0)
    .map((x) => soldierRow(c, x.p, ...(col.id === 'pd.men' ? [] : [fmtNum(Number(x.v), col.dec)])));
  const n = membersCell(c, col, members, 'group');
  const [duties, doers] = perDoer(c, members);
  return {
    heads: col.id === 'pd.men' ? ['Θάλαμος'] : ['Θάλαμος', col.id === 'pd.per' ? 'Υπηρεσίες' : col.name],
    rows,
    n: typeof n === 'number' ? n : 0,
    ...(col.id === 'pd.per'
      ? { note: 'Υπηρεσίες: ' + fmtNum(duties) + ' · Στρατιώτες που κάνουν υπηρεσίες: ' + fmtNum(doers) }
      : {}),
  };
}

/** A group line and «Σύνολο» count only the soldiers of the lines that stay after `rows` and `hide`. */
function staying(c: Ctx, def: TableDef, rowCols: ColDef[], rowKey: string, t: Target): Target | TableError {
  const isLine = t.kind === 'total' || t.kind === 'group';
  if (!isLine || !(def.rows?.length || def.hide?.length)) return t;
  const cols = colDefs(c.s, def);
  if (!Array.isArray(cols)) return cols;
  const shaped = shapeTable(c, def, cols, rowCols);
  return { ...t, members: t.kind === 'total' ? shaped.men : (shaped.lines.get(rowKey) ?? []) };
}

function listed(c: Ctx, col: ColDef, t: Target): Listed | null {
  if (col.day) {
    if (t.kind === 'person') return null;
    return dayList(c, col, t.day ?? c.period.ref, t.members);
  }
  if (t.kind === 'day') return null;
  if (t.person) return perList(c, col, t.person);
  return col.agg && col.total !== 'none' ? groupList(c, col, t.members!) : null;
}

/** The list behind the cell (`rowKey`, `colId`) of the table `def`. */
export function whoList(s: AppState, asked: TableDef, rowKey: string, colId: string, when: When): WhoResult {
  if (isOwnId(colId)) return fail(NO_OWN_LIST);
  const def = withoutOwn(asked);
  if (isThingDef(def)) return whoThing(s, def, rowKey, colId, when);
  const col = colById(s, colId);
  if (!col) return fail('Δεν υπάρχει η στήλη «' + colId + '»');
  const tests = testsOf(s, def);
  if (!tests.ok) return tests;
  const period = periodOf(s, def, when);
  if (!period.ok) return period;
  const c = new Ctx(s, period, when, passOf(tests.who));
  if (c.pass && col.day && (col.val === 'num' || col.noCut)) return fail(UNCUT);
  const found = target(c, def, rowKey);
  const t = found && staying(c, def, tests.rowCols, rowKey, found);
  if (t && 'ok' in t) return t;
  const l = t && listed(c, col, t);
  if (!t || !l) return fail('Δεν υπάρχουν άτομα για αυτόν τον αριθμό');
  return {
    ok: true,
    title: [col.name, t.title].filter(Boolean).join(' · '),
    heads: [l.first ?? 'Όνομα', ...l.heads],
    rows: l.rows,
    n: l.n,
    ...(l.note ? { note: l.note } : {}),
  };
}
