// «Αναλύσεις»: the tables of cadre, statuses, seats, weapons, moves, exits and vehicles.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  fitsRow,
  mergeAnswers,
  mergeWho,
  officeDef,
  readDef,
  runTable,
  sayOf,
  START_COLS,
  thingCols,
  THINGS,
  whoList,
  type TableAnswer,
  type TableDef,
  type ThingKey,
} from '../src/core/tableview';
import { cadreCheckTotal } from '../src/core/cadre/checkRoster';
import { cadreSeats } from '../src/core/duty/indexes';
import { medRecord, live } from '../src/core/people/kinds';
import { postsOn } from '../src/core/duty/posts';
import { weaponInfo, weaponsOut } from '../src/core/weapons/weaponInfo';
import { addDays } from '../src/core/lib/dates';
import { cadreDay, countOf } from '../src/renderer/pages/strength/model/cadreStrength';
import type { AppState } from '../src/shared/domain';
import { thingDef, thingsWorld, TODAY, WHEN } from './support/tableview-things-world';

let s: AppState;
// a slow CI machine needs more than the 10 s of a hook for this world
beforeAll(() => {
  s = thingsWorld();
}, 60_000);

const KINDS = Object.keys(THINGS) as ThingKey[];

const run = (def: TableDef, state: AppState = s): TableAnswer => {
  const r = runTable(state, def, WHEN);
  if (!r.ok) throw new Error(r.error);
  return r;
};
const items = (a: TableAnswer) => a.rows.filter((r) => r.kind === 'row');
const sumOf = (a: TableAnswer, i: number) => items(a).reduce((t, r) => t + Number(r.cells[i] ?? 0), 0);
const totalOf = (a: TableAnswer, i: number) => a.ends.find((e) => e.key === 'total')?.cells[i];
/** A period of one day. */
const on = (day: string): Partial<TableDef> => ({ period: { k: 'range', from: day, to: day } });
const DAYS = [TODAY, addDays(TODAY, -3), addDays(TODAY, 2)];

describe('the numbers of the other screens', () => {
  it.each(DAYS)('cadre of %s equals «Δύναμη › Στελέχη»', (day) => {
    const a = run(thingDef('cadre', ['cadre.isPresent', 'cadre.isKol', 'cadre.isAway'], on(day)));
    const n = countOf(cadreDay(s, day).members);
    expect(n.total).toBeGreaterThan(0);
    expect([items(a).length, sumOf(a, 0), sumOf(a, 1), sumOf(a, 2)]).toEqual([n.total, n.present, n.kol, n.away]);
    expect(a.ends.find((e) => e.key === 'total')?.cells).toEqual([n.present, n.kol, n.away]);
  });

  it('cadre duties of a whole month equal cadreCheckTotal', () => {
    for (const [ym, last] of [
      ['2026-11', '2026-11-30'],
      ['2026-12', '2026-12-31'],
    ]) {
      const a = run(thingDef('cadre', ['cadre.duties'], { period: { k: 'range', from: ym + '-01', to: last } }));
      const want = new Map((s.cadreList || []).map((c) => ['c:' + c.id, cadreCheckTotal(s, c, ym)]));
      expect(items(a).length).toBeGreaterThan(0);
      for (const r of items(a)) expect([ym, r.key, r.cells[0]]).toEqual([ym, r.key, want.get(r.key)]);
      expect(sumOf(a, 0)).toBeGreaterThan(0);
    }
  });

  it('weapons out now equal weaponsOut', () => {
    const a = run(thingDef('weapon', ['wpn.out']));
    const info = weaponInfo(s, TODAY, '09:41');
    const out = weaponsOut([...s.people, ...cadreSeats(s)], info).length;
    expect(totalOf(a, 0)).toBe(out);
    expect(out).toBeGreaterThan(0);
    // another day has no «now»
    const past = run(thingDef('weapon', ['wpn.out'], on(addDays(TODAY, -5))));
    expect(items(past).every((r) => r.cells[0] === null)).toBe(true);
  });

  it.each(DAYS)('empty seats of %s equal the column of the table of days', (day) => {
    const a = run(thingDef('seat', ['seat.empty'], on(day)));
    const days = run({ v: 1, row: { by: 'day' }, cols: ['duty.empty'], period: { k: 'range', from: day, to: day } });
    expect(items(a).length).toBe(postsOn(s.settings, day).length);
    expect(totalOf(a, 0)).toBe(days.rows[0].cells[0]);
  });

  it.each(DAYS)('exits of %s equal «Εξοδούχοι»', (day) => {
    const a = run(thingDef('out', ['out.kind'], on(day)));
    const days = run({ v: 1, row: { by: 'day' }, cols: ['out.outs'], period: { k: 'range', from: day, to: day } });
    expect(items(a).length).toBe(days.rows[0].cells[0]);
  });

  it.each(DAYS)('medical records in force on %s are those of «Ιατρικά»', (day) => {
    const a = run(thingDef('status', ['status.kind'], on(day)));
    const active = new Set(s.people.map((p) => p.id));
    const want = live(s).filter(
      (x) => active.has(x.pid) && medRecord(x, s.settings.lists) && x.from <= day && (x.open || x.to >= day),
    );
    const got = items(a).filter((r) => ['Ιατρικό', 'Άλλη απουσία'].includes(String(r.cells[0])));
    expect(want.length).toBeGreaterThan(0);
    expect(got.map((r) => r.key).sort()).toEqual(want.map((x) => 's:' + x.id).sort());
  });
});

