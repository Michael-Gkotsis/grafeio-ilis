// «Αναλύσεις» and the θάλαμοι: the three tables and the columns say the numbers of the screen «Θάλαμοι».
import { beforeAll, describe, expect, it } from 'vitest';
import {
  catalogueOf,
  mergeAnswers,
  officeDef,
  readDef,
  runTable,
  whoList,
  type TableAnswer,
  type TableDef,
  type ThingKey,
} from '../src/core/tableview';
import { canBeAbsent, colTexts, withAbsent } from '../src/core/tableview/catalogue';
import { viewDef } from '../src/core/tableview/savedView';
import { thingCols } from '../src/core/tableview/things/catalogue';
import { coverageOf, noBedList, noLockerList } from '../src/core/rooms/coverage';
import { tonightCount } from '../src/core/rooms/tonight';
import { coverTable as screenTable } from '../src/renderer/pages/rooms/model/cover';
import type { AppState } from '../src/shared/domain';
import { thingDef, thingsWorld, TODAY, WHEN } from './support/tableview-things-world';

let s: AppState;
beforeAll(() => {
  s = thingsWorld();
});

const run = (def: TableDef, state: AppState = s): TableAnswer => {
  const r = runTable(state, def, WHEN);
  if (!r.ok) throw new Error(r.error);
  return r;
};
const items = (a: TableAnswer) => a.rows.filter((r) => r.kind === 'row');
const total = (a: TableAnswer) => a.ends.find((e) => e.key === 'total')!;
const day: Partial<TableDef> = { row: { by: 'day' }, period: { k: 'range', from: TODAY, to: TODAY } };
const soldiers = (refs: string[]) => refs.filter((r) => r.startsWith('p:')).length;

const ROOM = ['beds', 'taken', 'free', 'off', 'hold', 'cover', 'nobed', 'lockers', 'used', 'shared', 'nolocker'];
const roomDef = (more: Partial<TableDef> = {}) =>
  thingDef(
    'room',
    [...ROOM, 'tonight'].map((id) => 'rm.' + id),
    more,
  );

describe('«Θάλαμος»', () => {
  it('every number of a row and of «Σύνολο» is that of «Κάλυψη»', () => {
    const a = run(roomDef());
    const cover = coverageOf(s);
    const night = tonightCount(s, TODAY);
    const percent = (n: { taken: number; beds: number; off: number }) => (n.taken * 100) / (n.beds - n.off);
    for (const r of cover.rows.filter((x) => x.plan)) {
      const row = items(a).find((x) => x.key === r.plan)!;
      expect(row.label).toBe(r.name);
      expect(row.cells).toEqual([
        r.beds,
        r.taken,
        r.free,
        r.off,
        r.hold,
        percent(r),
        r.noBed,
        r.lockers,
        r.lockersTaken,
        r.shared,
        r.noLocker,
        night[r.plan!].in,
      ]);
    }
    const t = cover.total.all;
    const got = total(a).cells;
    expect(got.slice(0, 11)).toEqual([
      t.beds,
      t.taken,
      t.free,
      t.off,
      t.hold,
      percent(t),
      t.noBed,
      t.lockers,
      t.lockersTaken,
      t.shared,
      t.noLocker,
    ]);
    // «Χωρίς θάλαμο» is not one more θάλαμος
    expect(total(a).label).toBe('Σύνολο ' + cover.rows.length + ' θάλαμοι');
    expect(a.ratios?.['rm.cover']).toEqual([t.taken * 100, t.beds - t.off]);
  });

  it('«Χωρίς θάλαμο» is the line of the screen', () => {
    const a = run(roomDef());
    const rest = screenTable(s, TODAY)
      .sections.flatMap((x) => x.lines)
      .filter((l) => l.rest);
    const row = items(a).find((r) => r.key === 'none');
    expect(!!row).toBe(rest.length > 0);
    if (row) {
      expect(row.cells[6]).toBe(rest.reduce((n, l) => n + l.noBed, 0));
      expect(row.cells[10]).toBe(rest.reduce((n, l) => n + l.noLocker, 0));
    }
  });

  it('a percentage of a group is made from the sums', () => {
    const a = run(roomDef({ row: { by: 'thing', of: 'room', under: 'rm.kind' } }));
    const group = a.rows.find((r) => r.kind === 'group' && r.label === 'Στρατιώτες')!;
    const t = coverageOf(s).total.s;
    expect(group.cells[5]).toBe((t.taken * 100) / (t.beds - t.off));
  });
});

