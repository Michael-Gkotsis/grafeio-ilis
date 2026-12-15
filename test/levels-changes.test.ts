// L2.6: packages of changes: the send plan, the take plan, rows into a copy, and a real round trip company -> unit.
import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import initSqlJs, { type SqlJsStatic } from 'sql.js';
import { Store } from '../src/main/db';
import { SCHEMA_VERSION } from '../src/main/shared/db/schema';
import { loadState } from '../src/main/shared/db/loadState';
import { KV_ENTRIES } from '../src/main/shared/db/kv';
import { applyChangesFile } from '../src/main/shared/db/applyChanges';
import { peekJournal } from '../src/main/shared/db/journalPeek';
import {
  makeChangePack,
  makePack,
  readAnyPack,
  readPack,
  takePack,
  takePackAsync,
} from '../src/main/features/org/packs';
import { sendPackage } from '../src/main/features/org/sendPack';
import { applyRows, sendPlan, takeFullPlan, takePlan, readOrg, readPackMeta } from '../src/core/org';
import type { ChangeRow, OrgFile, RowTarget, Seq } from '../src/core/org';
import type { AppState } from '../src/shared/domain';
import { fakePeople } from './fixtures';

const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gil-chg-'));
const S = (base: string, n: number): Seq => ({ base, n });

describe('sendPlan', () => {
  const head = { base: 'b1', next: 11, first: 1 };
  const ok = { head, full: S('b1', 5), acked: S('b1', 7), changeBytes: 100, fullBytes: 1000 };
  it('first: no answer from above yet', () => {
    expect(sendPlan({ ...ok, acked: undefined })).toEqual({ kind: 'full', why: 'first' });
  });
  it('base: another series, no full package of this series, or an answer ahead of us', () => {
    expect(sendPlan({ ...ok, acked: S('old', 7) })).toEqual({ kind: 'full', why: 'base' });
    expect(sendPlan({ ...ok, full: S('old', 5) })).toEqual({ kind: 'full', why: 'base' });
    expect(sendPlan({ ...ok, full: undefined })).toEqual({ kind: 'full', why: 'base' });
    expect(sendPlan({ ...ok, acked: S('b1', 11) })).toEqual({ kind: 'full', why: 'base' });
  });
  it('gap: the rows above the answer were pruned', () => {
    expect(sendPlan({ ...ok, head: { ...head, first: 9 } })).toEqual({ kind: 'full', why: 'gap' });
    expect(sendPlan({ ...ok, head: { ...head, first: 8 } })).toEqual({ kind: 'changes', from: 8 });
  });
  it('size: changes bigger than half of a full package', () => {
    expect(sendPlan({ ...ok, changeBytes: 501 })).toEqual({ kind: 'full', why: 'size' });
    expect(sendPlan({ ...ok, changeBytes: 500 })).toEqual({ kind: 'changes', from: 8 });
  });
  it('else changes from the first row not confirmed (also an empty one)', () => {
    expect(sendPlan(ok)).toEqual({ kind: 'changes', from: 8 });
    expect(sendPlan({ ...ok, acked: S('b1', 10), head: { ...head, first: 11 } })).toEqual({
      kind: 'changes',
      from: 11,
    });
  });
});

describe('takePlan', () => {
  const got = { base: 'b', from: 4, to: 6 };
  it('apply, old, needFull', () => {
    expect(takePlan(S('b', 3), got)).toBe('apply');
    expect(takePlan(S('b', 4), got)).toBe('apply'); // starts inside the copy: only the rows above are used
    expect(takePlan(S('b', 6), got)).toBe('old');
    expect(takePlan(S('b', 9), got)).toBe('old');
    expect(takePlan(S('b', 2), got)).toBe('needFull'); // 3 is missing
    expect(takePlan(S('x', 3), got)).toBe('needFull');
    expect(takePlan(undefined, got)).toBe('needFull');
  });
  it('a full package with a position: no clock', () => {
    expect(takeFullPlan(S('b', 5), S('b', 5))).toBe('old');
    expect(takeFullPlan(S('b', 5), S('b', 3))).toBe('old');
    expect(takeFullPlan(S('b', 5), S('b', 6))).toBe('take');
    expect(takeFullPlan(S('b', 5), S('other', 1))).toBe('take');
    expect(takeFullPlan(undefined, S('b', 1))).toBe('take');
  });
});

