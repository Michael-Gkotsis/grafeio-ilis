// «Αναλύσεις», rows «Στρατιώτης»: the facts of the card and the counts of a period equal what the app's pages say.
import { beforeAll, describe, expect, it } from 'vitest';
import { catalogueOf, MAX_COLS, runTable, type TableDef } from '../src/core/tableview';
import { usedDays, yearFor } from '../src/core/leaves/balance';
import { leaveBlock } from '../src/renderer/widgets/person-sheet/model/leaveBlock';
import { colShown } from '../src/renderer/pages/tableview/model/shownCols';
import type { AppState } from '../src/shared/domain';
import { closing } from './support/closed-tables-world';
import { thingsWorld, TODAY, WHEN } from './support/tableview-things-world';

const FROM = '2026-12-01';
let s: AppState;
let pid: number;
let other: number;
const PRIVATE = ['1234567', '6900000001', '6900000002', 'syggenis@example.gr'];

// a slow CI machine needs more than the 10 s of a hook for this world
beforeAll(() => {
  const w = thingsWorld();
  const [a, b] = w.people.filter((p) => p.active && !p.cid);
  pid = a.id;
  other = b.id;
  s = {
    ...w,
    people: w.people.map((p) =>
      p.id === a.id
        ? {
            ...p,
            siCat: 'ΟΡΘΟΠΑΙΔΙΚΟ',
            came: 'ΚΕΤΘ',
            enlist: '2026-02-10',
            offDays: [0, 6],
            skips: [{ id: 'k1', from: '2026-12-10', to: '2026-12-22', why: 'ΓΥΨΟΣ', grp: true as const }],
            wtype: 'G3A3',
            rack: 'Ε6',
            wpos: 'Β',
            leaveBefore: { 't:HON': 3 },
            overOk: { why: 'ΔΚΤΗΣ' },
            asm: PRIVATE[0],
            momPhone: PRIVATE[1],
            dadPhone: PRIVATE[2],
            relEmail: PRIVATE[3],
            moves: [{ id: 'mvx', dir: 'out' as const, why: 'ΜΕΤΑΘΕΣΗ', where: 'ΕΒΡΟΣ', on: '2026-12-28', at: '08:00' }],
          }
        : p.id === b.id
          ? { ...p, asm: '', momPhone: '' }
          : p,
    ),
    caps: { ...w.caps, [b.id]: { none: 'ΙΑΤΡΟΣ' } },
    statuses: [
      ...w.statuses.filter((x) => x.pid !== a.id),
      { id: 'h1', pid: a.id, type: 'HON', from: '2026-12-03', to: '2026-12-04' },
      { id: 'pu1', pid: a.id, type: 'PUN', kind: 'Κράτηση', from: '2026-12-08', to: '2026-12-10' },
      { id: 'pu2', pid: a.id, type: 'PUN', kind: 'Επίπληξη', from: '2026-12-09', to: '2026-12-09' },
    ] as AppState['statuses'],
    requests: [
      { id: 'q1', pid: a.id, date: '2026-12-05', decision: 'ok' },
      { id: 'q2', pid: a.id, date: '2026-12-06', decision: 'no' },
    ] as AppState['requests'],
  };
}, 60_000);

const def = (cols: string[], more: Partial<TableDef> = {}): TableDef => ({
  v: 1,
  row: { by: 'person' },
  cols,
  period: { k: 'range', from: FROM, to: TODAY },
  ...more,
});

/** The cells of one man by column id. */
function cellsOf(id: number, cols: string[]) {
  const r = runTable(s, def(cols), WHEN);
  if (!r.ok) throw new Error(r.error);
  const row = r.rows.find((x) => x.key === String(id) || x.key === 'p' + id)!;
  expect(row, 'the row of ' + id).toBeTruthy();
  return Object.fromEntries(cols.map((c, i) => [c, row.cells[i]]));
}