describe('the headings of statuses and weapons', () => {
  it('are not alike', () => {
    const cols = [...thingCols(s, 'status'), ...thingCols(s, 'weapon')];
    const name = (id: string) => cols.find((c) => c.id === id)?.name;
    expect(['status.kind', 'status.type', 'status.why', 'wpn.state'].map(name)).toEqual([
      'Ομάδα',
      'Κατάσταση',
      'Λόγος',
      'Κατάσταση όπλου',
    ]);
  });
});

describe('the first column of «Ποιοι είναι»', () => {
  it('is the thing («Όπλο», «Στέλεχος»), and «Θέση» for the empty seats', () => {
    const headOf = (k: ThingKey) => {
      // the first column that counts records and has some
      for (const c of thingCols(s, k).filter((x) => x.total === 'count')) {
        const def = thingDef(k, [c.id], on(DAYS[0]));
        const w = whoList(s, def, 'total', c.id, WHEN);
        if (w.ok && w.rows.length) return w.heads[0];
      }
      return 'none';
    };
    expect([headOf('weapon'), headOf('cadre')]).toEqual(['Όπλο', 'Στέλεχος']);
    const days: TableDef = {
      v: 1,
      row: { by: 'day' },
      cols: ['duty.empty'],
      period: { k: 'range', from: DAYS[0], to: DAYS[0] },
    };
    const w = whoList(s, days, DAYS[0], 'duty.empty', WHEN);
    expect(w.ok && w.heads).toEqual(['Θέση']);
  });
});

