// «Αναλύσεις»: every new column is the number of the page it names, on fixed days, and the parts add up.
import { beforeAll, describe, expect, it } from 'vitest';
import { catalogueOf, runTable, type TableDef, whoList } from '../src/core/tableview';
import { metricOf } from '../src/core/reports/metricLookup';
import { vctx } from '../src/core/reports/valueCtx';
import { strengthAt } from '../src/core/duty/presence';
import { strengthOn } from '../src/core/duty/indexes';
import { hkaiCounts } from '../src/core/duty/hkaiCount';
import { dutyCheckCells } from '../src/core/duty/dutyCheckCells';
import { checkRow } from '../src/core/cadre/checkRoster';
import { outsTables } from '../src/core/outs/outsTables';
import { withAutoOuts } from '../src/core/outs/autoOut';
import { vehicleRows } from '../src/core/assets/vehicles';
import { daysIn } from '../src/core/tableview/period';
import { addDays } from '../src/core/lib/dates';
import type { AppState } from '../src/shared/domain';
import { TODAY, WHEN, world } from './support/tableview-world';

let s: AppState;
beforeAll(() => {
  s = world();
  s = { ...s, settings: { ...s.settings, autoOut: { from: '2026-01-01' } } };
});

const DAYS = [addDays(TODAY, -9), addDays(TODAY, -1), TODAY, addDays(TODAY, 2)];

/** The cells of one day: column id → value. */
const dayCells = (cols: string[], d: string): Record<string, unknown> => {
  const def: TableDef = { v: 1, row: { by: 'day' }, cols, period: { k: 'range', from: d, to: d } };
  const r = runTable(s, def, WHEN);
  if (!r.ok) throw new Error(r.error);
  return Object.fromEntries(cols.map((c, i) => [c, r.rows[0].cells[i]]));
};
const vc = (d: string) => vctx(s, d, strengthAt(s.rules, d, WHEN.today, WHEN.now), WHEN.today);
/** The measure as the screens count it: soldiers of a set, or the whole set / the number for a plain column. */
const measured = (id: string, d: string, set: boolean): number | null => {
  const m = metricOf(s, id);
  if (!m) return null;
  const v = m.fn(vc(d));
  if (typeof v === 'number') return v;
  return set ? [...v].filter((k) => k.startsWith('p')).length : v.size;
};

describe('a day column is its measure', () => {
  it('on every fixed day, for every column that has a measure', () => {
    const cols = catalogueOf(s).filter((c) => c.day && metricOf(s, c.id));
    expect(cols.length).toBeGreaterThan(60);
    for (const d of DAYS) {
      const cells = dayCells(
        cols.map((c) => c.id),
        d,
      );
      for (const c of cols) {
        const want = c.now && d !== TODAY ? null : measured(c.id, d, c.val === 'set');
        expect([c.id, d, cells[c.id]]).toEqual([c.id, d, want]);
      }
    }
  });
  it('a column of today only has no value on another day', () => {
    const now = catalogueOf(s).filter((c) => c.now);
    expect(now.length).toBeGreaterThan(8);
    const cells = dayCells(
      now.map((c) => c.id),
      addDays(TODAY, -1),
    );
    expect(Object.values(cells).every((v) => v === null)).toBe(true);
  });
});