describe('applyRows', () => {
  const model = (kv: Record<string, unknown> = {}) => {
    const tables = new Map<string, string>();
    const values = new Map(Object.entries(kv).map(([k, v]) => [k, JSON.stringify(v)]));
    const t: RowTarget = {
      put: (tbl, k, j) => void tables.set(`${tbl}|${k}`, j),
      del: (tbl, k) => void tables.delete(`${tbl}|${k}`),
      getKv: (k) => values.get(k) ?? null,
      putKv: (k, j) => void (j === null ? values.delete(k) : values.set(k, j)),
    };
    return { t, tables, values };
  };
  const row = (n: number, tbl: string, key: string, data: unknown): ChangeRow => ({
    n,
    tbl,
    key,
    data: data === null ? null : JSON.stringify(data),
  });
  const kind = (k: string) => KV_ENTRIES[k];
  it('table rows put and delete', () => {
    const m = model();
    applyRows(
      m.t,
      [row(1, 'person', '1', { id: 1 }), row(2, 'person', '2', { id: 2 }), row(3, 'person', '1', null)],
      kind,
    );
    expect([...m.tables.keys()]).toEqual(['person|2']);
  });
  it('whole kv values, and a removed key', () => {
    const m = model({ lastExpire: 'x' });
    applyRows(m.t, [row(1, 'kv', 'settings', { a: 1 }), row(2, 'kv', 'lastExpire', null)], kind);
    expect(m.values.get('settings')).toBe('{"a":1}');
    expect(m.values.has('lastExpire')).toBe(false);
  });
  it('ids entries: replaced in place, a new one at the end, delete', () => {
    const m = model({
      notes: [
        { id: 'a', v: 1 },
        { id: 'b', v: 1 },
        { id: 'c', v: 1 },
      ],
    });
    applyRows(
      m.t,
      [
        row(1, 'kv', 'notes|b', { id: 'b', v: 2 }),
        row(2, 'kv', 'notes|z', { id: 'z', v: 1 }),
        row(3, 'kv', 'notes|a', null),
      ],
      kind,
    );
    expect(JSON.parse(m.values.get('notes') as string)).toEqual([
      { id: 'b', v: 2 },
      { id: 'c', v: 1 },
      { id: 'z', v: 1 },
    ]);
  });
  it('obj entries: set, delete, and a key that did not exist', () => {
    const m = model({ dayPlan: { '2026-01-01': { a: 1 } } });
    applyRows(
      m.t,
      [
        row(1, 'kv', 'dayPlan|2026-01-02', { b: 2 }),
        row(2, 'kv', 'dayPlan|2026-01-01', null),
        row(3, 'kv', 'imer|d', 5),
      ],
      kind,
    );
    expect(JSON.parse(m.values.get('dayPlan') as string)).toEqual({ '2026-01-02': { b: 2 } });
    expect(JSON.parse(m.values.get('imer') as string)).toEqual({ d: 5 });
  });
  it('a whole row after entry rows wins; entry rows after it build on it', () => {
    const m = model({ notes: [{ id: 'a' }] });
    applyRows(
      m.t,
      [
        row(1, 'kv', 'notes|b', { id: 'b' }),
        row(2, 'kv', 'notes', [{ id: 'q' }]),
        row(3, 'kv', 'notes|r', { id: 'r' }),
      ],
      kind,
    );
    expect(JSON.parse(m.values.get('notes') as string)).toEqual([{ id: 'q' }, { id: 'r' }]);
  });
});

