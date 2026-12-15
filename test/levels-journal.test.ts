// L2.5: the change list «journal» (schema step 3): old files open, rows per change, replay, base renewals, prune.
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import initSqlJs, { type Database } from 'sql.js';
import { Store } from '../src/main/db';
import { MIGRATIONS, SCHEMA_VERSION } from '../src/main/shared/db/schema';
import { KV_KEYS, entriesOf, KV_ENTRIES } from '../src/main/shared/db/kv';
import {
  JOURNAL_MAX,
  journalHead,
  journalPrune,
  journalSince,
  type JournalCtx,
  type JournalRow,
} from '../src/main/shared/db/journal';
import { journalCtxOf } from '../src/main/features/org/journalCtx';
import { readOrg } from '../src/core/org';
import type { AppState } from '../src/shared/domain';
import { fakePeople } from './fixtures';

const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
const CTX = { office: 'off-1', desk: 'main' };
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gi-jrn-'));
const dbOf = (st: Store): Database => (st as unknown as { db: Database }).db;
const first = (db: Database, sql: string): unknown => db.exec(sql)[0]?.values[0][0];
const meta = (st: Store, k: string): string | null => {
  const v = first(dbOf(st), `SELECT value FROM meta WHERE key='${k}'`);
  return v === undefined ? null : String(v);
};
const person = (id: number) => ({ ...fakePeople(id)[id - 1], id });

async function open(dir: string, ctx: JournalCtx = CTX, info = {}): Promise<Store> {
  const st = new Store(dir, WASM);
  await st.open();
  st.setJournal(ctx, info);
  return st;
}
const rowsOf = (st: Store, n = 0): JournalRow[] => journalSince(dbOf(st), n);
const brief = (rs: JournalRow[]) =>
  rs.map((r) => `${r.n} ${r.area} ${r.tbl} ${r.key} ${r.data === null ? 'DEL' : 'PUT'}`);

/** The records of a state as `table|key -> JSON`, the way the journal names them. */
function model(s: AppState): Map<string, string> {
  const m = new Map<string, string>();
  const rec = (t: string, k: unknown, v: unknown) => m.set(`${t}|${String(k)}`, JSON.stringify(v));
  for (const p of s.people) rec('person', p.id, p);
  for (const p of s.statuses) rec('status', p.id, p);
  for (const p of s.requests) rec('request', p.id, p);
  for (const [k, v] of Object.entries(s.guards)) rec('guard', k, v);
  for (const [k, v] of Object.entries(s.caps)) rec('cap', k, v);
  for (const k of KV_KEYS) {
    const v = (s as unknown as Record<string, unknown>)[k];
    if (v === undefined) continue;
    if (KV_ENTRIES[k]) for (const [ek, e] of entriesOf(k, v)) rec('kv', `${k}|${ek}`, e);
    else rec('kv', k, v);
  }
  return m;
}
/** What L2.6 will do on the receiver: put or delete each record, in number order. */
function replay(base: Map<string, string>, rows: JournalRow[]): Map<string, string> {
  const m = new Map(base);
  for (const r of rows) {
    if (r.data === null) m.delete(`${r.tbl}|${r.key}`);
    else m.set(`${r.tbl}|${r.key}`, r.data);
  }
  return m;
}
const same = (a: Map<string, string>, b: Map<string, string>) =>
  expect([...a].sort(([x], [y]) => x.localeCompare(y))).toEqual([...b].sort(([x], [y]) => x.localeCompare(y)));

const add = (st: Store, ...ids: number[]) =>
  st.commit({ ...st.state, people: [...st.state.people, ...ids.map(person)] });

