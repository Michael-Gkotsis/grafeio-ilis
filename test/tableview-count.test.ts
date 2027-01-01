// «Αναλύσεις»: a table that counts the cadre, or soldiers and cadre (`TableDef.count`).
import { beforeAll, describe, expect, it } from 'vitest';
import { cadreDay, countOf } from '../src/core/cadre/cadreDay';
import { cadrePageOf } from '../src/core/cadre/cadrePage';
import { dutyIndex } from '../src/core/cadre/dutyCount';
import { hkaiClassify } from '../src/core/duty/hkaiCount';
import { addDays } from '../src/core/lib/dates';
import {
  catalogueOf,
  colTexts,
  mergeAnswers,
  readDef,
  runTable,
  type TableAnswer,
  type TableDef,
  whoList,
} from '../src/core/tableview';
import { countError, fitsCount } from '../src/core/tableview/count';
import { paperGrid } from '../src/core/tableview/paper';
import { outSheet } from '../src/renderer/pages/tableview/model/out';
import { setCount } from '../src/renderer/pages/tableview/model/countEdit';
import { setRow, setWho } from '../src/renderer/pages/tableview/model/edit';
import { gridOf } from '../src/renderer/pages/tableview/model/grid';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { TODAY, WHEN, world } from './support/tableview-world';

const COLS = [
  'str.total',
  'str.present',
  'str.kol',
  'str.away',
  'str.inside',
  'duty.men',
  'cat.abs',
  'cat.med',
  'st.APS',
  'st.PUN',
  'st.NOS',
  'st.EY',
  'st.SICK',
];
const DAYS = [addDays(TODAY, -9), TODAY, addDays(TODAY, 1), addDays(TODAY, 4)];
const RANKS = ['ΙΛΧΟΣ', 'ΛΧΙΑΣ', 'ΛΧΙΑΣ', 'ΛΧΙΑΣ', 'ΑΛΧΙΑΣ', 'ΛΧΙΑΣ', 'ΛΧΙΑΣ', 'ΛΧΙΑΣ', 'ΛΧΙΑΣ'];
const KINDS = ['ka', 'nos', 'yp', 'ey', 'tim', 'allh', 'an'];

/** The made-up office with nine cadre: one for each kind of absence, one on a duty of the schedule, one plain. */
function office(): AppState {
  let s = world(40, 40);
  let n = 0;
  const run = (c: Command) => {
    s = apply(s, c, { today: TODAY, newId: () => 'k' + ++n }).state;
  };
  s = { ...s, cadreList: [], cadreAbs: [], cadreDuties: [] };
  RANKS.map((rank, i) =>
    run({ t: 'saveCadre', cadre: { rank, hk: i ? 'Λοχίες' : 'Ίλαρχοι', last: 'ΣΤΕΛ' + i, first: 'ΔΟΚΙΜΗ' } }),
  );
  KINDS.map((kind, i) =>
    run({ t: 'addCadreAbs', abs: { cid: s.cadreList[i].id, kind, from: TODAY, to: addDays(TODAY, 1) } }),
  );
  return {
    ...s,
    settings: {
      ...s.settings,
      cadreDuty: {
        groups: [{ id: 'g1', name: 'Ομάδα', services: [{ id: 'sv1', name: 'ΑΥ', short: 'ΑΥ', perDay: 1 }] }],
      } as never,
    },
    cadreDuties: [{ id: 'cd1', date: TODAY, svc: 'sv1', cid: s.cadreList[7].id }],
  };
}

let s: AppState;
beforeAll(() => {
  s = office();
});

const table = (def: Partial<TableDef>, state: AppState = s): TableAnswer => {
  const r = runTable(
    state,
    { v: 1, row: { by: 'office' }, cols: COLS, period: { k: 'today' }, ...def } as TableDef,
    WHEN,
  );
  if (!r.ok) throw new Error(r.error);
  return r;
};
const dayRow = (d: string, count?: TableDef['count'], cols = COLS) =>
  table({ row: { by: 'day' }, cols, period: { k: 'range', from: d, to: d }, ...(count ? { count } : {}) }).rows[0]
    .cells;

