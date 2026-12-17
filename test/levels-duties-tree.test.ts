// biome-ignore-all format: dense test code, one line per check
// L5.6: unit duties over every level: stable slots of `below` offices, the pool of offices further below, the seats going down
// the tree (rows marked `o`, `splitExt`, `extDown`, forwarded answers) and the words of the picker. A flat office stays byte-identical.
import { describe, expect, it, vi } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { apply, type Ctx } from '../src/shared/commands';
import { Store } from '../src/main/db';
import { writeJson } from '../src/main/files';
import { loadOrg, saveOrg } from '../src/main/features/org/orgDisk';
import { poolsOf } from '../src/main/shared/db/pool';
import { extWaiting, makeAnswer, readAnswerBytes, takeAnswerBytes, writeAnswer, type AnswerEnv, type ExtOf } from '../src/main/features/org/receipts';
import { BELOW_FIRST, MAX_SLOT, answerJson, poolOf, belowTargets, extRows, extSig, extTree, extToChild, extWindow, officeLabelOf, readOrg, readSlots, remapPid, slotOf, splitExt, withExtDown, withSlots, type BelowOffice, type ChildOffice, type ExtPayload, type OrgFile } from '../src/core/org';
import type { BlockDef } from '../src/core/model/duty';
import { emptyState, type AppState } from '../src/core/model/state';
import { aboveOn, fromFar } from '../src/core/duty/fromAbove';
import { aboveTask } from '../src/renderer/pages/today/model/aboveTask';
import type { Nav } from '../src/renderer/shared/model';
import { fakePeople } from './fixtures';
import { WASM } from './support/desk-sync-world';

vi.mock('electron', () => ({ ipcMain: { handle: () => {} }, app: { isPackaged: false, getPath: () => os.tmpdir(), setPath: () => {}, getVersion: () => '1.0.0' } }));

const DAY = '2026-12-16';
const ctx: Ctx = { today: DAY, newId: () => 'x1' };
const win = extWindow(DAY);
const at = '2026-12-16T10:00:00';
const seq = { base: 'b', n: 3 };
const kid = (id: string, name: string): ChildOffice => ({ id, level: 'company', name, seq, answered: { at, place: 'folder', base: 'b', n: 3 } });
const low = (id: string, name: string, up: string, via: string): BelowOffice => ({ id, level: 'company', name, up, via, seq });
const BLOCK: BlockDef = { id: 'u1', kind: 'th', name: 'ΦΡΟΥΡΑ ΜΟΝΑΔΑΣ', armed: false, custom: true, posts: [1, 2].map((i) => ({ k: 'u1s' + i, label: 'Θ' + i, short: 'Θ' + i })) };
const soldiers = (n: number) => fakePeople(n).map((p) => ({ ...p, post: null, si: 'Ι1', rank: 'ΣΤΡ' }));
const withGuards = (guards: AppState['guards']): AppState => { const s = emptyState(); return { ...s, people: soldiers(8), settings: { ...s.settings, blocks: [BLOCK] }, guards }; };
const tmp = (p: string) => fs.mkdtempSync(path.join(os.tmpdir(), p));