describe('package meta', () => {
  const base = {
    v: 1,
    from: { id: 'a', level: 'company', name: 'A' },
    to: { id: 'b', level: 'unit', name: 'B' },
    at: 't',
    schema: 3,
    appVersion: '1',
  };
  it('keeps seq only when well formed; an older meta is unchanged', () => {
    expect(readPackMeta(base)).toEqual(base);
    expect(readPackMeta({ ...base, seq: { base: 'x', n: 4 } })?.seq).toEqual({ base: 'x', n: 4 });
    expect(readPackMeta({ ...base, seq: { base: 'x', n: -1 } })?.seq).toBeUndefined();
    expect(readPackMeta({ ...base, kind: 'changes', seq: { base: 'x', from: 3, to: 5 }, desk: 'main' })).toMatchObject({
      kind: 'changes',
      seq: { from: 3, to: 5 },
      desk: 'main',
    });
    expect(readPackMeta({ ...base, kind: 'changes', seq: { base: 'x', n: 3 } })).toBeNull();
  });
  it('org.json keeps the positions only when well formed', () => {
    const o = readOrg(
      {
        self: { id: 's', level: 'company', name: 'S' },
        children: [{ id: 'c', level: 'company', name: 'C', seq: { base: 'b', n: 2 }, needFull: true }],
        sent: { at: 'a', to: 'c', seq: { base: 'b', n: 1 } },
        full: { base: 'b', n: 1 },
        acked: { base: 1, n: 1 },
      },
      () => 'x',
    );
    expect(o.children[0]).toMatchObject({ seq: { base: 'b', n: 2 }, needFull: true });
    expect(o.sent?.seq).toEqual({ base: 'b', n: 1 });
    expect(o.full).toEqual({ base: 'b', n: 1 });
    expect(o.acked).toBeUndefined();
  });
});

// ---- a real round trip -------------------------------------------------------------------------------------------
const company = { id: 'co-1', level: 'company' as const, name: '1ος Λόχος' };
const unit = { id: 'un-1', level: 'unit' as const, name: 'Μονάδα' };
const person = (id: number) => ({ ...fakePeople(id)[id - 1], id });
let SQL: SqlJsStatic;
beforeAll(async () => {
  SQL = await initSqlJs({ locateFile: () => WASM });
});
const stateOf = (file: string): AppState => {
  const db = new SQL.Database(fs.readFileSync(file));
  try {
    return loadState(db);
  } finally {
    db.close();
  }
};
const apply = (job: { live: string; rows: ChangeRow[] }) => applyChangesFile(WASM, job.live, job.rows);

async function setup() {
  const dir = tmp();
  const st = new Store(dir, WASM);
  await st.open();
  st.setJournal({ office: company.id, desk: 'main' });
  const data = tmp(); // the unit's data folder
  const out = tmp();
  const env = { schema: SCHEMA_VERSION, appVersion: 't' };
  let orgC: OrgFile = { self: company, parent: unit, children: [], remindDays: 1 };
  let orgU: OrgFile = { self: unit, children: [company], remindDays: 1 };
  const tenv = { dataDir: data, schema: SCHEMA_VERSION, validate: (f: string) => st.validate(f) };
  const send = async (at: string) => {
    st.flush();
    const file = path.join(dir, 'ilh.db');
    const peek = await peekJournal(WASM, file, orgC.acked);
    const r = sendPackage(out, orgC, at, env, peek, fs.statSync(file).size, () => fs.readFileSync(file));
    if (!r.ok) throw new Error(r.error);
    orgC = r.org;
    return r;
  };
  const take = async (file: string) => {
    const r = await takePackAsync(tenv, orgU, fs.readFileSync(file), path.basename(file), apply);
    if (!r.ok) throw new Error(r.error);
    orgU = r.org;
    return r;
  };
  const setAcked = (a: Seq | undefined) => {
    orgC = { ...orgC, acked: a };
  };
  const ack = () => setAcked(orgU.children[0].seq);
  const same = () =>
    expect(stateOf(path.join(data, 'orgs', company.id, 'ilh.db'))).toEqual(stateOf(path.join(dir, 'ilh.db')));
  const copy = () => path.join(data, 'orgs', company.id, 'ilh.db');
  return { st, send, take, ack, setAcked, same, copy, org: () => orgU, orgC: () => orgC };
}
const edit1 = (st: Store) =>
  st.commit({ ...st.state, people: [...st.state.people, person(1), person(2)], guards: { '2026-12-10': { a: 1 } } });
