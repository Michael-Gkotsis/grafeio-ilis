// biome-ignore-all format: dense test code, one line per check
// L4.4: the unit's seats held by company soldiers go down to the company: the rows, the answer field, the command `takeExt`,
// the answers of a unit with two children, the re-answer when seats change, and a full round trip unit -> company -> unit.
import { describe, expect, it, vi } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { apply, type Ctx } from '../src/shared/commands';
import { Store } from '../src/main/db';
import { setStore, store as liveStore } from '../src/main/app/state';
import { alreadyOn } from '../src/core/duty/dutyCheck';
import { fillDay } from '../src/core/duty/autofill';
import { dutyStats } from '../src/core/duty/dutyStats';
import { postBy } from '../src/core/duty/posts';
import { postTxt } from '../src/core/model/blocks';
import type { BlockDef } from '../src/core/model/duty';
import { emptyState, type AppState } from '../src/core/model/state';
import { NO_NEW_EXT, answerJson, extRows, extSig, extWindow, poolOf, readAnswer, readExt, remapPid, withBelow, withExt, type ExtSeat, type Office, type OrgFile } from '../src/core/org';
import { analysesWaiting, answerEach, extWaiting, makeAnswer, readAnswerBytes, takeAnswerBytes, writeAnswer, type AnswerEnv, type ExtOf } from '../src/main/features/org/receipts';
import { pollFolderAsync } from '../src/main/features/org/service';
import { fakePeople } from './fixtures';
import { WASM } from './support/desk-sync-world';

vi.mock('electron', () => ({ ipcMain: { handle: () => {} }, app: { isPackaged: false, getPath: () => os.tmpdir(), setPath: () => {}, getVersion: () => '1.0.0' } }));

const DAY = '2026-12-16';
const ctx: Ctx = { today: DAY, newId: () => 'x1' };
const UNIT: Office = { id: 'un-1', level: 'unit', name: 'Μονάδα' };
const A: Office = { id: 'co-a', level: 'company', name: '1ος Λόχος' };
const B: Office = { id: 'co-b', level: 'company', name: '2ος Λόχος' };
const win = extWindow(DAY);

const BLOCK: BlockDef = { id: 'u1', kind: 'th', name: 'ΦΡΟΥΡΑ ΜΟΝΑΔΑΣ', armed: false, custom: true, posts: [1, 2, 3, 4].map((i) => ({ k: 'u1s' + i, label: 'Θ' + i, short: 'Θ' + i, ...(i === 4 && { hrs: '08:00-10:00' }) })) };
const soldiers = (n: number) => fakePeople(n).map((p) => ({ ...p, post: null, si: 'Ι1', rank: 'ΣΤΡ' }));
/** The unit: own soldier 1, a man of A (3), two of B (2, 4), a cadre seat, and a seat before the window. */
const unit = (): AppState => {
  const s = emptyState();
  return {
    ...s,
    people: soldiers(2),
    settings: { ...s.settings, blocks: [BLOCK] },
    guards: {
      [DAY]: { u1s1: remapPid(0, 3), u1s2: remapPid(1, 2), u1s3: 1, u1s4: remapPid(0, 4) },
      '2026-12-17': { u1s1: -5, u1s2: remapPid(0, 3) },
      '2026-10-01': { u1s1: remapPid(0, 3) },
    },
  };
};
const company = (n: number): AppState => ({ ...emptyState(), people: soldiers(n) });
const rowsA = (): ExtSeat[] => extRows(unit(), 0, 'Μονάδα', win.from, win.to);

