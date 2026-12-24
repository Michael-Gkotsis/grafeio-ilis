// «Αναλύσεις», what the filters do to the numbers: sets by day, rows and hidden rows with their closing lines and
// counts, the office mean, ratios, the lists behind a number and «Όλη η Μονάδα».
import fs from 'fs';
import os from 'os';
import path from 'path';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  colTexts,
  runTable,
  sayOf,
  whoList,
  type Cond,
  type TableAnswer,
  type TableDef,
} from '../src/core/tableview';
import { runTableJob, runWhoJob } from '../src/main/shared/db/tableRun';
import { writeSumsFile } from '../src/main/shared/facts/sums';
import { Store } from '../src/main/db';
import { benchState } from '../bench/state';
import type { AppState } from '../src/shared/domain';
import { fakeState } from './fixtures';
import { TODAY, WHEN, world } from './support/tableview-world';
import { sampleViews } from './support/sample-views';

let s: AppState;
beforeAll(() => {
  s = world();
});

const ask = (def: TableDef, state: AppState = s): TableAnswer => {
  const r = runTable(state, def, WHEN);
  if (!r.ok) throw new Error(r.error);
  return r;
};
const month = { k: 'month' } as const;
const ROOMS12: Cond[][] = [[{ f: 'f.room', op: 'is', v: ['1', '2'] }]];
const inRooms12 = (id: number) => [1, 2].includes(s.people.find((p) => p.id === id)!.room!);
const say = (def: TableDef, a: TableAnswer) => sayOf(def, a, colTexts(s)).map((l) => l.map((p) => p.t).join(''));
const lines = (a: TableAnswer) => a.rows.filter((r) => r.kind === 'row');

describe('a set condition is judged on the day of the number', () => {
  const days: TableDef = { v: 1, row: { by: 'day' }, cols: ['str.total', 'str.away', 'duty.empty'], period: month };
  it('a day counts only who passes that day; a plain number cannot be cut', () => {
    const r = ask({ ...days, who: [[{ f: 'str.away', op: 'yes' }]] });
    const free = ask(days);
    expect(r.rows.map((x) => x.cells[0])).toEqual(free.rows.map((x) => x.cells[1]));
    expect(r.rows.map((x) => x.cells[1])).toEqual(free.rows.map((x) => x.cells[1]));
    expect(r.rows.every((x) => x.cells[2] === null)).toBe(true);
    expect(r.uncut).toEqual(['duty.empty']);
    expect(r.todayNums).toBeUndefined();
    expect(say(days, ask(days)).length).toBeGreaterThan(0);
    expect(say({ ...days, who: [[{ f: 'str.away', op: 'yes' }]] }, r)).toEqual([]);
  });
  it('a man who left in the middle of the month still counts on the days he had a seat', () => {
    const men: TableDef = { v: 1, row: { by: 'day' }, cols: ['duty.men'], period: month };
    const seatDays = (id: number) =>
      Object.entries(s.guards).filter(
        ([d, g]) => d.startsWith('2026-12') && d < TODAY && Object.values(g).includes(id),
      );
    const gone = s.people.find((p) => seatDays(p.id).length > 0 && p.room != null)!;
    const t = {
      ...s,
      people: s.people.map((p) => (p.id === gone.id ? { ...p, active: false, outOn: '2026-12-14' } : p)),
    };
    const who: Cond[][] = [[{ f: 'f.room', op: 'is', v: [String(gone.room)] }]];
    const days = seatDays(gone.id).map(([d]) => d);
    const cell = (state: AppState, d: string) => ask({ ...men, who }, state).rows.find((x) => x.key === d)!.cells[0];
    const without = { ...t, people: t.people.filter((p) => p.id !== gone.id) };
    for (const d of days) expect((cell(t, d) as number) - (cell(without, d) as number)).toBe(1);
  });
});