describe('the facts of the card', () => {
  it('says what the card says', () => {
    expect(
      cellsOf(pid, [
        'f.sicat',
        'f.came',
        'f.enlist',
        'f.offdays',
        'f.skip',
        'f.skipwhy',
        'f.wtype',
        'f.rack',
        'f.wpos',
        'f.over',
        'f.outOn',
        'f.outHour',
        'f.outWhy',
        'f.outTo',
        'f.leaveset',
      ]),
    ).toEqual({
      'f.sicat': 'ΟΡΘΟΠΑΙΔΙΚΟ',
      'f.came': 'ΚΕΤΘ',
      'f.enlist': '2026-02-10',
      'f.offdays': 'Κυριακή, Σάββατο',
      'f.skip': '2026-12-22',
      'f.skipwhy': 'Χωρίς υπηρεσία ως 22/12: ΓΥΨΟΣ',
      'f.wtype': 'G3A3',
      'f.rack': 'Ε6',
      'f.wpos': 'Β',
      'f.over': 'Ναι',
      'f.outOn': '2026-12-28',
      'f.outHour': '08:00',
      'f.outWhy': 'ΜΕΤΑΘΕΣΗ',
      'f.outTo': 'ΕΒΡΟΣ',
      'f.leaveset': 'Θητεία',
    });
  });
  it('knows «Καμία υπηρεσία»', () => {
    expect(cellsOf(other, ['f.noduty'])['f.noduty']).toBe('Ναι');
    expect(cellsOf(pid, ['f.noduty'])['f.noduty']).toBeNull();
  });
  it('never shows a private value', () => {
    const cols = ['has.asm', 'has.momPhone', 'has.dadPhone', 'has.relEmail'];
    expect(Object.values(cellsOf(pid, cols))).toEqual(['έχει', 'έχει', 'έχει', 'έχει']);
    expect(cellsOf(other, cols)['has.asm']).toBe('δεν έχει');
    const ids = catalogueOf(s)
      .filter((c) => c.rows.includes('person'))
      .map((c) => c.id);
    for (let i = 0; i < ids.length; i += MAX_COLS) {
      const r = runTable(s, def(ids.slice(i, i + MAX_COLS)), WHEN);
      if (!r.ok) throw new Error(r.error);
      const all = JSON.stringify(r);
      for (const secret of PRIVATE) expect(all).not.toContain(secret);
    }
  });
});