/** The cadre of a day by their ΗΚΑΙ column, the way «Δύναμη › Στελέχη» reads them. */
function expected(d: string): Record<string, number> {
  const who = hkaiClassify(s, d).who.filter((w) => w.c);
  const day = countOf(cadreDay(s, d).members);
  const at = (col: string) => who.filter((w) => w.col === col).length;
  return {
    'str.total': day.total,
    'str.present': day.present,
    'str.kol': day.kol,
    'str.away': day.away,
    'str.inside': day.present + day.kol,
    'duty.men': who.filter((w) => dutyIndex(s).get(w.c!.id)?.get(d)).length,
    'cat.abs': who.filter((w) => w.col && cadrePageOf(w.col) === 'leave').length,
    'cat.med': at('ey'),
    'st.APS': at('allh'),
    'st.PUN': at('tim'),
    'st.NOS': at('nos'),
    'st.EY': at('ey'),
    'st.SICK': at('an'),
  };
}

describe('τα στελέχη ενός πίνακα = «Δύναμη › Στελέχη»', () => {
  it('each column with a rule, on some days', () => {
    for (const d of DAYS) expect(dayRow(d, 'cadre')).toEqual(COLS.map((c) => expected(d)[c]));
    expect(expected(TODAY)['st.APS']).toBeGreaterThan(0);
    expect(expected(TODAY)['duty.men']).toBeGreaterThan(0);
  });
  it('`all` = soldiers + cadre; without `count` the answer is the soldiers', () => {
    for (const d of DAYS) {
      const own = dayRow(d) as number[];
      const cadre = dayRow(d, 'cadre') as number[];
      expect(dayRow(d, 'all')).toEqual(own.map((n, i) => n + cadre[i]));
    }
    const plain = table({});
    expect(table({ count: undefined })).toEqual(plain);
    expect(table({ count: 'all' }).rows[0].n).toBe(plain.rows[0].n! + RANKS.length);
    expect(table({ row: { by: 'day' }, count: 'all' }).todayNums).toBeUndefined();
  });
  it('columns with no cadre data are refused, and so are filters and soldier rows', () => {
    expect(
      colTexts(s)
        .filter((c) => c.cadre)
        .map((c) => c.id)
        .sort(),
      // and one column for each penalty kind of the unit (their numbers: test/tableview-facts-cadre.test.ts)
    ).toEqual([...COLS, 'pun:ΚΡΑΤΗΣΗ', 'pun:ΠΕΡΙΟΡΙΣΜΟΣ', 'pun:ΣΤΕΡΗΣΗ ΕΞΟΔΟΥ', 'pun:ΦΥΛΑΚΙΣΗ'].sort());
    const ask = (def: Partial<TableDef>) =>
      runTable(
        s,
        { v: 1, row: { by: 'office' }, cols: ['str.total'], period: { k: 'today' }, count: 'all', ...def } as TableDef,
        WHEN,
      );
    expect(ask({ cols: ['str.free'] })).toEqual({ ok: false, error: 'Η στήλη «Ελεύθεροι» δεν μετρά στελέχη' });
    expect(ask({ who: [[{ f: 'str.present', op: 'yes' }]] })).toMatchObject({
      ok: false,
      error: expect.stringContaining('φίλτρα'),
    });
    expect(ask({ row: { by: 'person' } })).toMatchObject({ ok: false });
    expect(countError({ row: { by: 'day' }, count: 'all' }, [{ name: 'Χ', cadre: true }])).toBeNull();
    expect(fitsCount({}, undefined)).toBe(true);
    expect(fitsCount({}, 'all')).toBe(false);
  });
});