describe('extWindow and extRows', () => {
  it('the window runs from the 1st of last month to today + 60', () => {
    expect(win).toEqual({ from: '2026-11-01', to: '2027-02-14' });
    expect(extWindow('2026-01-10').from).toBe('2025-12-01');
  });
  it('only the men of that index, with the company ids, no cadre seat, none outside the window', () => {
    const rows = rowsA();
    expect(rows.map((r) => [r.d, r.pid])).toEqual([[DAY, 3], [DAY, 4], ['2026-12-17', 3]]);
    expect(extRows(unit(), 1, 'Μονάδα', win.from, win.to).map((r) => [r.d, r.pid])).toEqual([[DAY, 2]]);
    expect(extRows(unit(), 2, 'Μονάδα', win.from, win.to)).toEqual([]);
    expect(extRows(unit(), 0, 'Μονάδα', '2026-09-01', win.to).map((r) => r.d)).toContain('2026-10-01');
  });
  it('kind, label and hours of the seat; the unit\'s own service id is never sent down', () => {
    const u = unit();
    const [first, , third] = rowsA();
    const post = postBy(u, 'u1s1')!;
    expect(first).toEqual({ d: DAY, pid: 3, kind: 'th', l: postTxt(post) + ' · Μονάδα' });
    expect(rowsA()[1].h).toBe('08:00-10:00');
    expect(third.h).toBeUndefined();
    // the company counts the seat under its kind
    const co = { ...company(4), dutyLog: withExt(company(4), UNIT.id, [first], win.from, win.to) ?? {} };
    const stat = dutyStats(co).get(3)!;
    expect(stat.byKind.th).toBe(1);
    expect(stat.byKind['b:u1']).toBeUndefined(); // a foreign service id means nothing in the company's data
  });
  it('an armed seat says so (a: true), it reaches the duty log, and readExt keeps only a: true', () => {
    const u = { ...unit(), settings: { ...unit().settings, blocks: [{ ...BLOCK, armed: true }] } };
    const rows = extRows(u, 0, 'Μονάδα', win.from, win.to);
    expect(rows.every((r) => r.a === true)).toBe(true);
    expect(rowsA().some((r) => 'a' in r)).toBe(false);
    const log = withExt(company(4), UNIT.id, rows, win.from, win.to) ?? {};
    expect(log[DAY][0].a).toBe(true);
    const read = readExt({ ...win, rows: [{ ...rows[0] }, { ...rows[0], a: 'yes' }] })!;
    expect(read.rows.map((r) => r.a)).toEqual([true, undefined]);
    expect(extSig(rows)).not.toBe(extSig(rowsA()));
  });
});

describe('withExt and extSig', () => {
  const s0 = (): AppState => ({
    ...company(4),
    dutyLog: { [DAY]: [{ pid: 2, kind: 'op' }, { pid: 1, kind: 'th', x: 'other', l: 'Άλλο' }, { pid: 3, kind: 'th', x: UNIT.id, l: 'παλιά' }], '2026-09-01': [{ pid: 3, kind: 'th', x: UNIT.id, l: 'πολύ παλιά' }] },
  });
  it('replaces the entries of that office in the window; other offices, plain duties and old days stay', () => {
    const log = withExt(s0(), UNIT.id, rowsA(), win.from, win.to)!;
    expect(log[DAY].map((e) => [e.pid, e.x ?? null])).toEqual([[2, null], [1, 'other'], [3, UNIT.id], [4, UNIT.id]]);
    expect(log[DAY].at(-1)).toMatchObject({ kind: 'th', l: expect.stringContaining('Θ4'), h: '08:00-10:00' });
    expect(log['2026-12-17']).toHaveLength(1);
    expect(log['2026-09-01']).toHaveLength(1);
    expect(withExt(s0(), UNIT.id, [], win.from, win.to)![DAY].map((e) => e.pid)).toEqual([2, 1]);
  });
  it('the same ref when nothing changes', () => {
    const s1 = { ...s0(), dutyLog: withExt(s0(), UNIT.id, rowsA(), win.from, win.to) ?? {} };
    expect(withExt(s1, UNIT.id, [...rowsA()].reverse(), win.from, win.to)).toBe(s1.dutyLog);
    const c = company(2);
    expect(withExt(c, UNIT.id, [], win.from, win.to)).toBe(c.dutyLog);
  });
  it('extSig is "" for none, stable, and changes with the rows', () => {
    expect(extSig([])).toBe('');
    expect(extSig(rowsA())).toMatch(/^[0-9a-f]{8}$/);
    expect(extSig(rowsA())).toBe(extSig(JSON.parse(JSON.stringify(rowsA()))));
    expect(extSig(rowsA().slice(1))).not.toBe(extSig(rowsA()));
  });
});

describe('the answer field', () => {
  const meta = { v: 1 as const, kind: 'answer' as const, from: UNIT, to: A, at: '2026-12-16T10:00:00', appVersion: 't' };
  const said = { seq: null, needFull: true };
  it('is written only when given; present with no rows differs from missing', () => {
    expect('ext' in answerJson(meta, said)).toBe(false);
    const ext = { ...win, rows: rowsA() };
    expect(readAnswerBytes(makeAnswer(answerJson(meta, said, [], undefined, ext)))?.ext).toEqual(ext);
    expect(readAnswerBytes(makeAnswer(answerJson(meta, said, [], undefined, { ...win, rows: [] })))?.ext).toEqual({ ...win, rows: [] });
    expect(readAnswerBytes(makeAnswer(answerJson(meta, said)))?.ext).toBeUndefined();
  });
  it('readExt never throws and drops bad rows', () => {
    const good = rowsA()[0];
    for (const j of [undefined, null, 5, 'x', [], {}, { from: 'a', to: 'b', rows: [] }, { ...win, rows: 'x' }, { from: win.to, to: win.from, rows: [] }]) expect(readExt(j)).toBeUndefined();
    const bad = [null, 3, {}, { ...good, d: 'x' }, { ...good, pid: 0 }, { ...good, pid: 1.5 }, { ...good, kind: 'nope' }, { ...good, l: '' }, { ...good, d: '2020-01-01' }];
    expect(readExt({ ...win, rows: [...bad, { ...good, junk: 1 }] })).toEqual({ ...win, rows: [good] });
    expect(readAnswer({ ...answerJson(meta, said), ext: 'x' })?.ext).toBeUndefined();
  });
});