describe('«Κρεβάτι» and «Φοριαμός»', () => {
  it('the beds by state add up to «Κάλυψη»', () => {
    const a = run(thingDef('bed', ['bed.state', 'bed.tonight', 'bed.who', 'bed.locker']));
    const t = coverageOf(s).total.all;
    const count = (word: string) => items(a).filter((r) => r.cells[0] === word).length;
    expect(items(a)).toHaveLength(t.beds);
    expect([count('Πιασμένο'), count('Ελεύθερο'), count('Χαλασμένο'), count('Κρατημένο')]).toEqual([
      t.taken,
      t.free,
      t.off,
      t.hold,
    ]);
    const night = Object.values(tonightCount(s, TODAY)).reduce((n, x) => n + x.in, 0);
    expect(total(a).cells[1]).toBe(night);
    const taken = items(a).find((r) => r.cells[0] === 'Πιασμένο')!;
    expect(taken.cells[2]).toBeTruthy();
    expect(taken.label).toMatch(/^\d+[ΑΜΚ]? · /);
    expect(taken.pid ?? taken.cid).toBeDefined();
  });

  it('the doors add up to «Κάλυψη»', () => {
    const a = run(thingDef('locker', ['lk.state', 'lk.count', 'lk.cadre', 'lk.who']));
    const t = coverageOf(s).total.all;
    expect(items(a).filter((r) => r.cells[0] !== 'Χαλασμένος')).toHaveLength(t.lockers);
    expect(items(a).filter((r) => Number(r.cells[1]) > 0)).toHaveLength(t.lockersTaken);
    expect(items(a).filter((r) => Number(r.cells[1]) > 1)).toHaveLength(t.shared);
    expect(Number(total(a).cells[2])).toBeGreaterThan(0);
  });
});

