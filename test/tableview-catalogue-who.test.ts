// «Ποιοι είναι» of the added columns: every list adds up to the number of its cell, and no private value is in it.
import { beforeAll, describe, expect, it } from 'vitest';
import { catalogueOf, runTable, whoList, type ColDef, type TableDef, type TRow } from '../src/core/tableview';
import type { AppState } from '../src/shared/domain';
import { addDays } from '../src/core/lib/dates';
import { SECRETS, TODAY, WHEN, world } from './support/tableview-world';

/** One record of every kind that a column counts, around today, one man each. */
const KINDS: [string, string | undefined][] = [
  ...['ΕΙΔΙΚΗ', 'ΑΜΔ', 'ΥΕΘΑ', 'ΤΑΠ', 'Κανονική'].map((k): [string, string] => ['LEAVE', k]),
  ...['HON', 'SICK', 'AGN', 'LIP', 'ADK', 'NOS', 'STEP', 'EA', 'EARV', 'EY', 'EO', 'PUN'].map(
    (t): [string, undefined] => [t, undefined],
  ),
  ['APS', 'ΣΧΟΛΕΙΟ'],
  ['APS', undefined],
  ['DN', undefined],
  ['KOL', undefined],
];

function busy(w: AppState): AppState {
  const extra = KINDS.map(([type, kind], i) => ({
    id: 'x' + i,
    pid: 20 + i,
    type,
    kind,
    from: addDays(TODAY, -2),
    to: addDays(TODAY, 1),
    ...(type === 'KOL' ? { minus: true } : {}),
  }));
  const requests = (['ok', 'no', undefined] as const).map((decision, i) => ({
    id: 'r' + i,
    pid: 2 + i,
    date: TODAY,
    text: 'Αίτηση',
    ...(decision ? { decision } : {}),
  }));
  const weaponLog = [
    { id: 'w1', pid: 1, weapon: '1', reason: 'ΒΟΛΗ', outDay: TODAY, outTime: '08:00' },
    { id: 'w2', pid: 2, weapon: '2', reason: 'ΕΠΙΣΚΕΥΗ', outDay: addDays(TODAY, -3), outTime: '08:00' },
  ];
  const WEAPONS: Record<number, [string, string]> = { 12: ['5', 'M4'], 13: ['5', 'M16A2'], 14: ['6', 'G3A4'] };
  return {
    ...w,
    settings: { ...w.settings, blocks: w.settings.blocks!.map((b) => (b.id === 'th' ? { ...b, armed: true } : b)) },
    dutyLog: { ...w.dutyLog, [addDays(TODAY, -3)]: [{ pid: 1, kind: 'th', x: 'u', l: 'Φρουρά · Μονάδα' }] },
    statuses: [...w.statuses, ...extra],
    requests: [...w.requests, ...requests],
    weaponLog: [...w.weaponLog, ...weaponLog],
    people: w.people.map((p) => {
      if (p.id === 9) return { ...p, active: false, outOn: addDays(TODAY, -1) };
      if (p.id === 10) return { ...p, inOn: addDays(TODAY, -1) };
      const gun = WEAPONS[p.id];
      if (gun) return { ...p, weapon: gun[0], wtype: gun[1], si: p.id === 12 ? 'Ι2' : 'Ι3 ΜΕ ΟΠΛΟ' };
      return p.id === 11 ? { ...p, asm: '' } : p;
    }),
  } as AppState;
}

let s: AppState;
beforeAll(() => {
  const w = world();
  // border unit (ΤΑΠ), a fact of every kind, an own field and soldiers without some of the private values
  s = {
    ...w,
    settings: { ...w.settings, border: { from: '2026-01-01' }, autoOut: { from: '2026-01-01' } },
    ownFields: [
      { id: 'f1', desk: 'main', name: 'Μέγεθος μπότας', kind: 'text', who: 'p', vals: { 'p:1': '43' } },
      { id: 'f2', desk: 'main', name: 'Έχει δίπλωμα', kind: 'yes', who: 'p', vals: { 'p:2': '1' } },
    ],
    people: w.people.map((p) => (p.id % 3 === 0 ? { ...p, phone: '', iban: '' } : p)),
  } as AppState;
  s = busy(s);
});

/** Columns of a set that says no list: a plain number. */
const listable = (c: ColDef): boolean => (c.day ? c.val === 'set' : !!c.agg && c.val === 'num' && c.total === 'count');

const ask = (def: TableDef) => {
  const r = runTable(s, def, WHEN);
  if (!r.ok) throw new Error(r.error);
  return r;
};

/** Some rows to press: the first ones with a number, and the closing «Σύνολο». */
const pressed = (rows: TRow[], at: number): TRow[] =>
  rows.filter((r) => typeof r.cells[at] === 'number' && (r.cells[at] as number) > 0).slice(0, 4);

const checkColumns = (def: (id: string) => TableDef, cols: ColDef[]): number => {
  let lists = 0;
  for (const c of cols) {
    const d = def(c.id);
    const r = ask(d);
    for (const row of pressed(r.rows, 0)) {
      const w = whoList(s, d, row.key, c.id, WHEN);
      if (!w.ok) throw new Error(c.id + ' ' + row.key + ': ' + w.error);
      expect([c.id, row.key, w.n]).toEqual([c.id, row.key, row.cells[0]]);
      for (const x of SECRETS) expect(JSON.stringify(w)).not.toContain(x);
      lists += 1;
    }
  }
  return lists;
};

describe('every list adds up', () => {
  it('for every day set column', () => {
    const cols = catalogueOf(s).filter((c) => c.day && listable(c));
    const day =
      (from: string, to: string) =>
      (id: string): TableDef => ({
        v: 1,
        row: { by: 'day' },
        cols: [id],
        period: { k: 'range', from, to },
      });
    expect(checkColumns(day(addDays(TODAY, -20), TODAY), cols)).toBeGreaterThan(60);
  });
  it('for every counted column of the soldiers, over a month and over a long period', () => {
    const cols = catalogueOf(s).filter((c) => !c.day && listable(c));
    expect(cols.length).toBeGreaterThan(30);
    const person =
      (from: string) =>
      (id: string): TableDef => ({
        v: 1,
        row: { by: 'person' },
        cols: [id],
        period: { k: 'range', from, to: TODAY },
        sort: { col: id, dir: 'down' },
      });
    expect(checkColumns(person(addDays(TODAY, -30)), cols)).toBeGreaterThan(60);
    expect(checkColumns(person(addDays(TODAY, -74)), cols)).toBeGreaterThan(60);
  });
});

describe('private values', () => {
  it('are in no cell, group, option or list of any column', () => {
    const ids = catalogueOf(s).map((c) => c.id);
    const defs: TableDef[] = [
      { v: 1, row: { by: 'person' }, cols: ids, period: { k: 'today' } },
      { v: 1, row: { by: 'group', key: 'room' }, cols: ids, period: { k: 'today' } },
    ];
    for (const d of defs) {
      const seen = JSON.stringify(ask(d));
      for (const x of SECRETS) expect(seen).not.toContain(x);
    }
    const d = defs[0];
    const first = ask(d).rows.slice(0, 3);
    for (const row of first)
      for (const col of ids) {
        const w = whoList(s, d, row.key, col, WHEN);
        for (const x of SECRETS) expect(JSON.stringify(w)).not.toContain(x);
      }
  });
});