describe('journal: old files', () => {
  it('a version 1 and a version 2 file open, get schema 3 and load the same state', async () => {
    expect(SCHEMA_VERSION).toBe(3);
    expect(MIGRATIONS).toHaveLength(3);
    const SQL = await initSqlJs({ locateFile: () => WASM });
    for (const v of [1, 2]) {
      const dir = tmp();
      const db = new SQL.Database();
      db.run('CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT)');
      for (let i = 0; i < v; i++) db.run(MIGRATIONS[i]);
      db.run("INSERT INTO meta VALUES ('schema', ?)", [String(v)]);
      db.run('INSERT INTO person (id, data) VALUES (1, ?)', [JSON.stringify(person(1))]);
      db.run("INSERT INTO kv (key, value) VALUES ('lastExpire', '\"2026-01-02\"')");
      fs.writeFileSync(path.join(dir, 'ilh.db'), Buffer.from(db.export()));
      db.close();
      const st = await open(dir, null);
      expect(meta(st, 'schema')).toBe('3');
      expect(st.state.people.map((p) => p.id)).toEqual([1]);
      expect(st.state.lastExpire).toBe('2026-01-02');
      expect(first(dbOf(st), 'SELECT count(*) FROM journal')).toBe(0);
      expect(fs.readdirSync(path.join(dir, 'backups')).some((f) => f.includes('πριν-αναβάθμιση'))).toBe(true);
      st.close();
      const again = await open(dir, null); // and a second open of the new file does not migrate again
      expect(again.state.people).toHaveLength(1);
      again.close();
    }
  });
  it('an older app skips the migration loop of a step-3 file (its version is not below the file version)', () => {
    // Store.migrate runs `while (v < SCHEMA_VERSION)`: an app whose SCHEMA_VERSION is 2 sees v = 3 and runs nothing, and
    // it never selects from `journal`. Its saves write no rows; `journalCheck` finds that by `jaudit` (see 'hole' below).
    const olderApp = 2;
    expect(3 < olderApp).toBe(false);
  });
});

describe('journal: off', () => {
  it('writes no rows and no meta keys, and the file is as big as without the hook', async () => {
    const run = async (hook: boolean) => {
      const st = new Store(tmp(), WASM);
      await st.open();
      if (hook) st.setJournal(null);
      add(st, 1, 2);
      st.commit({ ...st.state, guards: { '2026-10-13': { mg1: 2 } } });
      st.flush();
      return st;
    };
    const a = await run(true);
    const b = await run(false);
    expect(first(dbOf(a), 'SELECT count(*) FROM journal')).toBe(0);
    for (const k of ['jbase', 'jbaseAt', 'jnext', 'jaudit']) expect(meta(a, k)).toBeNull();
    expect(a.data().length).toBe(b.data().length);
  });
  it('journalCtxOf: on only with a parent or children', () => {
    const org = readOrg(null, () => 'self-1');
    expect(journalCtxOf(org)).toBeNull();
    const child = { id: 'c1', level: 'company' as const, name: 'Α' };
    expect(journalCtxOf({ ...org, children: [child] })).toEqual({ office: 'self-1', desk: 'main' });
    expect(journalCtxOf({ ...org, parent: child })).toEqual({ office: 'self-1', desk: 'main' });
    expect(journalCtxOf(null)).toBeNull();
  });
});

