// A tree of offices with real copies: the lines, «… · όλο», the list behind a subtree line and a comparison.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { beforeAll, describe, expect, it } from 'vitest';
import { runTable, type TableDef } from '../src/core/tableview';
import { runTableJob, runWhoJob } from '../src/main/shared/db/tableRun';
import { writeSumsFile } from '../src/main/shared/facts/sums';
import { scopeList, subOf } from '../src/core/org/scopeTree';
import type { OrgFile } from '../src/core/org';
import { Store } from '../src/main/db';
import { benchState } from '../bench/state';
import { fakeState } from './fixtures';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ilh-tree-'));
const WASM = path.resolve('node_modules/sql.js/dist/sql-wasm.wasm');
const TODAY = '2026-12-10';
const WHEN = { today: TODAY, now: 600 };
const last = { at: '2026-12-09T08:00:00', file: 'x.gil' };
const COPIES = { u: 14, a: 10, d: 8, b: 9 };
const states = Object.fromEntries(
  Object.entries(COPIES).map(([id, n]) => [id, benchState({ n, days: 30, fut: 0, end: TODAY })]),
);
/** Μονάδα «u» with the companies «a» (with a platoon «d») and «n» (no app); the company «b» is direct. */
const org: OrgFile = {
  self: { id: 'me', level: 'brigade', name: 'Ταξιαρχία' },
  remindDays: 1,
  children: [
    { id: 'u', level: 'unit', name: '501 Τάγμα', last },
    { id: 'b', level: 'company', name: 'Λόχος Β', last },
  ],
  below: [
    { id: 'a', level: 'company', name: '1ος Λόχος', up: 'u', via: 'u', last },
    { id: 'd', level: 'company', tier: 20, name: '1η Διμοιρία', up: 'a', via: 'u', last },
    { id: 'n', level: 'company', name: '3ος Λόχος', up: 'u', via: 'u', noApp: true, last },
  ],
};
const env = (scope: string) => ({ dir, wasm: WASM, children: scopeList(org, scope) });
const own = fakeState(3);

beforeAll(async () => {
  for (const id of Object.keys(COPIES)) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ilh-tree-make-'));
    const st = new Store(tmp, WASM);
    await st.open();
    st.commit(states[id]);
    st.flush();
    st.close();
    fs.mkdirSync(path.join(dir, 'orgs', id), { recursive: true });
    fs.copyFileSync(path.join(tmp, 'ilh.db'), path.join(dir, 'orgs', id, 'ilh.db'));
  }
  writeSumsFile(dir, 'n', { v: 1, days: { [TODAY]: { total: 30, apo: 4, kol: 2, avail: 24, guardsN: 0 } } } as never);
}, 60_000);

const DEF: TableDef = { v: 1, row: { by: 'office' }, cols: ['hk.total'], period: { k: 'today' } };
const table = async (def: TableDef, scope = 'ALL') => {
  const r = await runTableJob(scope, env(scope), own, def, WHEN);
  if (!r.ok) throw new Error(r.error);
  return r;
};
const one = (id: string) => {
  const r = runTable(states[id], DEF, WHEN);
  if (!r.ok) throw new Error(r.error);
  return r.rows[0].cells[0] as number;
};
const who = async (row: string, def = DEF, scope = 'ALL', col = 'str.total') => {
  const r = await runWhoJob(scope, env(scope), own, def, row, col, WHEN);
  if (!r.ok) throw new Error(r.error);
  return r;
};

describe('a tree of offices from the copies', () => {
  it('a line is its whole subtree; the office with no app adds what it sent', async () => {
    const r = await table(DEF);
    const cell = (key: string) => r.rows.find((x) => x.key === key)!.cells[0];
    expect(r.rows.map((x) => x.key)).toEqual(['u', 'only:u', 'a', 'only:a', 'd', 'n', 'b']);
    expect(cell('a')).toBe(one('a') + one('d'));
    expect(cell('n')).toBe(30);
    expect(cell('u')).toBe(one('u') + one('a') + one('d') + 30);
    expect(r.ends[0].cells[0]).toBe(one('u') + one('a') + one('d') + 30 + one('b'));
    expect(r.ages.map((x) => x.name)).toContain('1η Διμοιρία (1ος Λόχος)');
  });
  it('a percentage of a subtree line is made from its own numbers', async () => {
    const def: TableDef = {
      ...DEF,
      cols: ['str.total', 'str.present'],
      pct: { 'str.present': { show: 'both', of: 'row' } },
    };
    const r = await table(def);
    expect(r.pct!['str.present'].rows).toHaveProperty('d');
    for (const row of r.rows) {
      const [all, here] = row.cells as (number | null)[];
      if (!all || here === null) continue;
      expect(r.pct!['str.present'].rows[row.key].v).toBeCloseTo((here / all) * 100, 8);
    }
  });
  it('«… · όλο» starts with the office alone', async () => {
    const r = await table(DEF, subOf('u'));
    expect(r.rows.map((x) => [x.key, x.depth ?? 0])).toEqual([
      ['only:u', 0],
      ['a', 0],
      ['only:a', 1],
      ['d', 1],
      ['n', 0],
    ]);
    expect(r.ends[0].cells[0]).toBe(one('u') + one('a') + one('d') + 30);
  });
  it('the list behind a line holds the men of all its offices, each with its office', async () => {
    const def: TableDef = { ...DEF, cols: ['str.total'] };
    const r = await table(def);
    const cell = (key: string) => r.rows.find((x) => x.key === key)!.cells[0];
    const a = await who('a', def);
    expect(a.n).toBe(cell('a'));
    expect(new Set(a.rows.map((x) => x.cells[0]))).toEqual(
      new Set(['1ος Λόχος (501 Τάγμα)', '1η Διμοιρία (1ος Λόχος)']),
    );
    expect((await who('only:a', def)).n).toBe(cell('only:a'));
    // an office with no app has no names, so the list is short by its number
    const u = await who('u', def);
    expect(u.n).toBe(cell('u'));
    expect(u.note).toContain('3ος Λόχος (501 Τάγμα)');
  });
  it('days count every office once, as with no tree', async () => {
    const days: TableDef = { v: 1, row: { by: 'day' }, cols: ['str.present'], period: { k: 'today' } };
    const r = await table(days);
    const flat = await runTableJob('ALL', { dir, wasm: WASM, children: scopeList(org, 'ALL') }, own, days, WHEN);
    expect(flat.ok && flat.rows[0].cells).toEqual(r.rows[0].cells);
    const group = await table({ v: 1, row: { by: 'group', key: 'room' }, cols: ['str.total'], period: { k: 'today' } });
    expect(group.rows.some((x) => x.label.startsWith('1η Διμοιρία (1ος Λόχος) · '))).toBe(true);
  });
  it('a compared office with offices below is its subtree', async () => {
    const r = await table({ ...DEF, cmp: { by: 'office', ids: ['a', 'b'] } });
    expect(r.rows.map((x) => x.cells[0])).toEqual([one('a') + one('d'), one('b')]);
  });
});