describe('γραμμές', () => {
  it('by rank the cadre go in their own ranks', () => {
    const r = table({ row: { by: 'group', key: 'rank' }, cols: ['str.total'], count: 'cadre' });
    expect(r.rows.map((x) => [x.label, x.cells[0]]).sort()).toEqual(
      [
        ['ΑΛΧΙΑΣ', 1],
        ['ΙΛΧΟΣ', 1],
        ['ΛΧΙΑΣ', 7],
      ].sort(),
    );
  });
  it('by every other key they are one line «Στελέχη» after the groups', () => {
    const def = { row: { by: 'group', key: 'room' } as const, cols: ['str.total'] };
    const own = table(def);
    const all = table({ ...def, count: 'all' });
    expect(all.rows.slice(0, -1)).toEqual(own.rows);
    expect(all.rows.at(-1)).toMatchObject({ key: 'g:$cadre', label: 'Στελέχη', cells: [9] });
    expect(all.ends.find((e) => e.key === 'total')?.cells[0]).toBe(
      (own.ends.find((e) => e.key === 'total')!.cells[0] as number) + 9,
    );
  });
  it('weeks, a split of time and a comparison of periods follow', () => {
    const period = { k: 'range', from: TODAY, to: addDays(TODAY, 6) } as const;
    const week = (count?: 'cadre' | 'all') =>
      table({ row: { by: 'day', step: 'week' }, cols: ['str.total'], period, ...(count ? { count } : {}) }).rows.map(
        (r) => r.cells[0] as number,
      );
    expect(week('all')).toEqual(week().map((n) => n + 9));
    const split = table({
      row: { by: 'group', key: 'rank' },
      cols: ['str.total'],
      period,
      count: 'cadre',
      split: { step: 'day', col: 'str.total' },
    });
    expect(split.split).toBeDefined();
    const cmp = table({
      cols: ['str.total'],
      count: 'cadre',
      turned: true,
      cmp: {
        by: 'period',
        list: [
          { k: 'back', n: 0 },
          { k: 'back', n: 1 },
        ],
      },
    });
    expect(cmp.rows.map((r) => r.cells[0])).toEqual([9, 9]);
  });
  it('percentages and own columns are made of the same people', () => {
    const r = table({ cols: ['str.total', 'st.APS'], count: 'cadre', pct: { 'st.APS': { show: 'pct', of: 'row' } } });
    expect(r.pct?.['st.APS']).toBeDefined();
    const own = table({
      cols: ['own:a'],
      count: 'cadre',
      own: [
        { id: 'own:a', name: 'Χ', kind: 'free', f: { t: 'col', id: 'str.present' }, show: 'num', dec: 0, end: 'sum' },
      ],
    });
    expect(own.rows[0].cells[0]).toBe(expected(TODAY)['str.present']);
  });
});

describe('«Ποιοι είναι»', () => {
  const def = (cols: string[], count: 'cadre' | 'all'): TableDef => ({
    v: 1,
    row: { by: 'office' },
    cols,
    period: { k: 'today' },
    count,
  });
  it('the line «Στελέχη» of a table of groups has its list', () => {
    const rooms: TableDef = { ...def(['str.total'], 'all'), row: { by: 'group', key: 'room' } };
    const r = whoList(s, rooms, 'g:$cadre', 'str.total', WHEN);
    expect(r.ok && [r.n, r.rows.every((x) => x.cid)]).toEqual([9, true]);
  });
  it('lists the cadre with rank and reason, and they open their card (cid)', () => {
    for (const id of COLS) {
      const r = whoList(s, def([id], 'cadre'), 'office', id, WHEN);
      if (!r.ok) throw new Error(r.error);
      expect([id, r.rows.length, r.n]).toEqual([id, expected(TODAY)[id], expected(TODAY)[id]]);
      expect(r.rows.every((x) => x.cid && !x.pid)).toBe(true);
    }
    const aps = whoList(s, def(['st.APS'], 'cadre'), 'office', 'st.APS', WHEN);
    expect(aps.ok && aps.rows[0].name).toContain('ΣΤΕΛ5');
    expect(aps.ok && aps.rows[0].cells[1]).toContain('Απόσπαση');
  });
  it('with `all` the soldiers come first', () => {
    const r = whoList(s, def(['str.total'], 'all'), 'office', 'str.total', WHEN);
    if (!r.ok) throw new Error(r.error);
    expect(r.rows.length).toBe(r.n);
    expect(r.rows.filter((x) => x.cid)).toHaveLength(9);
    expect(r.rows[0].pid).toBeDefined();
  });
});