describe('rows, hide and the closing lines', () => {
  const group: TableDef = {
    v: 1,
    row: { by: 'group', key: 'room' },
    cols: ['pd.men', 'pd.duty', 'pd.per'],
    period: month,
  };
  it('a group table: «Σύνολο» is the members of the rows that stay, also the ratio', () => {
    const def: TableDef = { ...group, rows: [[{ f: 'pd.men', op: 'min', v: 3 }]], hide: ['g:1', 'g:99'] };
    const all = ask(group);
    const r = ask(def);
    const want = lines(all).filter((x) => (x.cells[0] as number) >= 3 && x.key !== 'g:1');
    expect(lines(r).map((x) => x.key)).toEqual(want.map((x) => x.key));
    expect(r.ends[0].cells[0]).toBe(want.reduce((t, x) => t + (x.cells[0] as number), 0));
    expect(r.ends[0].cells[1]).toBe(want.reduce((t, x) => t + (x.cells[1] as number), 0));
    const [duties, doers] = r.ratios!['pd.per'];
    expect(r.ends[0].cells[2]).toBeCloseTo(duties / doers, 10);
    expect(duties).toBe(r.ends[0].cells[1]);
    const passed = lines(all).filter((x) => (x.cells[0] as number) >= 3).length;
    expect(r.shown).toEqual({ n: want.length, of: lines(all).length, hidden: passed - want.length });
    expect(say(def, r)).toEqual([`${passed} από ${lines(all).length} γραμμές περνούν τα φίλτρα`]);
    expect(say({ ...group, hide: ['g:1'] }, ask({ ...group, hide: ['g:1'] }))).toEqual([]);
  });
  it('a condition may use a column that is not shown', () => {
    const r = ask({ ...group, cols: ['pd.duty'], rows: [[{ f: 'pd.men', op: 'min', v: 3 }]] });
    expect(lines(r).every((x) => x.cells.length === 1)).toBe(true);
    expect(lines(r).length).toBeLessThan(lines(ask(group)).length + 1);
  });
  it('days: the closing lines fold the days that stay, still only up to today', () => {
    const days: TableDef = { v: 1, row: { by: 'day' }, cols: ['str.present'], period: month };
    const all = ask(days);
    const def: TableDef = { ...days, hide: ['2026-12-01', '2026-12-20'] };
    const r = ask(def);
    expect(r.rows.length).toBe(29);
    expect([r.endDays, r.ends[0].label]).toEqual([14, 'Μέσος όρος ως σήμερα (14 μέρες)']);
    expect(r.shown).toEqual({ n: 29, of: 31, hidden: 2 });
    const later = ask({ ...days, hide: all.rows.filter((x) => x.key <= TODAY).map((x) => x.key) });
    expect([later.endDays, later.ends[0].cells[0]]).toEqual([0, null]);
    const none = ask({ ...days, rows: [[{ f: 'str.present', op: 'max', v: 0 }]] });
    expect(say({ ...days, rows: [[{ f: 'str.present', op: 'max', v: 0 }]] }, none)).toEqual([
      '0 από 31 μέρες περνούν τα φίλτρα',
    ]);
  });
  it('people: a group line counts the persons that stay, an empty one goes, «Σύνολο» names how many', () => {
    const base: TableDef = { v: 1, row: { by: 'person', under: 'room' }, cols: ['pd.duty'], period: month };
    const all = ask(base);
    const first = lines(all)[0];
    const def: TableDef = { ...base, who: ROOMS12, hide: [first.key] };
    const r = ask(def);
    const men = lines(r);
    expect(men.every((x) => inRooms12(x.pid!))).toBe(true);
    const heads = r.rows.filter((x) => x.kind === 'group');
    expect(heads.map((x) => x.key).sort()).toEqual(['g:1', 'g:2']);
    expect(heads.reduce((t, x) => t + x.n!, 0)).toBe(men.length);
    expect(r.ends[0].cells[0]).toBe(men.reduce((t, x) => t + (x.cells[0] as number), 0));
    expect(r.ends[0].label).toBe(`Σύνολο ${men.length} στρατιωτών`);
    expect(r.shown).toEqual({ n: men.length, of: lines(all).length, hidden: 1 });
    expect(heads.find((x) => x.key === 'g:1')!.of).toBe(all.rows.find((x) => x.key === 'g:1')!.n);
    const one = ask({
      ...base,
      hide: lines(all)
        .slice(1)
        .map((x) => x.key),
    });
    expect([one.ends[0].label, one.rows.length]).toEqual(['Σύνολο 1 στρατιώτη', 2]);
    expect(say(def, r)).toEqual([`${men.length + 1} από ${lines(all).length} στρατιώτες περνούν τα φίλτρα`]);
  });
  it('the mean of «Διαφορά» stays the office mean', () => {
    const def: TableDef = { v: 1, row: { by: 'person' }, cols: ['pd.duty', 'pd.diff'], period: month };
    const all = ask(def);
    const r = ask({ ...def, who: ROOMS12 });
    expect(r.mean).toBe(all.mean);
    expect(r.ratios).toEqual(all.ratios);
    for (const row of lines(r)) expect(row.cells).toEqual(all.rows.find((x) => x.pid === row.pid)!.cells);
  });
});

