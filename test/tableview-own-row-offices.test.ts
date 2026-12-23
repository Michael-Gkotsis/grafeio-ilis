// «Αναλύσεις», own rows in «Όλη η Μονάδα»: made once on the joined answer, for rows of offices, days, groups,
// soldiers and a thing, and the list behind a sum.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { OwnRow, TableDef, Term } from '../src/core/tableview';
import { runTableJob, runWhoJob } from '../src/main/shared/db/tableRun';
import { writeSumsFile } from '../src/main/shared/facts/sums';
import { Store } from '../src/main/db';
import { benchState } from '../bench/state';
import { fakeState } from './fixtures';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ilh-ownrow-'));
const WASM = path.resolve('node_modules/sql.js/dist/sql-wasm.wasm');
const TODAY = '2026-12-10';
const WHEN = { today: TODAY, now: 600 };
const children = [
  { id: 'a', level: 'company' as const, name: 'Λόχος Α' },
  { id: 'b', level: 'company' as const, name: 'Λόχος Β' },
  { id: 'c', level: 'company' as const, name: 'Λόχος Γ', noApp: true as const },
];
const env = { dir, wasm: WASM, children };
const own = fakeState(3);

beforeAll(async () => {
  for (const [id, n] of [
    ['a', 24],
    ['b', 18],
  ] as const) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ilh-ownrow-make-'));
    const st = new Store(tmp, WASM);
    await st.open();
    st.commit(benchState({ n, days: 30, fut: 0, end: TODAY }));
    st.flush();
    st.close();
    fs.mkdirSync(path.join(dir, 'orgs', id), { recursive: true });
    fs.copyFileSync(path.join(tmp, 'ilh.db'), path.join(dir, 'orgs', id, 'ilh.db'));
  }
  writeSumsFile(dir, 'c', { v: 1, days: { [TODAY]: { total: 30, apo: 4, kol: 2, avail: 24, guardsN: 0 } } } as never);
}, 60_000);

const c = (id: string): Term => ({ t: 'col', id });
const plus = (a: string, b: string): Term => ({ t: 'op', op: 'plus', a: c(a), b: c(b) });
const sum = (a: string, b: string): OwnRow => ({ id: 'row:aaaaaa', name: 'Μαζί', kind: 'sum', f: plus(a, b) });

const table = async (def: TableDef) => {
  const r = await runTableJob('ALL', env, own, def, WHEN);
  if (!r.ok) throw new Error(r.error);
  return r;
};
const who = async (def: TableDef, col: string) => {
  const r = await runWhoJob('ALL', env, own, def, 'row:aaaaaa', col, WHEN);
  if (!r.ok) throw new Error(r.error);
  return r;
};
const month = { k: 'month' } as const;

/** The own row of the sum of the first two plain rows of the table equals their cells added. */
async function addsTheFirstTwo(def: TableDef, at = 0) {
  const plain = await table(def);
  const [x, y] = plain.rows.filter((r) => r.kind === 'row' && typeof r.cells[at] === 'number');
  const full = { ...def, ownRows: [sum(x.key, y.key)] };
  const a = await table(full);
  const { ownRows, ...rest } = a;
  expect(rest).toEqual(plain);
  expect(ownRows![0].cells[at]).toBe(Number(x.cells[at]) + Number(y.cells[at]));
  return { full, a, x, y };
}

describe('own rows of all offices', () => {
  it('offices: the sum of two, one with no app, ratio made again, the list joined', async () => {
    const def: TableDef = { v: 1, row: { by: 'office' }, cols: ['str.total', 'pd.per'], period: month };
    const { full, a, x, y } = await addsTheFirstTwo(def);
    const [n, d] = a.ownRows![0].ratios!['pd.per'];
    expect(a.ownRows![0].cells[1]).toBeCloseTo(n / d, 12);
    const list = await who(full, 'str.total');
    expect(list.n).toBe(Number(x.cells[0]) + Number(y.cells[0]));
    const mixed = await table({
      v: 1,
      row: { by: 'office' },
      cols: ['hk.total'],
      period: { k: 'today' },
      ownRows: [sum('a', 'c')],
    });
    expect(mixed.ownRows![0].cells[0]).toBe(Number(mixed.rows[0].cells[0]) + 30);
  });

  it('days: joined, then added', async () => {
    await addsTheFirstTwo({ v: 1, row: { by: 'day' }, cols: ['str.total'], period: month });
  });

  it('groups and soldiers: the keys carry the office, hidden rows still count', async () => {
    const groups: TableDef = { v: 1, row: { by: 'group', key: 'room' }, cols: ['str.total'], period: month };
    const { full, x, y } = await addsTheFirstTwo(groups);
    expect(x.key).toMatch(/^a\/g:/);
    const hidden = await table({ ...full, hide: [x.key] });
    expect(hidden.ownRows![0].cells[0]).toBe(Number(x.cells[0]) + Number(y.cells[0]));
    expect((await who({ ...full, hide: [x.key] }, 'str.total')).n).toBe(hidden.ownRows![0].cells[0]);

    const men: TableDef = { v: 1, row: { by: 'person' }, cols: ['pd.duty'], period: month };
    const people = await table(men);
    const heads = people.rows.filter((r) => r.kind === 'group');
    expect(heads.map((h) => h.key)).toEqual(['a/g:', 'b/g:']);
    const both = await table({ ...men, ownRows: [sum(heads[0].key, heads[1].key)] });
    expect(both.ownRows![0].cells[0]).toBe(Number(heads[0].cells[0]) + Number(heads[1].cells[0]));
  });

  it('a thing', async () => {
    const def: TableDef = {
      v: 1,
      row: { by: 'thing', of: 'status', under: 'status.kind', fold: true },
      cols: ['status.days'],
      period: month,
    };
    await addsTheFirstTwo(def);
  });
});