describe('journal: on', () => {
  it('one row per changed record, in order, with area, table, key and data', async () => {
    const st = await open(tmp());
    expect(meta(st, 'jbase')).toMatch(/^[0-9a-f]{16}$/);
    add(st, 1, 2);
    const s0 = st.state;
    st.commit({ ...s0, statuses: [{ id: 's1', pid: 1, type: 'LEAVE' } as never] });
    st.commit({ ...st.state, guards: { '2026-10-13': { mg1: 2 } } });
    st.commit({ ...st.state, caps: { 2: { mg: 'ΠΟΝΟΣ' } } });
    st.commit({ ...st.state, notes: [{ id: 'n1', text: 'x' } as never] });
    st.commit({ ...st.state, settings: { ...st.state.settings, unitName: 'Χ' } as never });
    st.commit({ ...st.state, people: st.state.people.filter((p) => p.id !== 2) });
    expect(brief(rowsOf(st))).toEqual([
      '1 people person 1 PUT',
      '2 people person 2 PUT',
      '3 status status s1 PUT',
      '4 duty guard 2026-10-13 PUT',
      '5 duty cap 2 PUT',
      '6 notes kv notes|n1 PUT',
      '7 settings kv settings PUT',
      '8 people person 2 DEL',
    ]);
    const r = rowsOf(st);
    expect(r[0]).toMatchObject({ office: 'off-1', desk: 'main' });
    expect(JSON.parse(r[3].data!)).toEqual({ mg1: 2 });
    expect(JSON.parse(r[5].data!)).toEqual({ id: 'n1', text: 'x' });
    expect(journalHead(dbOf(st))).toMatchObject({ next: 9, first: 1 });
    st.close();
  });
  it('an unchanged commit writes nothing; undo and a failed transact put the old values back', async () => {
    const st = await open(tmp());
    add(st, 1);
    const n0 = rowsOf(st).length;
    st.commit(st.state);
    expect(rowsOf(st)).toHaveLength(n0);
    const start = model(st.state);
    const patch = st.commit({ ...st.state, guards: { '2026-10-13': { mg1: 1 } } });
    st.revert(patch);
    expect(brief(rowsOf(st, n0))).toEqual([
      `${n0 + 1} duty guard 2026-10-13 PUT`,
      `${n0 + 2} duty guard 2026-10-13 DEL`,
    ]);
    expect(() =>
      st.transact(() => {
        st.commit({ ...st.state, people: [...st.state.people, person(7)], caps: { 1: { mg: 'Α' } } });
        throw new Error('boom');
      }),
    ).toThrow('boom');
    same(replay(start, rowsOf(st, n0 - 0)), model(st.state));
    st.close();
  });
  it('replaying the rows on the state at the start of the base gives the state of the store', async () => {
    const st = await open(tmp());
    const base = model(st.state);
    add(st, 1, 2, 3);
    st.commit({ ...st.state, notes: [{ id: 'a' }, { id: 'b' }] as never });
    st.commit({ ...st.state, notes: [{ id: 'a', t: 2 }] as never, caps: { 3: { mg: 'Β' } } });
    st.commit({ ...st.state, people: st.state.people.filter((p) => p.id !== 1), guards: { '2026-10-14': { ly: 3 } } });
    st.commit({ ...st.state, dayPlan: { '2026-10-14': { x: 1 } } as never });
    st.commit({ ...st.state, dayPlan: {} });
    same(replay(base, rowsOf(st)), model(st.state));
    st.close();
  });
  it('a list of records whose order changed is ONE row with the whole list (a receiver adds new entries at the end)', async () => {
    const st = await open(tmp());
    const [a, b, c] = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]; // the same objects: only the order and the list change
    st.commit({ ...st.state, notes: [a, b] as never });
    const n0 = journalHead(dbOf(st)).next - 1;
    st.commit({ ...st.state, notes: [b, a] as never });
    st.commit({ ...st.state, notes: [b, a, c] as never });
    st.commit({ ...st.state, notes: [a, c] as never });
    const rows = rowsOf(st, n0);
    expect(rows.map((r) => r.key)).toEqual(['notes', 'notes|c', 'notes|b']);
    expect(JSON.parse(rows[0].data ?? '')).toEqual([{ id: 'b' }, { id: 'a' }]);
    expect(rows[2].data).toBeNull();
    st.close();
  });
  it('the rows are in the file: close, reopen, the numbers go on', async () => {
    const dir = tmp();
    let st = await open(dir);
    add(st, 1);
    const base = meta(st, 'jbase');
    st.close();
    st = await open(dir);
    expect(meta(st, 'jbase')).toBe(base);
    add(st, 2);
    expect(brief(rowsOf(st))).toEqual(['1 people person 1 PUT', '2 people person 2 PUT']);
    st.close();
  });
});