// ---- 1. flat office: every byte as today
describe('a flat office is unchanged', () => {
  const flat: OrgFile = { self: { id: 'U', level: 'unit', name: 'Μονάδα' }, children: [kid('c1', '1ος Λόχος'), kid('c2', '2ος Λόχος')], remindDays: 1 };
  const s = withGuards({ [DAY]: { u1s1: remapPid(0, 3), u1s2: remapPid(1, 2) }, '2026-12-17': { u1s1: 1 } });
  it('no slots: withSlots gives the same object, readOrg keeps no slots and no extDown', () => {
    expect(withSlots(flat)).toBe(flat);
    const back = readOrg(JSON.parse(JSON.stringify(flat)), () => 'x');
    expect(back).toEqual(flat);
    expect('slots' in back || back.children.some((c) => 'extDown' in c)).toBe(false);
  });
  it('extToChild is exactly extRows; extTree too; no row has `o`; splitExt and withExtDown change nothing', () => {
    const rows = extRows(s, 0, 'Μονάδα', win.from, win.to);
    expect(extTree(flat, s, 'c1', 'Μονάδα', win.from, win.to)).toEqual(rows);
    const payload = extToChild(flat, s, 'c1', win.from, win.to)!;
    expect(JSON.stringify(payload)).toBe(JSON.stringify({ from: win.from, to: win.to, rows }));
    expect(JSON.stringify(payload)).not.toContain('"o"');
    expect(extToChild(flat, s, 'nobody', win.from, win.to)).toBeUndefined();
    expect(splitExt(flat, payload, 'U')).toEqual({ own: payload, down: {} });
    expect(splitExt(flat, payload, 'U').own).toBe(payload);
    expect(withExtDown(flat, {})).toBe(flat);
  });
  it('the answer bytes are the same with extToChild as with extRows', () => {
    const meta = { v: 1 as const, kind: 'answer' as const, from: flat.self, to: { id: 'c1', level: 'company' as const, name: '1ος Λόχος' }, at, appVersion: 't' };
    const a = answerJson(meta, { seq, needFull: false }, [], undefined, extToChild(flat, s, 'c1', win.from, win.to));
    const b = answerJson(meta, { seq, needFull: false }, [], undefined, { from: win.from, to: win.to, rows: extRows(s, 0, 'Μονάδα', win.from, win.to) });
    expect(makeAnswer(a).equals(makeAnswer(b))).toBe(true);
  });
  it('saveOrg writes the same file as before (no `slots`)', () => {
    const dir = tmp('l56-flat-');
    saveOrg(dir, flat);
    const direct = path.join(dir, 'direct.json');
    writeJson(direct, flat);
    expect(fs.readFileSync(path.join(dir, 'org.json'), 'utf8')).toBe(fs.readFileSync(direct, 'utf8'));
    expect(loadOrg(dir)).toEqual(flat);
    fs.rmSync(dir, { recursive: true, force: true });
  });
  it('the pool of a flat office has no `via` and an index = the place in children', async () => {
    const dir = tmp('l56-pool0-');
    const st = new Store(dir, WASM); await st.open(); st.commit({ ...st.state, people: soldiers(3) }); st.flush();
    const db = fs.readFileSync(path.join(dir, 'ilh.db'));
    const data = tmp('l56-data0-');
    for (const id of ['c1', 'c2']) { fs.mkdirSync(path.join(data, 'orgs', id), { recursive: true }); fs.writeFileSync(path.join(data, 'orgs', id, 'ilh.db'), db); }
    const pools = await poolsOf(data, WASM, flat.children, DAY, 'U');
    expect(pools.map((p) => p.index)).toEqual([0, 1]);
    expect(JSON.stringify(pools)).not.toContain('"via"');
    expect(belowTargets(flat)).toEqual([]);
    fs.rmSync(dir, { recursive: true, force: true }); fs.rmSync(data, { recursive: true, force: true });
  }, 60_000);
});

// ---- 2. stable slots
describe('withSlots and slotOf', () => {
  const base = (below: BelowOffice[], slots?: Record<string, number>): OrgFile => ({ self: { id: 'U', level: 'unit', name: 'Μ' }, children: [kid('c1', 'Α'), kid('c2', 'Β')], below, remindDays: 1, ...(slots && { slots }) });
  const d = (id: string, up = 'c1') => low(id, id, up, up);
  it('the first below office gets 100, the next 101; a child keeps its place; unknown is null', () => {
    const o = withSlots(base([d('d1'), d('d2', 'c2')]));
    expect(o.slots).toEqual({ d1: BELOW_FIRST, d2: BELOW_FIRST + 1 });
    expect([slotOf(o, 'c1'), slotOf(o, 'c2'), slotOf(o, 'd1'), slotOf(o, 'd2'), slotOf(o, 'zz')]).toEqual([0, 1, 100, 101, null]);
    expect(withSlots(o)).toBe(o);
  });
  it('a slot does not change when below is reordered, rebuilt or an office leaves; its number is never given again', () => {
    const o1 = withSlots(base([d('d1'), d('d2')]));
    const o2 = withSlots({ ...o1, below: [d('d2'), d('d1')] }); // the tree of the child came in another order
    expect(o2.slots).toEqual(o1.slots);
    const o3 = withSlots({ ...o2, below: [d('d2'), d('d3')] }); // d1 left, d3 came
    expect(o3.slots).toEqual({ d1: 100, d2: 101, d3: 102 });
    const o4 = withSlots({ ...o3, below: [d('d3'), d('d1')] }); // d1 is back: it gets its old number
    expect(slotOf(o4, 'd1')).toBe(100);
  });
  it('readSlots keeps only whole numbers from 100 to MAX_SLOT, each number once; pids stay under 2^31', () => {
    expect(readSlots({ a: 100, b: 100, c: 99, d: 1.5, e: MAX_SLOT + 1, f: 'x', g: 2000 })).toEqual({ a: 100, g: 2000 });
    expect(readSlots({ a: 5 })).toBeUndefined();
    expect(readSlots([100])).toBeUndefined();
    expect(Math.abs(remapPid(MAX_SLOT, 999_999))).toBeLessThan(2 ** 31);
    const read = readOrg({ ...base([d('d1')]), slots: { d1: 100, z: 7 } }, () => 'x');
    expect(read.slots).toEqual({ d1: 100 });
  });
  it('saveOrg gives the slots before the file is written, and they survive a reload', () => {
    const dir = tmp('l56-slots-');
    saveOrg(dir, base([d('d1'), d('d2')]));
    expect(loadOrg(dir).slots).toEqual({ d1: 100, d2: 101 });
    saveOrg(dir, { ...loadOrg(dir), below: [d('d2')] });
    expect(loadOrg(dir).slots).toEqual({ d1: 100, d2: 101 });
    fs.rmSync(dir, { recursive: true, force: true });
  });
});