const edit2 = (st: Store) =>
  st.commit({
    ...st.state,
    people: st.state.people.map((p) => (p.id === 1 ? { ...p, room: 7 } : p)),
    weaponLog: [...(st.state.weaponLog ?? []), { id: 'w1', x: 1 }] as never,
    dayPlan: { '2026-12-11': { a: 2 } } as never,
  });
const edit3 = (st: Store) =>
  st.commit({
    ...st.state,
    people: st.state.people.filter((p) => p.id !== 2),
    guards: {},
    weaponLog: [{ id: 'w2', x: 2 }, ...(st.state.weaponLog ?? [])] as never,
  });

describe('round trip', () => {
  it('full, then changes in any order, twice, with a hole; every copy equals its owner', async () => {
    const t = await setup();
    edit1(t.st);
    const f = await t.send('2026-12-10T10:00:00');
    expect(f.kind).toBe('full');
    expect(f.why).toBe('first');
    const full = readPack(fs.readFileSync(f.file));
    expect(full.ok && full.meta.seq && 'n' in full.meta.seq && full.meta.seq.n).toBeGreaterThan(0);
    expect((await t.take(f.file)).status).toBe('new');
    t.same();
    t.ack(); // L2.7 will do this: the office above answered once
    edit2(t.st);
    const c1 = await t.send('2026-12-11T10:00:00');
    expect(c1.kind).toBe('changes');
    edit3(t.st);
    const c2 = await t.send('2026-12-12T10:00:00'); // acked did not move: it holds the rows of c1 too
    expect(c2.kind).toBe('changes');
    const any = readAnyPack(fs.readFileSync(c2.file));
    expect(any.ok && any.rows?.length).toBeGreaterThan(0);
    expect(readPack(fs.readFileSync(c2.file)).ok).toBe(false); // an older app cannot read it
    // c2 first: it covers c1, so c1 after it came before and does nothing
    const r2 = await t.take(c2.file);
    expect(r2).toMatchObject({ status: 'new' });
    expect(r2.ok && r2.text).toMatch(/^Οι αλλαγές του «1ος Λόχος» διαβάστηκαν \(\d+ αλλαγές\)\.$/);
    t.same();
    const before = fs.readFileSync(t.copy());
    const r1 = await t.take(c1.file);
    expect(r1).toMatchObject({ status: 'old', text: 'Το πακέτο του «1ος Λόχος» το έχεις ήδη.' });
    expect(fs.readFileSync(t.copy()).equals(before)).toBe(true);
    expect((await t.take(c2.file)).status).toBe('old'); // twice
    t.same();
  });

  it('a lost package is inside the next one: no hole forms', async () => {
    const t = await setup();
    edit1(t.st);
    await t.take((await t.send('2026-12-10T10:00:00')).file);
    t.ack();
    edit2(t.st);
    expect((await t.send('2026-12-11T10:00:00')).kind).toBe('changes'); // never delivered
    edit3(t.st);
    const next = await t.send('2026-12-12T10:00:00');
    expect((await t.take(next.file)).status).toBe('new');
    t.same();
  });

  it('a hole: the copy is untouched, needFull is set, and a full package fixes it', async () => {
    const t = await setup();
    edit1(t.st);
    await t.take((await t.send('2026-12-10T10:00:00')).file);
    t.ack();
    const have = t.org().children[0].seq as Seq;
    edit2(t.st);
    await t.send('2026-12-11T10:00:00'); // lost
    // the sender believes the office above has more than the copy holds (for example the unit restored an older copy)
    const ahead = { ...t.orgC().acked, n: have.n + 2 } as Seq;
    t.setAcked(ahead);
    edit3(t.st);
    const c = await t.send('2026-12-12T10:00:00');
    expect(c.kind).toBe('changes');
    const before = fs.readFileSync(t.copy());
    const r = await t.take(c.file);
    expect(r).toMatchObject({ status: 'old', text: 'Χρειάζεται πλήρες πακέτο από «1ος Λόχος».' });
    expect(t.org().children[0].needFull).toBe(true);
    expect(fs.readFileSync(t.copy()).equals(before)).toBe(true);
    // the ask goes up (L2.7): the sender forgets the answer and sends a full package
    t.setAcked(undefined);
    const f = await t.send('2026-12-13T10:00:00');
    expect(f.kind).toBe('full');
    expect((await t.take(f.file)).status).toBe('new');
    expect(t.org().children[0].needFull).toBeUndefined();
    t.same();
  });

  it('a restore starts a new base: the next package is full even with an answer, and an older full package that comes late is a plain take', async () => {
    const t = await setup();
    edit1(t.st);
    const f1 = await t.send('2026-12-10T10:00:00');
    await t.take(f1.file);
    t.ack();
    t.st.setJournal(null);
    t.st.setJournal({ office: company.id, desk: 'main' }); // the journal was off for a while: the base is not trusted
    edit2(t.st);
    const f2 = await t.send('2026-12-11T10:00:00');
    expect(f2).toMatchObject({ kind: 'full', why: 'base' });
    expect((await t.take(f2.file)).status).toBe('new');
    t.same();
    expect((await t.take(f2.file)).status).toBe('old'); // twice, no clock
  });
});