describe('every thing', () => {
  const month = { k: 'range' as const, from: '2026-12-01', to: '2026-12-31' };
  const of = (k: ThingKey, more: Partial<TableDef> = {}) => thingDef(k, START_COLS[k], { period: month, ...more });

  it.each(KINDS)('%s: start columns fit, records have unique and stable keys', (k) => {
    const cols = thingCols(s, k);
    for (const id of START_COLS[k]) {
      const c = cols.find((x) => x.id === id);
      expect(c && fitsRow(c, { by: 'thing', of: k })).toBe(true);
    }
    const a = run(of(k));
    expect(items(a).length).toBeGreaterThan(0);
    const keys = items(a).map((r) => r.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(items(run(of(k))).map((r) => r.key)).toEqual(keys);
    expect(sayOf(of(k), a, cols)).toEqual([]);
  });

  it.each(KINDS)('%s: group lines add up, fold keeps only them, hidden rows leave', (k) => {
    const under = thingCols(s, k).find((c) => c.split && items(run(of(k, { cols: [c.id] }))).length);
    expect(under).toBeDefined();
    const flat = run(of(k));
    const row = { by: 'thing' as const, of: k, under: under!.id };
    const grouped = run(of(k, { row }));
    const heads = grouped.rows.filter((r) => r.kind === 'group');
    expect(heads.length).toBeGreaterThan(0);
    expect(heads.reduce((t, r) => t + (r.n ?? 0), 0)).toBe(items(flat).length);
    expect(items(grouped).length).toBe(items(flat).length);
    const fold = run(of(k, { row: { ...row, fold: true } }));
    expect(fold.rows.map((r) => [r.key, r.n])).toEqual(heads.map((r) => [r.key, r.n]));
    expect(fold.ends.map((e) => e.cells)).toEqual(grouped.ends.map((e) => e.cells));
    // one record hidden by hand
    const key = items(flat)[0].key;
    const less = run(of(k, { hide: [key] }));
    expect(items(less).map((r) => r.key)).toEqual(
      items(flat)
        .map((r) => r.key)
        .filter((x) => x !== key),
    );
    expect(less.shown).toEqual({ n: items(flat).length - 1, of: items(flat).length, hidden: 1 });
    // one group line hidden
    const gone = run(of(k, { row: { ...row, fold: true }, hide: [fold.rows[0].key] }));
    expect(gone.rows.length).toBe(fold.rows.length - 1);
  });

  it('filters judge the record; «ή» of «και»', () => {
    const all = items(run(of('seat')));
    const empty = items(run(of('seat', { who: [[{ f: 'seat.empty', op: 'yes' }]] })));
    const full = items(run(of('seat', { who: [[{ f: 'seat.empty', op: 'no' }]] })));
    expect(empty.length + full.length).toBe(all.length);
    const both = of('seat', { who: [[{ f: 'seat.empty', op: 'yes' }], [{ f: 'seat.empty', op: 'no' }]] });
    expect(items(run(both)).length).toBe(all.length);
    const service = String(items(run(of('seat', { cols: ['seat.service'] })))[0].cells[0]);
    const is = run(of('seat', { cols: ['seat.service'], who: [[{ f: 'seat.service', op: 'is', v: [service] }]] }));
    expect(items(is).every((r) => r.cells[0] === service)).toBe(true);
    const days = run(of('seat', { cols: ['seat.day'], who: [[{ f: 'seat.day', op: 'min', v: '2026-12-20' }]] }));
    expect(items(days).every((r) => String(r.cells[0]) >= '2026-12-20')).toBe(true);
    const km = run(of('vehicle', { cols: ['veh.km'], who: [[{ f: 'veh.km', op: 'min', v: 15000 }]] }));
    expect(items(km).every((r) => Number(r.cells[0]) >= 15000)).toBe(true);
    expect(items(km).length).toBeGreaterThan(0);
  });

  it('sorts by a column, then by another', () => {
    // biome-ignore lint/suspicious/noThenProperty: `then` is the second sort of a table
    const a = run(of('seat', { sort: { col: 'seat.service', dir: 'up' }, then: { col: 'seat.day', dir: 'down' } }));
    const got = items(a).map((r) => [String(r.cells[1]), String(r.cells[0])]);
    const want = [...got].sort((x, y) => x[0].localeCompare(y[0], 'el') || y[1].localeCompare(x[1]));
    expect(got).toEqual(want);
  });

  it('a number opens its days, a group line and «Σύνολο» open their records', () => {
    const def = of('cadre', { row: { by: 'thing', of: 'cadre', under: 'cadre.rank' }, cols: ['cadre.duties'] });
    const a = run(def);
    const one = items(a).find((r) => Number(r.cells[0]) > 0)!;
    const who = whoList(s, def, one.key, 'cadre.duties', WHEN);
    expect(who.ok && who.n).toBe(one.cells[0]);
    const head = a.rows.find((r) => r.kind === 'group' && Number(r.cells[0]) > 0)!;
    const group = whoList(s, def, head.key, 'cadre.duties', WHEN);
    expect(group.ok && group.n).toBe(head.cells[0]);
    const total = whoList(s, def, 'total', 'cadre.duties', WHEN);
    expect(total.ok && total.n).toBe(totalOf(a, 0));
    expect(whoList(s, def, one.key, 'cadre.rank', WHEN).ok).toBe(false);
  });

  it.each(KINDS)('%s: an office with none of them gives an empty table', (k) => {
    const bare: AppState = {
      ...s,
      people: [],
      cadreList: [],
      statuses: [],
      requests: [],
      assets: [],
      weaponLog: [],
      weaponPlans: [],
      assetLog: [],
      guards: {},
      roomPlans: [],
      notes: [],
    };
    const a = runTable(bare, of(k), WHEN);
    expect(a.ok).toBe(true);
    if (a.ok && k !== 'seat') expect(items(a)).toEqual([]);
  });

  it('a column of another thing or of the soldiers is a Greek error', () => {
    for (const cols of [['cadre.rank'], ['str.total'], ['f.room'], ['nothing.here']]) {
      const r = runTable(s, thingDef('weapon', cols), WHEN);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error).toMatch(/[Α-Ω]/);
    }
    const who = runTable(s, thingDef('weapon', ['wpn.type'], { who: [[{ f: 'f.room', op: 'is', v: ['1'] }]] }), WHEN);
    expect(who.ok).toBe(false);
    const soldiers = runTable(s, { v: 1, row: { by: 'person' }, cols: ['wpn.type'], period: { k: 'today' } }, WHEN);
    expect(soldiers.ok).toBe(false);
  });

  it('readDef keeps a thing table and refuses a broken one', () => {
    const def = of('cadre', { row: { by: 'thing', of: 'cadre', under: 'cadre.rank', fold: true } });
    const r = readDef(JSON.parse(JSON.stringify(def)));
    expect(r.ok && r.def.row).toEqual(def.row);
    const bad = (row: unknown) => readDef({ ...def, row }).ok;
    expect(bad({ by: 'thing', of: 'nothing' })).toBe(false);
    expect(bad({ by: 'thing', of: 'cadre', fold: true })).toBe(false);
    expect(bad({ by: 'thing', of: 'cadre', under: 'cadre.rank', fold: 'yes' })).toBe(false);
  });

  it('«Σύνολο» says how many records, with no filter too, also over offices and «Μόνο οι ομάδες»', () => {
    const label = (x: { ends: { key: string; label: string }[] }) => x.ends.find((e) => e.key === 'total')?.label;
    const flat = run(of('weapon'));
    const n = items(flat).length;
    expect(label(flat)).toBe('Σύνολο ' + n + ' όπλα');
    const def = of('weapon', { row: { by: 'thing', of: 'weapon', under: 'wpn.type', fold: true } });
    expect(label(run(def))).toBe('Σύνολο ' + n + ' όπλα');
    for (const d of [of('weapon'), def]) {
      const parts = ['Α', 'Β'].map((id) => ({ id, name: id, day: TODAY, answer: run(officeDef(d, id)) }));
      const m = mergeAnswers(d, thingCols(s, 'weapon'), parts, { from: TODAY, to: TODAY, ref: TODAY });
      expect(label(m)).toBe('Σύνολο ' + 2 * n + ' όπλα');
    }
  });

  it('a weapon move carries the card of who took the weapon', () => {
    const rows = items(run(of('wmove')));
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.pid !== undefined || r.cid !== undefined)).toBe(true);
  });

  it('two offices join, each row with its office', () => {
    const def = of('vehicle');
    const parts = ['Α', 'Β'].map((id) => ({
      id,
      name: 'Γραφείο ' + id,
      day: TODAY,
      answer: run(officeDef(def, id)),
    }));
    const one = items(parts[0].answer).length;
    const m = mergeAnswers(def, thingCols(s, 'vehicle'), parts, { from: TODAY, to: TODAY, ref: TODAY });
    expect(m.ok).toBe(true);
    if (!m.ok) return;
    expect(items(m).length).toBe(2 * one);
    expect(m.rows.filter((r) => r.kind === 'group').map((r) => r.label)).toEqual(['Γραφείο Α', 'Γραφείο Β']);
    expect(new Set(items(m).map((r) => r.key)).size).toBe(2 * one);
    const whos = ['Α', 'Β'].flatMap((id) => {
      const w = whoList(s, officeDef(def, id), 'total', 'veh.km', WHEN);
      return w.ok ? [{ name: id, who: w }] : [];
    });
    expect(mergeWho(whos)?.ok ?? true).toBe(true);
  });
});