describe('the command takeExt', () => {
  const cmd = (rows: ExtSeat[], from = UNIT.id) => ({ t: 'takeExt' as const, from, fromName: 'Μονάδα', ext: { ...win, rows } });
  it('puts the seats in the duty log with the history text; refuses no change with NO_NEW_EXT', () => {
    const r1 = apply(company(5), cmd(rowsA()), ctx);
    expect(r1.text).toBe('Υπηρεσίες Μονάδας: 3 θέσεις από «Μονάδα» (3 νέες)');
    expect(r1.state.dutyLog[DAY].map((e) => [e.pid, e.x])).toEqual([[3, UNIT.id], [4, UNIT.id]]);
    expect(() => apply(r1.state, cmd(rowsA()), ctx)).toThrow(NO_NEW_EXT);
    const r2 = apply(r1.state, cmd([rowsA()[0], { ...rowsA()[0], pid: 5, d: '2026-12-18' }]), ctx);
    expect(r2.text).toBe('Υπηρεσίες Μονάδας: 2 θέσεις από «Μονάδα» (1 νέες, 2 έφυγαν)');
    expect(apply(r2.state, cmd([]), ctx).text).toBe('Υπηρεσίες Μονάδας: 0 θέσεις από «Μονάδα» (2 έφυγαν)');
  });
  it('never inside an order or a proposal', () => {
    const inner = cmd(rowsA());
    expect(() => apply(company(5), { t: 'propose', to: 'd2', toName: 'Β', cmd: inner as never, why: 'γιατί' } as never, ctx)).toThrow();
    const o = { id: 'o1', at: DAY + 'T09:00', to: A.id, toName: A.name, cmd: inner, text: 'Υπηρεσίες' };
    const r = apply(company(5), { t: 'takeOrders', from: UNIT.id, fromName: 'Μονάδα', orders: [o as never] }, ctx);
    expect(r.state.dutyLog).toEqual({});
    expect((r.state.ordersIn as { ok: boolean }[])[0].ok).toBe(false);
  });
  it('ONE undo puts the log back (real Store, runCmd), and the command is not cut by the desk guard', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gi-ext-'));
    const st = new Store(dir, WASM);
    await st.open();
    st.commit({ ...company(5), settings: st.state.settings });
    setStore(st);
    const { onCommandApplied } = await import('../src/main/features/commands');
    onCommandApplied(() => {});
    const { runCmd } = await import('../src/main/features/commands/service');
    expect(runCmd(cmd(rowsA()) as never)).toMatchObject({ ok: true, text: 'Υπηρεσίες Μονάδας: 3 θέσεις από «Μονάδα» (3 νέες)' });
    expect(liveStore.state.dutyLog[DAY]).toHaveLength(2);
    liveStore.revert((liveStore.lastUndoable() as NonNullable<ReturnType<typeof liveStore.lastUndoable>>).patch);
    expect(liveStore.state.dutyLog).toEqual({});
    liveStore.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
});

describe('answers of a unit with two children', () => {
  const child = (o: Office) => ({ ...o, seq: { base: 'b', n: 3 }, answered: { at: '2026-12-16T09:00:00', place: 'folder' as const, base: 'b', n: 3 } });
  const org = (extra: Partial<OrgFile> = {}): OrgFile => ({ self: UNIT, children: [child(A), child(B)], remindDays: 1, ...extra });
  const extOf = (s: AppState): ExtOf => (id) => { const i = [A.id, B.id].indexOf(id); return i < 0 ? undefined : { ...win, rows: extRows(s, i, UNIT.name, win.from, win.to) }; };
  it('each child gets its own rows, with its own company ids', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'l44-'));
    const w = answerEach(dir, org(), [A.id, B.id], '2026-12-16T10:00:00', 't', [], undefined, extOf(unit()));
    const got = Object.fromEntries(w.map((x) => [x.id, readAnswerBytes(fs.readFileSync(x.file))?.ext?.rows.map((r) => [r.d, r.pid])]));
    expect(got).toEqual({ [A.id]: [[DAY, 3], [DAY, 4], ['2026-12-17', 3]], [B.id]: [[DAY, 2]] });
    const plain = writeAnswer(dir, org(), A.id, '2026-12-16T10:00:09', 't');
    expect(plain.ok && readAnswerBytes(fs.readFileSync(plain.file))?.ext).toBeUndefined(); // no ext given = no field
    fs.rmSync(dir, { recursive: true, force: true });
  });
  it('extWaiting: after a fill changes seats; none after a no-op; none for a child never answered', () => {
    const u0 = unit();
    const marked = (s: AppState): OrgFile => org({ children: [A, B].map((o) => ({ ...child(o), answered: { ...child(o).answered, ...(extSig(extOf(s)(o.id)!.rows) && { ext: extSig(extOf(s)(o.id)!.rows) }) } })) });
    expect(extWaiting(marked(u0), extOf(u0))).toEqual([]);
    const u1 = { ...u0, guards: { ...u0.guards, '2026-12-18': { u1s1: remapPid(1, 7) } } };
    expect(extWaiting(marked(u0), extOf(u1))).toEqual([B.id]);
    expect(extWaiting(marked(u0), extOf({ ...u0, guards: { ...u0.guards } }))).toEqual([]);
    expect(extWaiting(org({ children: [A, B] }), extOf(u0))).toEqual([]);
    expect(analysesWaiting(marked(u0), [])).toEqual([]);
  });
  it('the poll writes ONE more answer when the seats changed, none when they did not, and marks it', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'l44p-'));
    const env = { dataDir: dir } as never;
    let u = unit();
    const out = () => ({ at: () => '2026-12-16T10:00:00', appVersion: 't', orders: () => [], ext: () => extOf(u) });
    const first = await pollFolderAsync(env, org(), dir, (async () => null) as never, undefined, out());
    expect(first.answered.length).toBe(2); // both children differ from the empty mark
    expect(first.org.children.map((c) => c.answered?.ext)).toEqual([extSig(rowsA()), extSig(extOf(u)(B.id)!.rows)]);
    expect((await pollFolderAsync(env, first.org, dir, (async () => null) as never, undefined, out())).answered).toEqual([]);
    u = { ...u, guards: { ...u.guards, '2026-12-18': { u1s1: remapPid(1, 7) } } };
    const next = await pollFolderAsync(env, first.org, dir, (async () => null) as never, undefined, { ...out(), at: () => '2026-12-16T10:05:00' });
    expect(next.answered).toHaveLength(1);
    expect(readAnswerBytes(fs.readFileSync(next.answered[0]))?.meta.to.id).toBe(B.id);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});