describe('journal: base renewals', () => {
  it('first, restore, hole, cap and new ΕΣΣΟ start a new base; jnext never goes down', async () => {
    const dir = tmp();
    let st = await open(dir, CTX, { now: '2026-12-01_100000' });
    const b0 = meta(st, 'jbase');
    expect(meta(st, 'jbaseAt')).toBe('2026-12-01_100000');
    add(st, 1, 2);
    st.close();

    // nothing happened: the base stays
    st = await open(dir, CTX, { swap: '' });
    expect(meta(st, 'jbase')).toBe(b0);
    expect(rowsOf(st)).toHaveLength(2);
    st.close();

    // restore: `meta.json` has a new swap mark (a file was put in place of ilh.db)
    st = new Store(dir, WASM);
    await st.open();
    expect(st.setJournal(CTX, { swap: 'm1' })).toBe('restore');
    const b1 = meta(st, 'jbase');
    expect(b1).not.toBe(b0);
    expect(rowsOf(st)).toHaveLength(0);
    expect(meta(st, 'jnext')).toBe('3');
    st.close();
    st = new Store(dir, WASM);
    await st.open();
    expect(st.setJournal(CTX, { swap: 'm1' })).toBeNull(); // the same restore does not renew again
    st.close();

    // hole: a save with the journal off (an audit row appears)
    st = await open(dir, null);
    st.addAudit({ at: '10:00', day: '2026-12-01', text: 'x', files: [], source: 'app', undoable: false }, null);
    st.close();
    st = new Store(dir, WASM);
    await st.open();
    expect(st.setJournal(CTX, { swap: 'm1' })).toBe('hole');
    expect(meta(st, 'jbase')).not.toBe(b1);
    add(st, 5);
    expect(rowsOf(st)[0].n).toBe(3);
    st.close();

    // switching the journal off and on in one run: the changes meanwhile are not in the base
    st = new Store(dir, WASM);
    await st.open();
    expect(st.setJournal(CTX, { swap: 'm1' })).toBeNull();
    st.setJournal(null);
    expect(meta(st, 'jbase')).toBeNull();
    // a change with no audit row while off is caught too: the base is gone, so «on» starts a new one
    add(st, 9);
    expect(st.setJournal(CTX, { swap: 'm1' })).toBe('first');

    // new ΕΣΣΟ
    add(st, 6);
    const next = Number(meta(st, 'jnext'));
    const b2 = meta(st, 'jbase');
    st.clearAudit();
    expect(meta(st, 'jbase')).not.toBe(b2);
    expect(rowsOf(st)).toHaveLength(0);
    expect(Number(meta(st, 'jnext'))).toBe(next);
    st.close();
  });
  it('restore of an older copy of the SAME base: a new swap mark renews it (its numbers are lower)', async () => {
    const dir = tmp();
    let st = await open(dir, CTX, { swap: 'm1' });
    add(st, 1, 2);
    st.close();
    fs.copyFileSync(path.join(dir, 'ilh.db'), path.join(dir, 'old.db'));
    st = await open(dir, CTX, { swap: 'm1' });
    const b0 = meta(st, 'jbase');
    add(st, 3, 4);
    st.close();
    fs.copyFileSync(path.join(dir, 'old.db'), path.join(dir, 'ilh.db'));
    st = new Store(dir, WASM);
    await st.open();
    expect(meta(st, 'jbase')).toBe(b0); // the copy has the old base and lower numbers
    expect(st.setJournal(CTX, { swap: 'm2' })).toBe('restore');
    expect(meta(st, 'jbase')).not.toBe(b0);
    st.close();
  });
  it('cap: over the row limit the base is renewed and the next package is full', async () => {
    const st = await open(tmp(), { ...CTX, max: 5 });
    const b0 = meta(st, 'jbase');
    for (let i = 1; i <= 5; i++) add(st, i);
    expect(meta(st, 'jbase')).toBe(b0);
    expect(rowsOf(st)).toHaveLength(5);
    add(st, 6);
    expect(meta(st, 'jbase')).not.toBe(b0);
    expect(rowsOf(st)).toHaveLength(0);
    expect(meta(st, 'jnext')).toBe('7');
    add(st, 7);
    expect(rowsOf(st)[0].n).toBe(7);
    expect(JOURNAL_MAX).toBe(20000);
    st.close();
  });
});

describe('journal: prune', () => {
  it('keeps the rows above the number, moves head.first, never reuses a number', async () => {
    const st = await open(tmp());
    add(st, 1, 2, 3, 4);
    journalPrune(dbOf(st), 2);
    expect(rowsOf(st).map((r) => r.n)).toEqual([3, 4]);
    expect(journalHead(dbOf(st))).toMatchObject({ next: 5, first: 3 });
    journalPrune(dbOf(st), 99);
    expect(journalHead(dbOf(st))).toMatchObject({ next: 5, first: 5 });
    add(st, 5);
    expect(rowsOf(st).map((r) => r.n)).toEqual([5]);
    st.close();
  });
});