// ---- 3. unit > c1 > d1
const UNIT_ORG = (): OrgFile => withSlots({ self: { id: 'U', level: 'unit', name: 'Μονάδα' }, children: [kid('c1', '1ος Λόχος')], below: [low('d1', '2η Διμοιρία', 'c1', 'c1')], remindDays: 1 });

describe('the pool of an office further below', () => {
  it('index = its slot, via = the name of its child, the picker says «2η Διμοιρία (1ος Λόχος)»', async () => {
    const dir = tmp('l56-pool-');
    const st = new Store(dir, WASM); await st.open(); st.commit({ ...st.state, people: soldiers(4) }); st.flush();
    const db = fs.readFileSync(path.join(dir, 'ilh.db'));
    const data = tmp('l56-data-');
    for (const id of ['c1', 'd1']) { fs.mkdirSync(path.join(data, 'orgs', id), { recursive: true }); fs.writeFileSync(path.join(data, 'orgs', id, 'ilh.db'), db); }
    const org = UNIT_ORG();
    const pools = await poolsOf(data, WASM, org.children, DAY, 'U', belowTargets(org));
    expect(pools.map((p) => [p.id, p.index, p.via])).toEqual([['c1', 0, undefined], ['d1', 100, '1ος Λόχος']]);
    expect(pools[1].people.every((p) => p.id >= 101_000_000 && p.id < 102_000_000)).toBe(true);
    expect(officeLabelOf(pools, pools[1].people[0].id)).toBe('2η Διμοιρία (1ος Λόχος)');
    expect(officeLabelOf(pools, pools[0].people[0].id)).toBe('1ος Λόχος');
    expect(officeLabelOf(pools, 3)).toBeUndefined();
    const again = await poolsOf(data, WASM, org.children, DAY, 'U', belowTargets(org));
    expect(again).toEqual(pools);
    // the same office as a direct child gets another index: the cache file of its pool is not reused with the old index
    const asChild = await poolsOf(data, WASM, [...org.children, { id: 'd1', level: 'company', name: '2η Διμοιρία' }], DAY, 'U');
    expect(asChild.map((p) => [p.id, p.index, p.via])).toEqual([['c1', 0, undefined], ['d1', 1, undefined]]);
    fs.rmSync(dir, { recursive: true, force: true }); fs.rmSync(data, { recursive: true, force: true });
  }, 60_000);
});

/** One answer from `parent` (its org file, its state) to `child` and the child taking it: its dutyLog changes through `takeExt`. */
async function hop(parentOrg: OrgFile, parentState: AppState, childId: string, childOrg: OrgFile, childState: AppState) {
  const dir = tmp('l56-hop-');
  const w = writeAnswer(dir, parentOrg, childId, at, 't', [], undefined, (id) => extToChild(withSlots(parentOrg), parentState, id, win.from, win.to));
  if (!w.ok) throw new Error(w.error);
  const bytes = fs.readFileSync(w.file);
  fs.rmSync(dir, { recursive: true, force: true });
  let state = childState;
  const env: AnswerEnv = {
    head: async () => ({ base: 'b', next: 5 }),
    prune: () => {},
    ext: (from, ext) => {
      try {
        const out = apply(state, { t: 'takeExt', from: from.id, fromName: from.name, ext }, ctx);
        state = out.state;
        return { ok: true, text: out.text };
      } catch { /* nothing new */ }
      return { ok: true };
    },
  };
  const r = await takeAnswerBytes(childOrg, bytes, env);
  if (!r.ok) throw new Error(r.error);
  return { org: r.org, state, ext: readAnswerBytes(bytes)?.ext as ExtPayload, text: r.text };
}
const co = (): AppState => ({ ...emptyState(), people: soldiers(8) });