describe('the list adds up with a filter and a hidden row', () => {
  it('in every column of every ready view', () => {
    let checked = 0;
    for (const v of sampleViews(true)) {
      const who: TableDef = { ...v.def, who: ROOMS12 };
      const first = lines(ask(who))[0];
      const def: TableDef = first ? { ...who, hide: [first.key] } : who;
      const r = ask(def);
      const total = r.ends.find((e) => e.key === 'total');
      const rows = [...r.rows.slice(0, 2), r.rows.at(-1)!, ...(total ? [{ key: 'total', cells: total.cells }] : [])];
      for (const row of rows.filter(Boolean))
        for (const [i, col] of def.cols.entries()) {
          const cell = row.cells[i];
          if (typeof cell !== 'number') continue;
          const w = whoList(s, def, row.key, col, WHEN);
          if (!w.ok) {
            expect([v.id, row.key, col, cell <= 0]).toEqual([v.id, row.key, col, true]);
            continue;
          }
          checked += 1;
          expect([v.id, row.key, col, w.n]).toEqual([v.id, row.key, col, cell]);
        }
    }
    expect(checked).toBeGreaterThan(80);
  });
  it('a number that cannot be split has no list', () => {
    const def: TableDef = { v: 1, row: { by: 'day' }, cols: ['duty.empty'], period: month, who: ROOMS12 };
    expect(whoList(s, def, TODAY, 'duty.empty', WHEN)).toEqual({
      ok: false,
      error: 'Αυτός ο αριθμός δεν χωρίζεται σε στρατιώτες',
    });
  });
});