describe('take refusals', () => {
  it('another base and a gap need a full package; the copy is not touched', async () => {
    const dir = tmp();
    const st = new Store(dir, WASM);
    await st.open();
    st.setJournal({ office: company.id, desk: 'main' });
    edit1(st);
    st.flush();
    const data = tmp();
    const tenv = { dataDir: data, schema: SCHEMA_VERSION, validate: (f: string) => st.validate(f) };
    const meta = (seq: unknown, extra = {}) => ({
      v: 1 as const,
      from: company,
      to: unit,
      at: 'x',
      schema: 3,
      appVersion: 't',
      ...extra,
      seq: seq as never,
    });
    const orgU: OrgFile = { self: unit, children: [{ ...company, seq: S('b', 5) }], remindDays: 1 };
    const live = path.join(data, 'orgs', company.id);
    fs.mkdirSync(live, { recursive: true });
    fs.copyFileSync(path.join(dir, 'ilh.db'), path.join(live, 'ilh.db'));
    const before = fs.readFileSync(path.join(live, 'ilh.db'));
    const rows = (n: number) =>
      Array.from({ length: n }, (_, _i) => ({
        n: 0,
        office: 'x',
        desk: 'main',
        area: 'people' as const,
        tbl: 'kv',
        key: 'lastExpire',
        data: '"z"',
      })).map((r, i) => ({ ...r, n: i + 1 }));
    const gap = takePack(
      tenv,
      orgU,
      makeChangePack(meta({ base: 'b', from: 8, to: 9 }, { kind: 'changes' }), rows(2)),
      'g.gil',
    );
    expect(gap).toMatchObject({ ok: true, status: 'old', text: 'Χρειάζεται πλήρες πακέτο από «1ος Λόχος».' });
    expect(gap.ok && gap.org.children[0].needFull).toBe(true);
    const other = takePack(
      tenv,
      orgU,
      makeChangePack(meta({ base: 'z', from: 6, to: 6 }, { kind: 'changes' }), rows(1)),
      'o.gil',
    );
    expect(other.ok && other.org.children[0].needFull).toBe(true);
    expect(fs.readFileSync(path.join(live, 'ilh.db')).equals(before)).toBe(true);
    // a full package with a position clears the ask and sets the position; no `seq` clears the position
    const db = fs.readFileSync(path.join(dir, 'ilh.db'));
    const clean = takePack(tenv, gap.ok ? gap.org : orgU, makePack(meta(S('q', 2), { at: 'y' }), db), 'f.gil');
    expect(clean.ok && clean.org.children[0]).toMatchObject({ seq: S('q', 2) });
    expect(clean.ok && clean.org.children[0].needFull).toBeUndefined();
    const legacy = takePack(tenv, clean.ok ? clean.org : orgU, makePack({ ...meta(undefined), at: 'z' }, db), 'l.gil');
    expect(legacy.ok && legacy.org.children[0].seq).toBeUndefined();
    // a package of changes with the wrong number of rows is junk
    const junk = takePack(
      tenv,
      orgU,
      makeChangePack(meta({ base: 'b', from: 6, to: 9 }, { kind: 'changes' }), rows(2)),
      'j.gil',
    );
    expect(junk.ok).toBe(false);
  });
});
