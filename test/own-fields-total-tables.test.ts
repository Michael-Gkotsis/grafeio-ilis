// «Όλη η Μονάδα» in «Αναλύσεις» with own fields: two offices with their own field ids answer under one column.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { TableDef } from '../src/core/tableview';
import type { OwnField } from '../src/core/model/ownField';
import { runTableJob, runWhoJob } from '../src/main/shared/db/tableRun';
import { Store } from '../src/main/db';
import { benchState } from '../bench/state';
import { fakeState } from './fixtures';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ilh-of-total-'));
const WASM = path.resolve('node_modules/sql.js/dist/sql-wasm.wasm');
const TODAY = '2026-12-10';
const WHEN = { today: TODAY, now: 600 };

const fld = (id: string, name: string, o: Partial<OwnField> = {}): OwnField => ({
  id,
  desk: 'main',
  name,
  kind: 'text',
  who: 'p',
  vals: {},
  ...o,
});
const states = [12, 9].map((n) => benchState({ n, days: 30, fut: 0, end: TODAY }));
const pids = states.map((s) => s.people.filter((p) => p.active).map((p) => p.id));
const vals = (i: number, v: (k: number) => string) => Object.fromEntries(pids[i].map((p, k) => ['p:' + p, v(k)]));
const fields: OwnField[][] = [
  [
    fld('a1', 'Αίμα', { kind: 'list', items: ['Α', 'Β'], vals: vals(0, (k) => (k % 2 ? 'Β' : 'Α')) }),
    fld('a2', 'Πόντοι', { as: 'num', vals: vals(0, () => '2') }),
    fld('a3', 'Χωριό', { vals: vals(0, () => 'Άνω') }),
    fld('a4', 'Δίπλωμα', { kind: 'yes', vals: vals(0, () => '1') }),
  ],
  [
    fld('b1', 'ΑΙΜΑ', { kind: 'list', items: ['α', 'Γ'], vals: vals(1, () => 'α') }),
    fld('b2', 'Πόντοι', { as: 'num', vals: vals(1, () => '3') }),
  ],
];
const children = ['a', 'b'].map((id, i) => ({ id, level: 'company' as const, name: 'Λόχος ' + (i + 1) }));
const env = { dir, wasm: WASM, children };
const own = { ...fakeState(3), ownFields: [fld('fo', 'Δίπλωμα', { kind: 'yes' })] };

beforeAll(async () => {
  for (const [i, c] of children.entries()) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ilh-of-make-'));
    const st = new Store(tmp, WASM);
    await st.open();
    st.commit({ ...states[i], ownFields: fields[i] });
    st.flush();
    st.close();
    fs.mkdirSync(path.join(dir, 'orgs', c.id), { recursive: true });
    fs.copyFileSync(path.join(tmp, 'ilh.db'), path.join(dir, 'orgs', c.id, 'ilh.db'));
  }
}, 60_000);

const def = (cols: string[], o: Partial<TableDef> = {}): TableDef => ({
  v: 1,
  row: { by: 'office' },
  cols,
  period: { k: 'today' },
  ...o,
});
const table = async (d: TableDef) => {
  const r = await runTableJob('ALL', env, own, d, WHEN);
  if (!r.ok) throw new Error(r.error);
  return r;
};
const cells = (r: Awaited<ReturnType<typeof table>>) => r.rows.map((x) => [x.label, ...x.cells]);

describe('a common field in «Όλη η Μονάδα»', () => {
  it('adds up one column over offices that each made their own field', async () => {
    const r = await table(def(['ofsum:a2']));
    expect(cells(r)).toEqual([
      ['Λόχος 1', pids[0].length * 2],
      ['Λόχος 2', pids[1].length * 3],
    ]);
    expect(r.ends.find((e) => e.key === 'total')?.cells).toEqual([pids[0].length * 2 + pids[1].length * 3]);
  });

  it('makes lines by the field, with the choices in one spelling', async () => {
    const r = await table(def(['str.total'], { row: { by: 'group', key: 'of:a1' } }));
    expect(cells(r)).toEqual([
      ['Λόχος 1 · Α', Math.ceil(pids[0].length / 2)],
      ['Λόχος 1 · Β', Math.floor(pids[0].length / 2)],
      ['Λόχος 2 · Α', pids[1].length], // «α» of the second office is the «Α» of the total
    ]);
  });

  it('keeps the id of the own field, and an office without it has empty cells', async () => {
    const r = await table(def(['of:fo']));
    expect(cells(r)).toEqual([
      ['Λόχος 1', pids[0].length],
      ['Λόχος 2', null],
    ]);
    const who = await runWhoJob('ALL', env, own, def(['of:fo']), 'a', 'of:fo', WHEN);
    expect(who.ok && who.n).toBe(pids[0].length);
  });

  it('a field of one office only is still a column of one office', async () => {
    const mine = { ...own, ownFields: [fld('z9', 'Κάτι άλλο')] };
    const r = await runTableJob('ALL', env, mine, def(['of:z9']), WHEN);
    expect(r).toEqual({ ok: false, error: 'Η στήλη «Κάτι άλλο» υπάρχει μόνο σε ένα γραφείο' });
  });

  it('one office below answers with its own ids', async () => {
    const r = await runTableJob('b', env, own, def(['of:b2'], { row: { by: 'person' } }), WHEN);
    expect(r.ok && r.rows.every((x) => x.cells[0] === 3)).toBe(true);
  });
});