describe('the counts of a period', () => {
  it('«πήρε συνολικά» equals the block «Άδειες» of the card', () => {
    const p = s.people.find((x) => x.id === pid)!;
    const rows = leaveBlock(s, p, TODAY).rows;
    const hon = rows.find((r) => r.key === 't:HON')!;
    const used = usedDays(s, p, 't:HON', TODAY, undefined, yearFor(s, p, 't:HON', TODAY));
    expect(used).toBe(5);
    expect(hon.text).toContain('5');
    expect(cellsOf(pid, ['lu:t:HON'])['lu:t:HON']).toBe(used);
  });
  it('counts penalties by kind; a reprimand has no days', () => {
    expect(cellsOf(pid, ['pn:ΚΡΑΤΗΣΗ', 'pnd:ΚΡΑΤΗΣΗ', 'pn:ΕΠΙΠΛΗΞΗ', 'pd.reqok', 'pd.req'])).toEqual({
      'pn:ΚΡΑΤΗΣΗ': 1,
      'pnd:ΚΡΑΤΗΣΗ': 3,
      'pn:ΕΠΙΠΛΗΞΗ': 1,
      'pd.reqok': 1,
      'pd.req': 2,
    });
    expect(catalogueOf(s).some((c) => c.id === 'pnd:ΕΠΙΠΛΗΞΗ' || c.id === 'pun:ΕΠΙΠΛΗΞΗ')).toBe(false);
  });
  it('the day column of a penalty kind counts the men of the day', () => {
    const r = runTable(
      s,
      { ...def(['pun:ΚΡΑΤΗΣΗ']), row: { by: 'day' }, period: { k: 'range', from: '2026-12-07', to: '2026-12-11' } },
      WHEN,
    );
    if (!r.ok) throw new Error(r.error);
    expect(r.rows.map((x) => x.cells[0])).toEqual([0, 1, 1, 1, 0]);
  });
  it('present, prevented and absent days are the numbers of the day table', () => {
    const period = { k: 'range' as const, from: FROM, to: TODAY };
    const ids = ['str.present', 'str.kol', 'str.away'];
    const days = runTable(s, { ...def(ids), row: { by: 'day' }, period }, WHEN);
    const men = runTable(s, def(['pd.present', 'pd.kol', 'pd.gone'], { period }), WHEN);
    if (!days.ok || !men.ok) throw new Error('not ok');
    const sum = (rows: { cells: unknown[] }[], i: number) => rows.reduce((t, r) => t + Number(r.cells[i] || 0), 0);
    // the office of the test has no man who came inside the period
    expect(s.people.filter((p) => p.active && p.inOn && p.inOn > FROM)).toEqual([]);
    expect(ids.map((_id, i) => sum(men.rows, i))).toEqual(ids.map((_id, i) => sum(days.rows, i)));
    expect(sum(men.rows, 2)).toBeGreaterThan(0);
  });

  it('the moves are the lines of the table «Κίνηση δύναμης»', () => {
    const period = { k: 'range' as const, from: FROM, to: TODAY };
    const men = runTable(s, def(['pd.moves'], { period }), WHEN);
    const lines = runTable(s, { ...def(['smove.from'], { period }), row: { by: 'thing', of: 'smove' } }, WHEN);
    if (!men.ok || !lines.ok) throw new Error('not ok');
    const total = men.rows.reduce((t, r) => t + Number(r.cells[0]), 0);
    // a line of a man who left before the reference day has no row in the table of the soldiers
    const names = new Set(men.rows.map((r) => r.label));
    expect(total).toBeGreaterThan(0);
    expect(total).toBe(lines.rows.filter((r) => names.has(r.label)).length);
  });

  it('a group adds up its men', () => {
    const cols = ['pn:ΚΡΑΤΗΣΗ', 'lu:t:HON', 'pd.reqok', 'pd.present'];
    const men = runTable(s, def(cols), WHEN);
    const groups = runTable(s, def(cols, { row: { by: 'group', key: 'rank' } }), WHEN);
    if (!men.ok || !groups.ok) throw new Error('not ok');
    const sum = (rows: { cells: unknown[] }[], i: number) => rows.reduce((t, r) => t + Number(r.cells[i] || 0), 0);
    expect(cols.map((_c, i) => sum(groups.rows, i))).toEqual(cols.map((_c, i) => sum(men.rows, i)));
  });
});

describe('closed functions', () => {
  it.each([
    ['records.pun', ['pn:ΚΡΑΤΗΣΗ', 'pnd:ΚΡΑΤΗΣΗ', 'pun:ΚΡΑΤΗΣΗ']],
    ['records.leave', ['lu:t:HON', 'f.over', 'f.resident', 'lv.bmonths']],
    ['records.req', ['pd.reqok']],
    ['records.kin', ['pd.moves']],
    ['guard', ['f.noduty', 'f.nocaps', 'f.skip', 'f.offdays', 'f.monthmax']],
    ['weapons', ['f.wtype', 'f.rack', 'f.wpos']],
    ['strength', ['pd.present', 'pd.kol', 'pd.gone']],
  ] as const)('%s hides its columns', (fn, ids) => {
    const st = { hide: closing(fn) };
    const cols = catalogueOf(s).filter((c) => (ids as readonly string[]).includes(c.id));
    expect(cols.map((c) => c.id).sort()).toEqual([...ids].sort());
    expect(cols.filter((c) => colShown(st, c))).toEqual([]);
    expect(cols.filter((c) => !colShown({ hide: [] }, c))).toEqual([]);
  });
});
