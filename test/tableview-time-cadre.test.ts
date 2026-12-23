// The duties of the cadre by day, week and month: the same numbers as the duty check of any period.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { beforeAll, describe, expect, it } from 'vitest';
import { bucketsOf, readDef, runTable, type CellV, type TableAnswer, type TableDef } from '../src/core/tableview';
import { bucketOf, tallyRows } from '../src/core/cadre/dutyTally';
import { cadreTally } from '../src/core/cadre/dutyTallyPeople';
import { runTableJob } from '../src/main/shared/db/tableRun';
import { Store } from '../src/main/db';
import type { AppState } from '../src/shared/domain';
import { thingDef, thingsWorld, TODAY, WHEN } from './support/tableview-things-world';

let s: AppState;
beforeAll(() => {
  s = thingsWorld();
});

const YM = TODAY.slice(0, 7);
const month = { k: 'range', from: YM + '-01', to: YM + '-28' } as const;
const def = (step: 'day' | 'week' | 'month', more: Partial<TableDef> = {}): TableDef =>
  thingDef('cadre', ['cadre.duties'], { period: month, split: { step, col: 'cadre.duties' }, ...more });

const run = (d: TableDef, state: AppState = s): TableAnswer => {
  const r = runTable(state, d, WHEN);
  if (!r.ok) throw new Error(r.error);
  return r;
};
const sum = (l: CellV[] = []) => l.reduce<number>((n, v) => n + Number(v ?? 0), 0);

describe('one month of duties per member', () => {
  it.each([
    ['day', 'd'],
    ['week', 'w'],
    ['month', 'm'],
  ] as const)('by %s equals the duty check of the cadre', (step, by) => {
    const a = run(def(step));
    const tally = tallyRows(cadreTally(s).people, month.from, month.to, by, TODAY);
    const heads = a.split!.heads;
    expect(heads.map((h) => h.key)).toEqual(bucketsOf(month.from, month.to, step).map((b) => b.key));
    const members = a.rows.filter((r) => r.kind === 'row');
    expect(members.length).toBeGreaterThan(0);
    for (const r of members) {
      const t = tally.find((x) => 'c:' + x.key === r.key)!;
      expect(a.split!.rows[r.key]).toEqual(heads.map((h) => t.cells[bucketOf(h.from, by)]?.n ?? 0));
      expect(r.cells[0]).toBe(t.total);
    }
    expect(sum(members.map((r) => r.cells[0]))).toBeGreaterThan(0);
  });

  it('adds the steps up in the closing lines and the group lines', () => {
    const a = run(def('week', { row: { by: 'thing', of: 'cadre', under: 'cadre.rank' }, ends: ['total'] }));
    const total = a.ends.find((e) => e.key === 'total')!;
    expect(sum(a.split!.ends.total)).toBe(total.cells[0]);
    const groups = a.rows.filter((r) => r.kind === 'group');
    expect(groups.length).toBeGreaterThan(0);
    for (const g of groups) expect(sum(a.split!.rows[g.key])).toBe(g.cells[0]);
  });

  it('gives the «Μόνο οι ομάδες» form the same steps', () => {
    const under = { by: 'thing', of: 'cadre', under: 'cadre.rank' } as const;
    const all = run(def('week', { row: under }));
    const fold = run(def('week', { row: { ...under, fold: true } }));
    for (const r of fold.rows) expect(fold.split!.rows[r.key]).toEqual(all.split!.rows[r.key]);
  });

  it('refuses a column that is a fact of the day, and the single records of other things', () => {
    const fact = runTable(s, def('week', { cols: ['cadre.isKol'], split: { step: 'week', col: 'cadre.isKol' } }), WHEN);
    expect(fact).toMatchObject({ ok: false, error: expect.stringContaining('δεν μετράει κάτι με τον χρόνο') });
    const seat = thingDef('seat', ['seat.empty'], { period: month, split: { step: 'week', col: 'seat.empty' } });
    expect(runTable(s, seat, WHEN)).toMatchObject({ ok: false });
  });

  it('splits the groups of seats by week', () => {
    const d = thingDef('seat', ['seat.off'], { period: month, split: { step: 'week', col: 'seat.off' } });
    const a = run({ ...d, row: { by: 'thing', of: 'seat', under: 'seat.service', fold: true } });
    expect(a.rows.length).toBeGreaterThan(0);
    for (const r of a.rows) expect(sum(a.split!.rows[r.key])).toBe(r.cells[0]);
  });

  it('keeps the split of a saved view', () => {
    const r = readDef(def('month'));
    expect(r.ok && r.def.split).toEqual({ step: 'month', col: 'cadre.duties' });
  });
});

describe('«Όλη η Μονάδα»', () => {
  it('joins the steps of the offices below', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ilh-tvcadre-'));
    const wasm = path.resolve('node_modules/sql.js/dist/sql-wasm.wasm');
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ilh-tvcadre-make-'));
    const st = new Store(tmp, wasm);
    await st.open();
    st.commit(s);
    st.flush();
    st.close();
    fs.mkdirSync(path.join(dir, 'orgs', 'a'), { recursive: true });
    fs.copyFileSync(path.join(tmp, 'ilh.db'), path.join(dir, 'orgs', 'a', 'ilh.db'));
    const env = {
      dir,
      wasm,
      children: [
        { id: 'a', level: 'company' as const, name: 'Λόχος Α', last: { at: TODAY + 'T08:00:00', file: 'a.gil' } },
      ],
    };
    const d = def('week', { ends: ['total'] });
    const joined = await runTableJob('ALL', env, s, d, WHEN);
    if (!joined.ok) throw new Error(joined.error);
    const own = run(d);
    const total = (a: TableAnswer) => a.split!.ends.total!.map((v) => Number(v));
    expect(total(joined)).toEqual(total(own));
    const members = (a: TableAnswer) => a.rows.filter((r) => r.kind === 'row');
    expect(members(joined).length).toBe(members(own).length);
    for (const r of members(joined)) expect(sum(joined.split!.rows[r.key])).toBe(r.cells[0]);
  });
});