describe('the pages', () => {
  it('the exits are the page «Εξοδούχοι», also with the automatic exit holders', () => {
    for (const d of DAYS) {
      const t = outsTables(withAutoOuts(s, d), d);
      const cells = dayCells(['ret.dn', 'ret.out', 'ret.tonight', 'ret.tomorrow'], d);
      expect([d, cells]).toEqual([
        d,
        {
          'ret.dn': t.dn.length,
          'ret.out': t.out.length,
          'ret.tonight': t.tonight.length,
          'ret.tomorrow': t.tomorrow.length,
        },
      ]);
    }
  });
  it('the report columns are the report', () => {
    for (const d of DAYS) {
      const h = hkaiCounts(s, d);
      const cells = dayCells(['hk.total', 'hk.kol', 'hk.apo', 'hk.avail'], d);
      expect([d, cells]).toEqual([d, { 'hk.total': h.total, 'hk.kol': h.kol, 'hk.apo': h.apo, 'hk.avail': h.avail }]);
    }
  });
  it('the vehicles are the page «Οχήματα»', () => {
    const rows = vehicleRows(s);
    const cells = dayCells(['veh.ok', 'veh.repair', 'veh.immobile'], TODAY);
    expect(cells).toEqual({
      'veh.ok': rows.filter((r) => r.a.state === 'ok').length,
      'veh.repair': rows.filter((r) => r.a.state === 'repair').length,
      'veh.immobile': rows.filter((r) => r.a.state === 'immobile').length,
    });
  });
  it('who left the strength counts in the office line and in «Σύνολο», not in a group', () => {
    const gone = structuredClone(s);
    const p = gone.people.find((x) => x.active)!;
    Object.assign(p, { active: false, outOn: TODAY });
    const office: TableDef = {
      v: 1,
      row: { by: 'office' },
      cols: ['flow.out'],
      period: { k: 'today' },
      ends: ['total'],
    };
    const ask = (row: TableDef['row']) => {
      const r = runTable(gone, { ...office, row }, WHEN);
      if (!r.ok) throw new Error(r.error);
      return [r.rows[0].cells[0], r.ends[0].cells[0]];
    };
    expect(ask({ by: 'office' })).toEqual([1, 1]);
    const list = whoList(gone, office, 'total', 'flow.out', WHEN);
    expect(list.ok && list.rows.map((x) => x.pid)).toEqual([p.id]);
    // the column does not fit a table of groups: he is in no group
    expect(ask({ by: 'group', key: 'room' })).toEqual([null, null]);
  });
  it('the weapons add up', () => {
    const c = dayCells(['wp.with', 'wp.in', 'wp.out'], TODAY) as Record<string, number>;
    expect(c['wp.in'] + c['wp.out']).toBe(c['wp.with']);
    expect(c['wp.with']).toBeGreaterThan(0);
  });
  it('the leave kinds are disjoint parts of «Σε άδεια», the rest is another kind', () => {
    const kinds = catalogueOf(s)
      .filter((c) => c.id.startsWith('lk:'))
      .map((c) => c.id);
    for (const d of DAYS) {
      const c = dayCells(kinds, d) as Record<string, number>;
      const all = measured('st.LEAVE', d, true)!;
      const sum = kinds.reduce((t, id) => t + c[id], 0);
      expect(sum).toBeLessThanOrEqual(all);
      expect(sum).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('the columns of one soldier', () => {
  const def = (cols: string[]): TableDef => ({
    v: 1,
    row: { by: 'person' },
    cols,
    period: { k: 'month', ym: '2026-11' },
  });
  const rows = (cols: string[]) => {
    const r = runTable(s, def(cols), WHEN);
    if (!r.ok) throw new Error(r.error);
    return r.rows;
  };
  it('«Καθημερινές» and «ΣΚ και αργίες» make «Υπηρεσίες»; armed and unarmed are no more', () => {
    for (const r of rows(['pd.duty', 'pd.hol', 'pd.week', 'pd.arm', 'pd.unarm'])) {
      const [all, hol, week, arm, unarm] = r.cells as number[];
      expect([r.key, week + hol]).toEqual([r.key, all]);
      expect(arm + unarm).toBeLessThanOrEqual(all);
    }
  });
  it('a service column is the column of «Έλεγχος υπηρεσιών» for the same month', () => {
    const ps = catalogueOf(s).filter((c) => c.id.startsWith('ps:'));
    const days = daysIn('2026-11-01', '2026-11-30');
    const cells = dutyCheckCells(s, days).per;
    const got = rows(ps.map((c) => c.id));
    expect(got.length).toBeGreaterThan(10);
    for (const r of got) {
      const p = s.people.find((x) => x.id === r.pid)!;
      const row = checkRow(s, p, days, [], cells.get(p.id), new Map());
      for (const [i, c] of ps.entries()) {
        const k = c.id.slice(3);
        const want = k.startsWith('o:') ? row.own[k.slice(2)] || 0 : row.byKind[k as 'th'] || 0;
        expect([p.id, c.id, r.cells[i]]).toEqual([p.id, c.id, want]);
      }
    }
  });
  it('the exits of the period are the days he is in the day column', () => {
    const [from, to] = [addDays(TODAY, -8), TODAY];
    const per = runTable(
      s,
      { v: 1, row: { by: 'person' }, cols: ['pd.out', 'pd.dn'], period: { k: 'range', from, to } },
      WHEN,
    );
    if (!per.ok) throw new Error(per.error);
    const days = daysIn(from, to);
    const inSet = (id: string, pid: number) =>
      days.filter((d) => (metricOf(s, id)!.fn(vc(d)) as Set<string>).has('p' + pid)).length;
    for (const r of per.rows.slice(0, 12))
      expect([r.pid, ...r.cells]).toEqual([r.pid, inSet('out.out', r.pid!), inSet('out.dn', r.pid!)]);
    expect(per.rows.some((r) => (r.cells[0] as number) > 0)).toBe(true);
  });
  it('a fact says «έχει» or «δεν έχει», and a group counts who has it', () => {
    const r = runTable(
      s,
      { v: 1, row: { by: 'group', key: 'room' }, cols: ['has.phone'], period: { k: 'today' }, ends: ['total'] },
      WHEN,
    );
    if (!r.ok) throw new Error(r.error);
    expect(r.ends[0].cells[0]).toBe(strengthOn(s, TODAY).filter((p) => p.phone).length);
    for (const row of rows(['has.phone', 'has.iban'])) expect(['έχει', 'δεν έχει']).toContain(row.cells[0]);
  });
});

describe('days since the last exit', () => {
  it('is the last day he is in the exit set, with and without the automatic exit holders', () => {
    for (const autoOut of [undefined, { from: addDays(TODAY, -5) }]) {
      const st = { ...s, settings: { ...s.settings, autoOut } };
      const r = runTable(st, { v: 1, row: { by: 'person' }, cols: ['dt.out'], period: { k: 'today' } }, WHEN);
      if (!r.ok) throw new Error(r.error);
      const sets = daysIn(addDays(TODAY, -74), TODAY)
        .reverse()
        .map((d) => metricOf(st, 'out.outs')!.fn(vctx(st, d, strengthAt(st.rules, d, TODAY, WHEN.now), TODAY)));
      for (const row of r.rows) {
        const inOn = st.people.find((p) => p.id === row.pid)!.inOn;
        const at = sets.findIndex((x) => (x as Set<string>).has('p' + row.pid));
        const want = at < 0 || (inOn && addDays(TODAY, -at) < inOn) ? null : at;
        if (at >= 0) expect([row.pid, row.cells[0]]).toEqual([row.pid, want]);
      }
      expect(r.rows.some((x) => typeof x.cells[0] === 'number')).toBe(true);
    }
  });
});