describe('round trip: unit fill -> answer -> company -> copy back to the unit', () => {
  it('the company says «Ήδη … · Μονάδα», does not place him that day, and the pool counts nothing twice', async () => {
    const u = unit();
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'l44r-'));
    const orgU: OrgFile = { self: UNIT, children: [{ ...A, seq: { base: 'b', n: 3 } }], remindDays: 1 };
    const w = writeAnswer(dir, orgU, A.id, '2026-12-16T10:00:00', 't', [], undefined, (id) => (id === A.id ? { ...win, rows: extRows(u, 0, UNIT.name, win.from, win.to) } : undefined));
    expect(w.ok).toBe(true);
    let co = company(10);
    const orgC: OrgFile = { self: A, parent: UNIT, children: [], remindDays: 1 };
    const env: AnswerEnv = {
      head: async () => ({ base: 'b', next: 5 }),
      prune: () => {},
      ext: (from, ext) => {
        try { co = apply(co, { t: 'takeExt', from: from.id, fromName: from.name, ext }, ctx).state; } catch (e) { return (e as Error).message === NO_NEW_EXT ? { ok: true } : { ok: false, error: (e as Error).message }; }
        return { ok: true };
      },
    };
    const bytes = fs.readFileSync(w.ok ? w.file : '');
    await takeAnswerBytes(orgC, bytes, env);
    const label = postTxt(postBy(u, 'u1s1')!) + ' · Μονάδα';
    expect(alreadyOn(co, DAY, 3, 'th1')).toBe('Ήδη ' + label);
    await takeAnswerBytes(orgC, bytes, env); // the same answer again changes nothing and does not fail
    const filled = fillDay(co, DAY);
    expect(Object.values(filled.guards[DAY] ?? {})).not.toContain(3);
    expect(Object.values(filled.guards[DAY] ?? {})).not.toContain(4);
    // the company copy comes back up: the pool leaves the unit's own seats out, so he counts once in the unit
    const pool = poolOf(A, 0, { ...co, guards: filled.guards }, win.from, win.to, UNIT.id);
    expect((pool.duties[DAY] ?? []).some((d) => d.pid === remapPid(0, 3))).toBe(false);
    expect(dutyStats(withBelow(u, [pool])).get(remapPid(0, 3))?.total).toBe(3); // 16/12, 17/12 and 01/10, once each: the copy that came back adds nothing
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