describe('the columns', () => {
  const PLAN = ['plan.bed', 'plan.nobed', 'plan.nolocker', 'plan.shared'];

  it('soldiers, cadre and days say the numbers of the screen', () => {
    const men = run({ v: 1, row: { by: 'person' }, cols: ['f.bed', 'f.locker'], period: { k: 'today' } });
    expect(items(men).filter((r) => r.cells[0] !== null)).toHaveLength(soldiersInBeds());
    const counts = run({ v: 1, cols: PLAN, ...day } as TableDef).rows[0].cells;
    expect(counts.slice(0, 3)).toEqual([soldiersInBeds(), soldiers(noBedList(s)), soldiers(noLockerList(s))]);
    const cadre = run(thingDef('cadre', ['cadre.bed', 'cadre.locker', 'cadre.livesIn']));
    expect(items(cadre).filter((r) => r.cells[0] !== null)).toHaveLength(2);
  });

  function soldiersInBeds() {
    return coverageOf(s).total.s.taken - cadreInSoldierRooms();
  }
  function cadreInSoldierRooms() {
    return (s.roomPlans ?? [])
      .filter((p) => p.kind === 's')
      .flatMap((p) => p.items.filter((i) => i.k !== 'lock1').flatMap((i) => i.slots ?? []))
      .filter((slot) => slot.who?.some((w) => w.startsWith('c:'))).length;
  }

  it('groups by θάλαμος add up, «Ποιοι είναι» lists the men, another day has no number', () => {
    const def: TableDef = { v: 1, row: { by: 'group', key: 'room' }, cols: ['plan.nobed'], period: { k: 'today' } };
    const a = run(def);
    expect(Number(total(a).cells[0])).toBe(soldiers(noBedList(s)));
    const who = whoList(s, def, 'total', 'plan.nobed', WHEN);
    expect(who.ok && who.n).toBe(total(a).cells[0]);
    const past = run({
      v: 1,
      ...day,
      cols: ['plan.bed'],
      period: { k: 'range', from: '2026-12-01', to: '2026-12-01' },
    } as TableDef);
    expect(past.rows[0].cells).toEqual([null]);
    const pastCadre = run({
      v: 1,
      ...day,
      count: 'cadre',
      cols: ['plan.bed'],
      period: { k: 'range', from: '2026-12-01', to: '2026-12-01' },
    } as TableDef);
    expect(pastCadre.rows[0].cells).toEqual([null]);
  });

  it('«Μετράνε» cadre and all', () => {
    const of = (count: 'cadre' | 'all') => run({ v: 1, ...day, count, cols: PLAN } as TableDef).rows[0].cells;
    const cadreIn = (list: string[]) => list.filter((r) => r.startsWith('c:')).length;
    expect(of('cadre').slice(0, 3)).toEqual([2, cadreIn(noBedList(s)), cadreIn(noLockerList(s))]);
    expect(of('all')[1]).toBe(noBedList(s).length);
  });

  it('a unit with no κάτοψη has none of them', () => {
    const bare: AppState = { ...s, roomPlans: [] };
    const ids = catalogueOf(bare).map((c) => c.id);
    expect(ids.filter((id) => /^(plan\.|f\.(bed|locker)$)/.test(id))).toEqual([]);
    expect(thingCols(bare, 'cadre').some((c) => c.id === 'cadre.bed')).toBe(false);
    for (const of of ['room', 'bed', 'locker'] as ThingKey[]) expect(items(run(thingDef(of, []), bare))).toEqual([]);
    expect(catalogueOf(s).some((c) => c.id === 'plan.bed')).toBe(true);
  });

  it('a version that does not know the lines leaves a saved view out with words, never throws', () => {
    const def = thingDef('bed', ['bed.who']);
    expect(readDef(def).ok).toBe(true);
    const unknown = { ...def, row: { by: 'thing', of: 'desk' } };
    expect(readDef(unknown)).toEqual({ ok: false, error: 'Οι γραμμές του πίνακα δεν διαβάζονται' });
    const view = { id: 'v', name: 'Χ', def: unknown, at: TODAY, share: 'mine' };
    expect(() => viewDef(view as never)).not.toThrow();
  });
});

describe('«Όλη η Μονάδα»', () => {
  const office = (id: string, name: string, state: AppState, def: TableDef) => ({
    id,
    name,
    day: TODAY,
    answer: run(officeDef(def, id), state),
  });
  const join = (def: TableDef) => {
    const bare: AppState = { ...s, roomPlans: [] };
    const wanted = colTexts(s);
    const states = [s, s, withAbsent(bare, wanted)];
    const offices = states.map((x, i) => office('o' + i, 'Λόχος ' + i, x, def));
    return mergeAnswers(def, colTexts(s).concat(thingCols(s, 'room'), thingCols(s, 'cadre')), offices, {
      from: TODAY,
      to: TODAY,
      ref: TODAY,
    });
  };

  it('two offices with the same θάλαμος numbers keep their rows apart and add; one has no κάτοψη', () => {
    const def = roomDef({ period: { k: 'today' } });
    const a = join(def);
    const one = run(def);
    expect(items(a)).toHaveLength(2 * items(one).length);
    expect(new Set(items(a).map((r) => r.key)).size).toBe(items(a).length);
    expect(total(a).cells[0]).toBe(2 * Number(total(one).cells[0]));
    expect(total(a).cells[5]).toBe(total(one).cells[5]);
  });

  it('the soldier counts add, and the office with no κάτοψη has none', () => {
    expect(canBeAbsent({ id: 'plan.bed' })).toBe(true);
    const def: TableDef = { v: 1, row: { by: 'office' }, cols: ['plan.nobed'], period: { k: 'today' } };
    const a = join(def);
    const one = soldiers(noBedList(s));
    expect(items(a).map((r) => r.cells[0])).toEqual([one, one, null]);
    expect(total(a).cells[0]).toBe(2 * one);
  });
});