describe('a unit that keeps only numbers of cadre', () => {
  const nameless = (): AppState => ({
    ...s,
    cadreList: [],
    cadreAbs: [],
    cadreDuties: [],
    settings: { ...s.settings, cadre: { Λοχίες: 4 } },
  });
  it('the total is known, every other number is «—»', () => {
    const n = nameless();
    const own = table({ cols: ['str.total', 'str.present'] }, n).rows[0].cells;
    const all = table({ cols: ['str.total', 'str.present'], count: 'all' }, n).rows[0].cells;
    expect(all).toEqual([(own[0] as number) + 4, null]);
    const days = table({ row: { by: 'day' }, cols: ['str.total', 'st.APS'], count: 'cadre' }, n).rows[0].cells;
    expect(days).toEqual([4, null]);
    const rooms = table(
      { row: { by: 'group', key: 'room' }, cols: ['str.total', 'str.present'], count: 'all' },
      n,
    ).rows;
    expect(rooms[0].cells[1]).not.toBeNull();
    expect(rooms.at(-1)).toMatchObject({ label: 'Στελέχη', cells: [4, null] });
  });
});

describe('many offices, stored views, texts', () => {
  it('the join of offices adds them as usual', () => {
    const def: TableDef = {
      v: 1,
      row: { by: 'group', key: 'room' },
      cols: ['str.total'],
      period: { k: 'today' },
      count: 'all',
      ends: ['total'],
    };
    const answer = table(def);
    const parts = ['a', 'b'].map((id) => ({ id, name: 'Λόχος ' + id, day: null, answer }));
    const r = mergeAnswers(def, colTexts(s), parts, { from: TODAY, to: TODAY, ref: TODAY });
    expect(r.rows.filter((x) => x.label.endsWith('Στελέχη'))).toHaveLength(2);
    expect(r.ends[0].cells[0]).toBe(2 * (answer.ends[0].cells[0] as number));
  });
  it('readDef keeps only the two values, and only on rows of days, groups and offices', () => {
    const base = { v: 1, row: { by: 'day' }, cols: ['str.total'], period: { k: 'today' } };
    const read = (x: object) => {
      const r = readDef({ ...base, ...x });
      return r.ok ? r.def.count : 'bad';
    };
    expect([read({}), read({ count: 'all' }), read({ count: 'cadre' }), read({ count: 'x' })]).toEqual([
      undefined,
      'all',
      'cadre',
      undefined,
    ]);
    expect(read({ count: 'all', row: { by: 'person' } })).toBeUndefined();
  });
  it('the lines under the title say who is counted; a form fills the cadre too', () => {
    const def: TableDef = { v: 1, row: { by: 'office' }, cols: ['str.total'], period: { k: 'today' }, count: 'all' };
    const answer = table(def);
    const cols = catalogueOf(s).filter((c) => def.cols.includes(c.id));
    const grid = gridOf(def, answer, cols);
    const moment = { today: TODAY, now: WHEN.now };
    const sheet = outSheet({ title: 'Τ', state: s, def, answer, grid, cols, moment }, true);
    expect(sheet.notes).toContain('Μετράνε: στρατιώτες και στελέχη');
    expect(sheet.meanings![0][3]).toBe('');
    const paper = (d: TableDef) => paperGrid(s, d, WHEN).rows[0];
    expect(paper(def)).not.toEqual(paper({ ...def, count: undefined }));
  });
  it('setCount drops the columns that cannot count the cadre, and keeps one', () => {
    const def: TableDef = {
      v: 1,
      row: { by: 'day' },
      cols: ['str.present', 'str.free'],
      period: { k: 'today' },
      sort: { col: 'str.free', dir: 'up' },
    };
    const all = setCount(s, def, 'all');
    expect(all).toMatchObject({ count: 'all', cols: ['str.present'] });
    expect(all.sort).toBeUndefined();
    expect(setCount(s, { ...def, cols: ['str.free'] }, 'cadre').cols.length).toBeGreaterThan(0);
    expect(setCount(s, all, undefined).count).toBeUndefined();
    expect(setCount(s, { ...def, row: { by: 'person' } }, 'all').count).toBeUndefined();
    expect(setRow(s, all, { by: 'person' }).count).toBeUndefined();
    expect(setRow(s, all, { by: 'office' }).count).toBe('all');
    expect(setWho(all, [[{ f: 'str.present', op: 'yes' }]]).count).toBeUndefined();
  });
});
