// Weeks and split columns in «Όλη η Μονάδα»: the offices are added day by day, then folded.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { beforeAll, describe, expect, it } from 'vitest';
import { runTable, type TableAnswer, type TableDef } from '../src/core/tableview';
import { runTableJob } from '../src/main/shared/db/tableRun';
import { writeSumsFile } from '../src/main/shared/facts/sums';
import { Store } from '../src/main/db';
import { benchState } from '../bench/state';
import { fakeState } from './fixtures';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ilh-tvtime-'));
const WASM = path.resolve('node_modules/sql.js/dist/sql-wasm.wasm');
const TODAY = '2026-12-10';
const WHEN = { today: TODAY, now: 600 };
const states = [24, 18].map((n) => benchState({ n, days: 30, fut: 0, end: TODAY }));
const env = {
  dir,
  wasm: WASM,
  children: [
    { id: 'a', level: 'company' as const, name: 'Λόχος Α', last: { at: '2026-12-09T08:00:00', file: 'a.gil' } },
    { id: 'b', level: 'company' as const, name: 'Λόχος Β', last: { at: '2026-12-09T08:00:00', file: 'b.gil' } },
    {
      id: 'c',
      level: 'company' as const,
      name: 'Λόχος Γ',
      noApp: true as const,
      last: { at: '2026-12-08T08:00:00', file: 'c.xlsx' },
    },
  ],
};
const own = fakeState(3);

beforeAll(async () => {
  for (const [i, id] of ['a', 'b'].entries()) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ilh-tvtime-make-'));
    const st = new Store(tmp, WASM);
    await st.open();
    st.commit(states[i]);
    st.flush();
    st.close();
    fs.mkdirSync(path.join(dir, 'orgs', id), { recursive: true });
    fs.copyFileSync(path.join(tmp, 'ilh.db'), path.join(dir, 'orgs', id, 'ilh.db'));
  }
  const day = { total: 30, apo: 4, kol: 2, avail: 24, guardsN: 0 };
  writeSumsFile(dir, 'c', { v: 1, days: { '2026-12-01': day, [TODAY]: { ...day, total: 40 } } } as never);
}, 60_000);

const all = async (def: TableDef): Promise<TableAnswer> => {
  const r = await runTableJob('ALL', env, own, def, WHEN);
  if (!r.ok) throw new Error(r.error);
  return r;
};
const alone = (i: number, def: TableDef): TableAnswer => {
  const r = runTable(states[i], def, WHEN);
  if (!r.ok) throw new Error(r.error);
  return r;
};

describe('«Όλη η Μονάδα»', () => {
  const month = { k: 'month' } as const;

  it('folds weeks from the sums of the days of the offices', async () => {
    const def: TableDef = { v: 1, row: { by: 'day' }, cols: ['str.present', 'duty.men'], period: month };
    const days = await all(def);
    const weeks = await all({ ...def, row: { by: 'day', step: 'week' } });
    const first = days.rows.filter((r) => r.key <= '2026-12-06');
    const present = first.map((r) => r.cells[0] as number);
    expect(weeks.rows[0].cells[0]).toBe(Math.round((present.reduce((a, b) => a + b) / present.length) * 10) / 10);
    expect(weeks.rows[0].cells[1]).toBe(first.reduce((a, r) => a + (r.cells[1] as number), 0));
  });

  it('splits offices into weeks, with the mean of the days an office with no app sent', async () => {
    const def: TableDef = {
      v: 1,
      row: { by: 'office' },
      cols: ['hk.total'],
      period: month,
      split: { step: 'week', col: 'hk.total' },
      ends: ['total'],
    };
    const r = await all(def);
    expect(r.split!.heads).toHaveLength(5);
    // 30 on the 1st and 40 on the 10th: the week of each takes its own day, the number of the period both
    expect(r.split!.rows.c.slice(0, 2)).toEqual([30, 40]);
    expect(r.split!.rows.c[2]).toBeNull();
    expect(r.rows.find((x) => x.key === 'c')!.cells[0]).toBe(35);
    const one = alone(0, def);
    expect(r.split!.rows.a).toEqual(one.split!.rows.office);
    const total = r.split!.ends.total![0] as number;
    expect(total).toBeCloseTo(
      ['a', 'b', 'c'].reduce((n, id) => n + (r.split!.rows[id][0] as number), 0),
      0,
    );
  });

  it('splits rooms of every office and keeps a hidden line out', async () => {
    const def: TableDef = {
      v: 1,
      row: { by: 'group', key: 'room' },
      cols: ['str.present'],
      period: month,
      split: { step: 'week', col: 'str.present' },
    };
    const r = await all(def);
    const hid = await all({ ...def, hide: [r.rows.find((x) => x.kind === 'row')!.key] });
    expect(Object.keys(hid.split!.rows).length).toBe(Object.keys(r.split!.rows).length - 1);
  });

  it('splits a line with offices below it into the steps of its whole subtree', async () => {
    const tree = { ...env, children: env.children.map((c, i) => (i ? { ...c, up: 'a' } : c)) };
    const def: TableDef = {
      v: 1,
      row: { by: 'office' },
      cols: ['duty.men'],
      period: month,
      split: { step: 'week', col: 'duty.men' },
      ends: ['total'],
    };
    const each = [0, 1].map((i) => alone(i, def).split!.rows.office as number[]);
    const both = each[0].map((n, i) => n + each[1][i]);
    const r = await runTableJob('ALL', tree, own, def, WHEN);
    if (!r.ok) throw new Error(r.error);
    expect(r.split!.rows.a.slice(0, 2)).toEqual(both.slice(0, 2));
    expect(r.split!.rows['only:a']).toEqual(each[0]);
    expect(r.split!.rows.b).toEqual(each[1]);
    expect(r.split!.ends.total!.slice(0, 2)).toEqual(both.slice(0, 2));

    // «Λόχος Α · όλο»: the office alone is a line of the first level and can be hidden
    const rooted = await runTableJob('sub:a', tree, own, { ...def, hide: ['only:a'] }, WHEN);
    if (!rooted.ok) throw new Error(rooted.error);
    expect(Object.keys(rooted.split!.rows)).toEqual(['b', 'c']);
    expect(rooted.split!.ends.total!.slice(0, 2)).toEqual(each[1].slice(0, 2));
  });
});