describe('a unit seat held by a platoon man goes down through the company', () => {
  const unitState = () => withGuards({ [DAY]: { u1s1: remapPid(100, 5), u1s2: remapPid(0, 3) } });
  it('the answer to c1 has the row with o: d1; c1 keeps it in extDown and writes nothing of it in its data', async () => {
    const org = UNIT_ORG();
    const c1: OrgFile = { self: { id: 'c1', level: 'company', name: '1ος Λόχος' }, parent: org.self, children: [kid('d1', '2η Διμοιρία')], remindDays: 1 };
    const r = await hop(org, unitState(), 'c1', c1, co());
    expect(r.ext.rows.map((x) => [x.pid, x.o])).toEqual([[3, undefined], [5, 'd1']]);
    expect(Object.values(r.state.dutyLog[DAY] ?? {}).map((e) => e.pid)).toEqual([3]); // man 5 is not c1's soldier
    expect(r.org.children[0].extDown?.rows.map((x) => [x.pid, x.o])).toEqual([[5, undefined]]);
    // c1 answers d1: the forwarded row has no `o`, keeps its label «… · Μονάδα»
    const toD1 = extToChild(r.org, r.state, 'd1', win.from, win.to)!;
    expect(toD1.rows.map((x) => [x.pid, x.o, x.l.endsWith(' · Μονάδα')])).toEqual([[5, undefined, true]]);
    const d1: OrgFile = { self: { id: 'd1', level: 'company', name: '2η Διμοιρία' }, parent: c1.self, children: [], remindDays: 1 };
    const t = await hop(r.org, r.state, 'd1', d1, co());
    expect(t.state.dutyLog[DAY]).toEqual([expect.objectContaining({ pid: 5, x: 'c1', kind: 'th' })]);
    expect(t.org.children).toEqual([]);
  });
});

