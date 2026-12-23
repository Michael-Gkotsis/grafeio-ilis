// The records behind one number of a table of another thing («Ποιοι είναι»).
//
// Purpose: `whoThing` = the list of a number: of one record (its days or moves), of a group line or of «Σύνολο».
// Does NOT: compute a table or join offices.
// Owner layer: core/tableview/things (pure).
// Why: the list must add up to the number that was pressed, so it uses the records of run.ts.
// Covering test: test/tableview-things.test.ts.
import type { AppState } from '../../model/state';
import { fmtNum } from '../fmt';
import type { ColText, When, WhoResult } from '../types';
import { THINGS } from './catalogue';
import { colFor, groupKey, prepare, type Prepared, type ThingDef } from './run';

const NOBODY: WhoResult = { ok: false, error: 'Δεν υπάρχουν άτομα για αυτόν τον αριθμό' };

/** The records of a group or of «Σύνολο» that have something in the column. */
function members(p: Prepared, col: ColText, items: number[], title: string, first: string): WhoResult {
  if (col.total !== 'count') return NOBODY;
  const values = items.flatMap((at) => {
    const v = Number(p.data.cell(at, col.id) ?? 0);
    return v ? [{ at, v }] : [];
  });
  const counted = col.val === 'num';
  return {
    ok: true,
    title: [col.name, title].filter(Boolean).join(' · '),
    heads: [first, ...(counted ? [col.name] : [])],
    rows: values.map(({ at, v }) => {
      const r = p.data.recs[at];
      return {
        name: r.label,
        ...(r.pid !== undefined ? { pid: r.pid } : {}),
        ...(r.cid !== undefined ? { cid: r.cid } : {}),
        cells: counted ? [fmtNum(v)] : [],
      };
    }),
    n: values.reduce((t, x) => t + x.v, 0),
  };
}

/** The list behind the cell (`rowKey`, `colId`) of a table of another thing. */
export function whoThing(s: AppState, def: ThingDef, rowKey: string, colId: string, when: When): WhoResult {
  const col = colFor(s, def, colId);
  if (typeof col === 'string') return { ok: false, error: col };
  const p = prepare(s, def, when);
  if (!p.ok) return p;
  const first = THINGS[def.row.of].name;
  if (rowKey === 'total') return members(p, col, p.stay, 'Σύνολο', first);
  if (rowKey.startsWith('g:')) {
    const g = [...p.groups.values()].find((x) => groupKey(x.value) === rowKey);
    return g ? members(p, col, g.items, g.value === null ? '' : String(g.value), first) : NOBODY;
  }
  const at = p.stay.find((i) => p.data.recs[i].key === rowKey);
  const l = at === undefined ? null : p.data.list(at, colId);
  if (at === undefined || !l) return NOBODY;
  return {
    ok: true,
    title: [col.name, p.data.recs[at].label].join(' · '),
    heads: [first, ...l.heads],
    rows: l.rows,
    n: l.n,
    ...(l.note ? { note: l.note } : {}),
  };
}