describe('«Όλη η Μονάδα» with filters', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ilh-tv-filter-'));
  const WASM = path.resolve('node_modules/sql.js/dist/sql-wasm.wasm');
  const states = [24, 18].map((n) => benchState({ n, days: 30, fut: 0, end: TODAY }));
  const children = [
    { id: 'a', level: 'company' as const, name: 'Λόχος Α' },
    { id: 'b', level: 'company' as const, name: 'Λόχος Β' },
    { id: 'c', level: 'company' as const, name: 'Λόχος Γ', noApp: true as const },
  ];
  const env = { dir, wasm: WASM, children };
  const own = fakeState(3);

  beforeAll(async () => {
    for (const [i, id] of ['a', 'b'].entries()) {
      const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ilh-tv-filter-make-'));
      const st = new Store(tmp, WASM);
      await st.open();
      st.commit(states[i]);
      st.flush();
      st.close();
      fs.mkdirSync(path.join(dir, 'orgs', id), { recursive: true });
      fs.copyFileSync(path.join(tmp, 'ilh.db'), path.join(dir, 'orgs', id, 'ilh.db'));
    }
    writeSumsFile(dir, 'c', { v: 1, days: { [TODAY]: { total: 30, apo: 4, kol: 2, avail: 24, guardsN: 0 } } } as never);
  }, 60_000);

  const table = async (def: TableDef) => {
    const r = await runTableJob('ALL', env, own, def, WHEN);
    if (!r.ok) throw new Error(r.error);
    return r;
  };
  const list = async (def: TableDef, row: string, col: string) => {
    const r = await runWhoJob('ALL', env, own, def, row, col, WHEN);
    if (!r.ok) throw new Error(r.error);
    return r;
  };

  it('offices: hidden ones leave «Σύνολο», the office with no app has no soldiers under `who`', async () => {
    const def: TableDef = { v: 1, row: { by: 'office' }, cols: ['str.total', 'hk.total'], period: { k: 'today' } };
    const all = await table(def);
    const hid = await table({ ...def, hide: ['a'] });
    expect(hid.rows.map((x) => x.key)).toEqual(['b', 'c']);
    expect(hid.shown).toEqual({ n: 2, of: 3, hidden: 1 });
    expect(hid.ends[0].cells[1]).toBe((all.ends[0].cells[1] as number) - (all.rows[0].cells[1] as number));
    expect((await list({ ...def, hide: ['a'] }, 'total', 'str.total')).n).toBe(hid.ends[0].cells[0]);
    const who = await table({ ...def, who: [[{ f: 'f.room', op: 'yes' }]] });
    expect(who.rows[2].cells).toEqual([null, null]);
    expect(who.uncut).toEqual(['hk.total']);
    const bad = await runWhoJob('ALL', env, own, { ...def, who: ROOMS12 }, 'total', 'hk.total', WHEN);
    expect(bad).toEqual({ ok: false, error: 'Αυτός ο αριθμός δεν χωρίζεται σε στρατιώτες' });
    const cut = await table({ ...def, rows: [[{ f: 'str.free', op: 'min', v: 0 }]] });
    expect(cut.rows.map((x) => x.key)).toEqual(['a', 'b']);
    expect(cut.rows[0].cells.length).toBe(2);
  });
  it('the line of an office above soldiers with no group lines opens its soldiers', async () => {
    const def: TableDef = { v: 1, row: { by: 'person' }, cols: ['pd.duty'], period: month, who: ROOMS12 };
    const line = (await table(def)).rows.find((r) => r.key === 'a/g:')!;
    expect((await list(def, 'a/g:', 'pd.duty')).n).toBe(line.cells[0]);
  });
  it('days: `rows` judge the joined number, `hide` drops after the join', async () => {
    const def: TableDef = { v: 1, row: { by: 'day' }, cols: ['str.present'], period: month };
    const bad = await runTableJob('ALL', env, own, { ...def, rows: [[{ f: 'f.rank', op: 'min', v: 1 }]] }, WHEN);
    expect(bad).toMatchObject({ ok: false });
    const all = await table(def);
    const top = Math.max(...all.rows.map((x) => x.cells[0] as number));
    const r = await table({ ...def, rows: [[{ f: 'str.total', op: 'min', v: 0 }]], hide: ['2026-12-01'] });
    expect(r.rows.map((x) => x.cells)).toEqual(all.rows.slice(1).map((x) => x.cells));
    expect(r.shown).toEqual({ n: 30, of: 31, hidden: 1 });
    const most = await table({ ...def, rows: [[{ f: 'str.present', op: 'min', v: top }]] });
    expect(most.rows.every((x) => x.cells[0] === top)).toBe(true);
    expect((await list({ ...def, who: ROOMS12 }, TODAY, 'str.present')).n).toBe(
      (await table({ ...def, who: ROOMS12 })).rows.find((x) => x.key === TODAY)!.cells[0],
    );
  });
  it('soldiers and groups: each office gets its own hidden keys, the counts are summed', async () => {
    const def: TableDef = { v: 1, row: { by: 'person' }, cols: ['pd.duty'], period: month };
    const all = await table(def);
    const key = lines(all).find((x) => x.key.startsWith('a/'))!.key;
    const r = await table({ ...def, hide: [key], who: [[{ f: 'f.room', op: 'yes' }]] });
    expect(lines(r).map((x) => x.key)).not.toContain(key);
    expect(r.shown).toEqual({ n: lines(r).length, of: lines(all).length, hidden: r.shown!.hidden });
    expect(r.ends[0].label).toBe(`Σύνολο ${lines(r).length} στρατιωτών`);
    expect((await list({ ...def, hide: [key] }, 'total', 'pd.duty')).n).toBe(
      (await table({ ...def, hide: [key] })).ends[0].cells[0],
    );
    const group: TableDef = { v: 1, row: { by: 'group', key: 'room' }, cols: ['pd.duty'], period: month };
    const g = await table(group);
    const h = await table({ ...group, hide: [g.rows[0].key] });
    expect(h.rows.length).toBe(g.rows.length - 1);
    expect(h.shown).toEqual({ n: h.rows.length, of: g.rows.length, hidden: 1 });
    expect((await list({ ...group, hide: [g.rows[0].key] }, 'total', 'pd.duty')).n).toBe(h.ends[0].cells[0]);
  });
});