// ---- 4 + 5. brigade > unit > company > platoon, and the window
describe('two steps down, and the window', () => {
  const B = { id: 'B', level: 'brigade' as const, name: 'Ταξιαρχία' };
  const U = { id: 'U', level: 'unit' as const, name: 'Μονάδα' };
  const C = { id: 'C', level: 'company' as const, name: 'Λόχος' };
  const P = { id: 'P', level: 'company' as const, name: 'Διμοιρία' };
  const orgB = (): OrgFile => withSlots({ self: B, children: [{ ...U, seq, answered: { at, place: 'folder' as const } }], below: [low('C', 'Λόχος', 'U', 'U'), low('P', 'Διμοιρία', 'C', 'U')], remindDays: 1 });
  const orgU = (): OrgFile => ({ self: U, parent: B, children: [kid('C', 'Λόχος')], below: [low('P', 'Διμοιρία', 'C', 'C')], remindDays: 1 });
  const orgC = (): OrgFile => ({ self: C, parent: U, children: [kid('P', 'Διμοιρία')], remindDays: 1 });
  const orgP = (): OrgFile => ({ self: P, parent: C, children: [], remindDays: 1 });
  const seats = (guards: AppState['guards']) => withGuards(guards);

  it('the row reaches the platoon through two forwards; the middle offices count nothing', async () => {
    const b = orgB();
    expect(slotOf(b, 'P')).toBe(101);
    // the words name the office right above the platoon (the company), not the unit the seat travels through
    expect(belowTargets(b).map((t) => [t.office.id, t.via])).toEqual([['C', 'Μονάδα'], ['P', 'Λόχος']]);
    const stateB = seats({ [DAY]: { u1s1: remapPid(101, 7) } });
    const u = await hop(b, stateB, 'U', orgU(), co());
    expect(u.ext.rows).toEqual([expect.objectContaining({ pid: 7, o: 'P' })]);
    expect(u.state.dutyLog).toEqual({});
    expect(u.org.children[0].extDown?.rows[0]).toMatchObject({ pid: 7, o: 'P' });
    // L5.7 (test by use): an answer that brings only seats for offices below says so, not «δεν άλλαξε κάτι»
    expect(u.text).toContain('Θέσεις για τα γραφεία κάτω από εσένα: 1.');
    expect(u.text).not.toContain('παλιά');
    const c = await hop(u.org, u.state, 'C', orgC(), co());
    expect(c.ext.rows).toEqual([expect.objectContaining({ pid: 7, o: 'P' })]);
    expect(c.state.dutyLog).toEqual({});
    expect(c.org.children[0].extDown?.rows[0]).toEqual(expect.not.objectContaining({ o: expect.anything() }));
    const p = await hop(c.org, c.state, 'P', orgP(), co());
    expect(p.state.dutyLog[DAY]).toEqual([expect.objectContaining({ pid: 7, x: 'C', u: 'B' })]);
    expect(p.text).not.toContain('παλιά'); // the line says what the platoon took
    // the brigade's pool of the platoon copy does not count the brigade's own seat a second time; the company sees it as a duty
    const copy: AppState = { ...p.state, people: co().people };
    const keyOf = (selfId: string) => poolOf({ id: 'P', level: 'company', name: 'Διμοιρία' }, 101, copy, win.from, win.to, selfId).duties[DAY] ?? [];
    expect(keyOf('B')).toEqual([]);
    expect(keyOf('U')).toHaveLength(1);
    // the platoon's screens say «γραφεία πάνω από εσένα»: the seat is not the company's
    expect(fromFar(aboveOn(p.state, DAY))).toBe(true);
    expect(aboveTask(p.state, DAY, { go: () => {} } as unknown as Nav, { level: 'company' })[0].title).toBe('Αύριο 1 άτομο σε υπηρεσίες γραφείων πάνω από εσένα');
    expect(fromFar(aboveOn(c.state, DAY))).toBe(false);
  });

  it('a forwarded list replaces the old one: a seat removed above disappears below on the next answer', async () => {
    const b = orgB();
    const first = seats({ [DAY]: { u1s1: remapPid(101, 7), u1s2: remapPid(101, 6) } });
    const u1 = await hop(b, first, 'U', orgU(), co());
    const c1 = await hop(u1.org, u1.state, 'C', orgC(), co());
    const p1 = await hop(c1.org, c1.state, 'P', orgP(), co());
    expect(p1.state.dutyLog[DAY]).toHaveLength(2);
    // the brigade takes one seat back: every middle office replaces its list, the platoon drops the man
    const second = seats({ [DAY]: { u1s1: remapPid(101, 7) } });
    const u2 = await hop(b, second, 'U', u1.org, u1.state);
    expect(u2.org.children[0].extDown?.rows.map((x) => x.pid)).toEqual([7]);
    const c2 = await hop(u2.org, u2.state, 'C', c1.org, c1.state);
    expect(c2.org.children[0].extDown?.rows.map((x) => x.pid)).toEqual([7]);
    const p2 = await hop(c2.org, c2.state, 'P', orgP(), p1.state);
    expect(p2.state.dutyLog[DAY]).toEqual([expect.objectContaining({ pid: 7 })]);
    // nothing left above: extDown goes away and the platoon log is empty
    const u3 = await hop(b, seats({}), 'U', u2.org, u2.state);
    expect(u3.org.children[0].extDown).toBeUndefined();
    const c3 = await hop(u3.org, u3.state, 'C', c2.org, c2.state);
    expect(c3.org.children[0].extDown).toBeUndefined();
    const p3 = await hop(c3.org, c3.state, 'P', orgP(), p2.state);
    expect(p3.state.dutyLog).toEqual({});
  });

  it('a row for an office this one does not know is dropped', () => {
    const o = orgU();
    const row = { d: DAY, pid: 1, kind: 'th' as const, l: 'Χ · Μ' };
    const split = splitExt(o, { ...win, rows: [{ ...row, o: 'nobody' }, { ...row, o: 'P' }, { ...row, pid: 2, o: 'U' }] }, 'B');
    expect(split.own.rows.map((x) => [x.pid, x.o])).toEqual([[2, undefined]]);
    expect(Object.keys(split.down)).toEqual(['C']);
    expect(split.down.C.rows.map((x) => [x.o, x.u])).toEqual([['P', 'B']]);
    expect(split.own.rows[0].u).toBeUndefined();
  });

  it('extWaiting answers the child again when only the forwarded rows changed', () => {
    const row = { d: DAY, pid: 7, kind: 'th' as const, l: 'Χ · Μ' };
    const c = orgC();
    const withFwd: OrgFile = { ...c, children: [{ ...c.children[0], extDown: { ...win, rows: [row] } }] };
    const s = seats({});
    const marked: OrgFile = { ...withFwd, children: [{ ...withFwd.children[0], answered: { at, place: 'folder', ext: extSig(extToChild(withFwd, s, 'P', win.from, win.to)?.rows ?? []) } }] };
    const extOf = (o: OrgFile): ExtOf => (id) => extToChild(o, s, id, win.from, win.to);
    expect(extWaiting(marked, extOf(marked))).toEqual([]);
    const changed: OrgFile = { ...marked, children: [{ ...marked.children[0], extDown: { ...win, rows: [] } }] };
    expect(extWaiting(marked, extOf(changed))).toEqual(['P']);
  });
});
