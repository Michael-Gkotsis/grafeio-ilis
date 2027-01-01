// biome-ignore-all format: dense test code, one line per check
// L3.5a: «Εντολή» of the office above to an office below: the readers, the three commands, the answer file that carries orders,
// a real round trip unit <-> company through a shared folder, and the desks of a company (main writes in an area of another desk).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import { Store } from '../src/main/db';
import { setStore, store as liveStore } from '../src/main/app/state';
import { setDeskOrg } from '../src/main/app/deskGuard';
import { KV_ENTRIES, KV_KEYS } from '../src/main/shared/db/kv';
import { SCHEMA_VERSION } from '../src/main/shared/db/schema';
import { applyChangesFile } from '../src/main/shared/db/applyChanges';
import { peekJournal } from '../src/main/shared/db/journalPeek';
import { orderTryOn, ordersDoneOf } from '../src/main/shared/db/orders';
import { sendPackage } from '../src/main/features/org/sendPack';
import { pollFolderAsync, takeFilesAsync } from '../src/main/features/org/service';
import { answerFilesIn, makeAnswer, readAnswerBytes, writeAnswer, type AnswerEnv } from '../src/main/features/org/receipts';
import { lineWords, maskChange, ordersWords, readAnswer, type Office, type Order, type OrgFile } from '../src/core/org';
import { MAX_ORDERS_IN_ANSWER, NO_NEW_ORDER, ORDERS_DONE_KEPT, ordersDue, pendingFor, pruneDone, pruneOrders, readOrders, readOrdersDone, type OrderDone } from '../src/core/org/orders';
import { MAX_CMD_BYTES } from '../src/core/org/proposals';
import type { AppState } from '../src/core/model/state';
import { fakeState } from './fixtures';
import { makeWorld, settle, WASM } from './support/desk-sync-world';

const handlers = new Map<string, (...a: unknown[]) => unknown>();
vi.mock('electron', () => ({ ipcMain: { handle: (ch: string, fn: (...a: unknown[]) => unknown) => handlers.set(ch, fn) }, app: { isPackaged: false, getPath: () => os.tmpdir(), setPath: () => {}, getVersion: () => '1.0.0' } }));

const D = '2026-12-16';
let n = 0;
const ctx: Ctx = { today: D, newId: () => 'q' + ++n };
const NIGHT: Command = { t: 'setNightTraining', date: D, on: true };
const HOLIDAY: Command = { t: 'setSettings', settings: { holidays: { '2026-12-30': 'Δοκιμή' } }, text: 'Αργία' };
const LEAVE = (pid: number): Command => ({ t: 'declare', cmd: { type: 'LEAVE', pids: [pid], from: '2026-12-20', to: '2026-12-22' } });
const base = (): AppState => fakeState(15);
const mk = (o: Partial<Order> = {}): Order => ({ id: 'o1', at: D + 'T09:00', to: 'co-1', toName: '1ος Λόχος', cmd: NIGHT, text: 'Άσκηση', ...o });
const send = (s: AppState, cmd: Command, o: Record<string, unknown> = {}) => apply(s, { t: 'sendOrder', to: 'co-1', toName: '1ος Λόχος', cmd, text: 'Κάτι', ...o } as Command, ctx);
const take = (s: AppState, orders: Order[]) => apply(s, { t: 'takeOrders', from: 'un-1', fromName: 'Μονάδα', orders }, ctx);

describe('readers and lists', () => {
  it('keep good entries, drop junk, never throw', () => {
    expect(readOrders(undefined)).toEqual([]);
    expect(readOrders('x')).toEqual([]);
    expect(readOrders([null, 5, {}, { id: 'a' }, { ...mk(), cmd: 'no' }, { ...mk(), at: 'bad' }, { ...mk(), to: '' }, { ...mk(), id: '' }])).toEqual([]);
    expect(readOrders([{ ...mk({ id: 'g', why: 'γιατί' }), junk: 1 }, 3])).toEqual([mk({ id: 'g', why: 'γιατί' })]);
    expect(readOrdersDone('x')).toEqual([]);
    const ok: OrderDone = { id: 'o1', from: 'un-1', fromName: 'Μονάδα', at: D + 'T10:00', text: 'Άσκηση', ok: false, why: 'Δεν βρέθηκε' };
    expect(readOrdersDone([{ ...ok, extra: 1 }, { ...ok, ok: 'yes' }, { ...ok, at: 'x' }, { ...ok, from: '' }, null])).toEqual([ok]);
  });
  it('pendingFor: the orders to that child not done yet, oldest first', () => {
    const l = [mk({ id: 'b', at: D + 'T11:00' }), mk({ id: 'a' }), mk({ id: 'c', to: 'co-2' }), mk({ id: 'd', at: D + 'T12:00' })];
    expect(pendingFor(l, 'co-1', []).map((o) => o.id)).toEqual(['a', 'b', 'd']);
    expect(pendingFor(l, 'co-1', ['a', 'zzz']).map((o) => o.id)).toEqual(['b', 'd']);
    expect(pendingFor(l, 'nobody', [])).toEqual([]);
  });
  it('pruneOrders keeps every order that is not confirmed and the newest 200 of the others', () => {
    const l = Array.from({ length: 230 }, (_, i) => mk({ id: 'x' + i, at: `2026-12-16T${String(Math.floor(i / 60)).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}` }));
    expect(pruneOrders(l)).toHaveLength(230); // nothing confirmed: all stay
    const out = pruneOrders(l, l.slice(0, 220).map((o) => o.id));
    expect(out).toHaveLength(210);
    expect(out.some((o) => o.id === 'x0')).toBe(false);
    expect(out.some((o) => o.id === 'x229')).toBe(true);
    expect(out.some((o) => o.id === 'x225')).toBe(true);
  });
  it('pruneDone keeps the newest 300', () => {
    const l: OrderDone[] = Array.from({ length: 320 }, (_, i) => ({ id: 'd' + i, from: 'u', fromName: 'U', at: `2026-12-16T${String(Math.floor(i / 60)).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}`, text: '', ok: true }));
    const out = pruneDone(l);
    expect(out).toHaveLength(ORDERS_DONE_KEPT);
    expect(out.some((d) => d.id === 'd0')).toBe(false);
    expect(out.some((d) => d.id === 'd319')).toBe(true);
  });
  it('ordersDue: orders waiting and no answer newer than the newest of them', () => {
    const o = [mk({ at: D + 'T09:05' })];
    expect(ordersDue(o, { id: 'co-1' })).toBe(true);
    expect(ordersDue(o, { id: 'co-1', answered: { at: D + 'T09:04:59' } })).toBe(true);
    expect(ordersDue(o, { id: 'co-1', answered: { at: D + 'T09:05:30' } })).toBe(true); // same minute: once more
    expect(ordersDue(o, { id: 'co-1', answered: { at: D + 'T09:06:00' } })).toBe(false);
    expect(ordersDue(o, { id: 'co-1', ordersDone: ['o1'] })).toBe(false);
    expect(ordersDue(o, { id: 'co-2' })).toBe(false);
  });
  it('is two kv keys with entries by id, at the end of the list', () => {
    expect(KV_KEYS.slice(-10)).toEqual(['ordersOut', 'ordersIn', 'ownFields', 'tableViews', 'roomPlans', 'deskClash', 'paperLog', 'weaponPlans', 'wishes', 'apart']); // L3.8 added one after them
    expect(KV_ENTRIES.ordersOut).toBe('ids');
    expect(KV_ENTRIES.ordersIn).toBe('ids');
  });
});

describe('sendOrder and cancelOrder (the office above)', () => {
  it('adds one order with the text main gave, and the history line', () => {
    const r = send(base(), HOLIDAY, { text: 'Αργία 30/12', why: ' πρώτα ' });
    const o = (r.state.ordersOut as Order[])[0];
    expect(o).toMatchObject({ to: 'co-1', toName: '1ος Λόχος', cmd: HOLIDAY, text: 'Αργία 30/12', why: 'πρώτα' });
    expect(o.id.startsWith('o')).toBe(true);
    expect(o.at).toMatch(/^2026-12-16T\d\d:\d\d$/);
    expect(r.text).toBe('Εντολή για «1ος Λόχος»: Αργία 30/12');
    expect(r.state.settings).toEqual(base().settings);
  });
  it('refuses an empty text, no office, a nested order or proposal, and a command that is too big', () => {
    expect(() => send(base(), NIGHT, { text: '  ' })).toThrow('Η εντολή δεν έχει κείμενο.');
    expect(() => send(base(), NIGHT, { to: '' })).toThrow('Διάλεξε γραφείο');
    for (const inner of [{ t: 'sendOrder', to: 'x', toName: 'x', cmd: NIGHT, text: 't' }, { t: 'cancelOrder', id: 'o' }, { t: 'takeOrders', from: 'a', fromName: 'a', orders: [] }, { t: 'propose', cmd: NIGHT, why: 'x', from: 'a', fromName: 'a', to: 'b', toName: 'b' }, { t: 'answerProposal', id: 'p', yes: true }] as Command[])
      expect(() => send(base(), inner)).toThrow('Μια εντολή δεν μπαίνει μέσα σε άλλη εντολή ή πρόταση.');
    const big: Command = { t: 'setSettings', settings: { unitName: 'x'.repeat(MAX_CMD_BYTES + 10) }, text: 't' };
    expect(() => send(base(), big)).toThrow('Η αλλαγή είναι πολύ μεγάλη για πρόταση.');
  });
  it('cancelOrder takes one back; an unknown id is refused; confirmed ones are pruned by the ids main gives', () => {
    const s = send(base(), NIGHT).state;
    const id = (s.ordersOut as Order[])[0].id;
    expect(() => apply(s, { t: 'cancelOrder', id: 'zzz' }, ctx)).toThrow('Δεν βρέθηκε η εντολή');
    const c = apply(s, { t: 'cancelOrder', id }, ctx);
    expect(c.state.ordersOut).toEqual([]);
    expect(c.text).toBe('Πήρες πίσω την εντολή για «1ος Λόχος»');
    const many = { ...base(), ordersOut: Array.from({ length: 230 }, (_, i) => mk({ id: 'x' + i, at: `2026-12-16T${String(Math.floor(i / 60)).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}` })) } as AppState;
    const done = (many.ordersOut as Order[]).slice(0, 220).map((o) => o.id);
    expect(send(many, NIGHT, { done }).state.ordersOut).toHaveLength(211);
  });
});

describe('takeOrders (the office below)', () => {
  const ADD: Command = { t: 'addPerson', person: { rank: 'ΣΤΡ', spec: 'ΠΖ', last: 'ΝΕΟΦΕΡΤΟΣ', first: 'ΑΛΦΑΣ', father: 'Χ', asm: '999', phone: '6999', room: 1, si: 'Ι1', post: null, role: null, essos: '', attached: false, notes: '' } as never };
  it('runs the new orders in order, ONE result, the line for each, the history line', () => {
    const r = take(base(), [mk({ id: 'o2', at: D + 'T10:00', cmd: HOLIDAY, text: 'Αργία' }), mk({ id: 'o1', text: 'Άσκηση' })]);
    expect(r.state.nightTraining?.[D]).toBeTruthy();
    expect(r.state.settings.holidays['2026-12-30']).toBe('Δοκιμή');
    expect((r.state.ordersIn as OrderDone[]).map((l) => [l.id, l.ok, l.from, l.fromName])).toEqual([['o1', true, 'un-1', 'Μονάδα'], ['o2', true, 'un-1', 'Μονάδα']]);
    expect(r.text).toBe('Από Μονάδα: 2 αλλαγές');
    expect(take(base(), [mk()]).text).toBe('Από Μονάδα: 1 αλλαγή');
  });
  it('skips the orders it has seen; with none new it refuses with a sentence main keeps quiet', () => {
    const s = take(base(), [mk()]).state;
    expect(() => take(s, [mk()])).toThrow(NO_NEW_ORDER);
    expect(() => take(base(), [])).toThrow(NO_NEW_ORDER);
    const r = take(s, [mk(), mk({ id: 'o3', cmd: HOLIDAY, text: 'Αργία' })]);
    expect((r.state.ordersIn as OrderDone[]).map((l) => l.id)).toEqual(['o1', 'o3']);
    const twice = take(base(), [mk(), mk()]); // the same id twice in one answer runs once
    expect(twice.state.ordersIn).toHaveLength(1);
  });
  it('an order that fails keeps the state of before it, is written with its reason, and the others go on', () => {
    const r = take(base(), [mk({ id: 'o1', cmd: LEAVE(99), text: 'Άδεια' }), mk({ id: 'o2', at: D + 'T09:01', cmd: NIGHT })]);
    expect(r.state.nightTraining?.[D]).toBeTruthy();
    expect(r.state.statuses).toEqual(base().statuses);
    const lines = r.state.ordersIn as OrderDone[];
    expect(lines[0]).toMatchObject({ id: 'o1', ok: false });
    expect(lines[0].why).toBeTruthy();
    expect(lines[1]).toMatchObject({ id: 'o2', ok: true });
    expect(r.text).toBe('Από Μονάδα: 1 αλλαγή, 1 δεν έγινε');
    const bad = take(base(), [mk({ cmd: { t: 'nothing' } })]);
    expect((bad.state.ordersIn as OrderDone[])[0]).toMatchObject({ ok: false });
    const nested = take(base(), [mk({ cmd: { t: 'sendOrder', to: 'x', toName: 'x', cmd: NIGHT, text: 't' } })]);
    expect((nested.state.ordersIn as OrderDone[])[0]).toMatchObject({ ok: false, why: 'Μια εντολή δεν μπαίνει μέσα σε άλλη εντολή ή πρόταση.' });
  });
  it('stamps the moves of an inner command: a new soldier gets the day of arrival', () => {
    const r = take(base(), [mk({ cmd: ADD, text: 'Νέος' })]);
    expect(r.state.people.find((p) => p.last === 'ΝΕΟΦΕΡΤΟΣ')?.inOn).toBe(D);
  });
  it('ONE undo puts ALL back (real Store, runCmd)', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gi-ord-'));
    const st = new Store(dir, WASM);
    await st.open();
    st.commit({ ...base(), settings: st.state.settings });
    setStore(st);
    const { onCommandApplied } = await import('../src/main/features/commands');
    onCommandApplied(() => {});
    const { runCmd } = await import('../src/main/features/commands/service');
    const was = liveStore.state;
    expect(runCmd({ t: 'takeOrders', from: 'un-1', fromName: 'Μονάδα', orders: [mk({ id: 'o1' }), mk({ id: 'o2', cmd: HOLIDAY, text: 'Αργία' })] })).toMatchObject({ ok: true, text: 'Από Μονάδα: 2 αλλαγές' });
    expect(liveStore.state.ordersIn).toHaveLength(2);
    const last = liveStore.lastUndoable() as NonNullable<ReturnType<typeof liveStore.lastUndoable>>;
    liveStore.revert(last.patch);
    expect(liveStore.state.nightTraining).toEqual(was.nightTraining);
    expect(liveStore.state.settings.holidays).toEqual(was.settings.holidays);
    expect(liveStore.state.ordersIn ?? []).toEqual([]);
    expect(runCmd({ t: 'takeOrders', from: 'un-1', fromName: 'Μονάδα', orders: [] })).toEqual({ ok: false, error: NO_NEW_ORDER });
    liveStore.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
});

describe('answers that carry orders', () => {
  const company: Office = { id: 'co-1', level: 'company', name: '1ος Λόχος' };
  const unit: Office = { id: 'un-1', level: 'unit', name: 'Μονάδα' };
  const meta = { v: 1 as const, kind: 'answer' as const, from: unit, to: company, at: '2026-12-16T10:00:00', appVersion: 't' };
  it('readAnswer keeps well-formed orders only; an answer of the older shape reads as before', () => {
    expect(readAnswer({ meta, seq: null, needFull: false })).toEqual({ meta, seq: null, needFull: false });
    expect(readAnswer({ meta, seq: null, needFull: false, orders: [] })).toEqual({ meta, seq: null, needFull: false });
    expect(readAnswer({ meta, seq: null, needFull: false, orders: 'x' })?.orders).toBeUndefined();
    expect(readAnswer({ meta, seq: null, needFull: false, orders: [mk(), { id: 'bad' }, null] })?.orders).toEqual([mk()]);
  });
  it('writeAnswer puts the pending orders of that child in, at most MAX; none when all are done', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gi-ordw-'));
    const org: OrgFile = { self: unit, children: [{ ...company, seq: { base: 'b', n: 3 } }], remindDays: 1 };
    const w = writeAnswer(dir, org, 'co-1', '2026-12-16T10:00:00', 't', [mk({ id: 'a' }), mk({ id: 'b', to: 'co-2' })]);
    if (!w.ok) throw new Error(w.error);
    expect(readAnswerBytes(fs.readFileSync(w.file))?.orders?.map((o) => o.id)).toEqual(['a']);
    const done: OrgFile = { ...org, children: [{ ...org.children[0], ordersDone: ['a'] }] };
    const w2 = writeAnswer(dir, done, 'co-1', '2026-12-16T10:00:01', 't', [mk({ id: 'a' })]);
    if (!w2.ok) throw new Error(w2.error);
    expect(readAnswerBytes(fs.readFileSync(w2.file))?.orders).toBeUndefined();
    const many = Array.from({ length: MAX_ORDERS_IN_ANSWER + 20 }, (_, i) => mk({ id: 'm' + i, at: `2026-12-16T${String(Math.floor(i / 60)).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}` }));
    const w3 = writeAnswer(dir, org, 'co-1', '2026-12-16T10:00:02', 't', many);
    if (!w3.ok) throw new Error(w3.error);
    const got = readAnswerBytes(fs.readFileSync(w3.file))?.orders ?? [];
    expect(got).toHaveLength(MAX_ORDERS_IN_ANSWER);
    expect(got[0].id).toBe('m0');
    // a child with no position still gets no answer, orders or not
    expect(writeAnswer(dir, { ...org, children: [company] }, 'co-1', '2026-12-16T10:00:03', 't', many).ok).toBe(false);
    expect(readAnswerBytes(makeAnswer({ meta, seq: null, needFull: false, orders: [mk()] }))?.orders).toEqual([mk()]);
  });
  it('the words of a line with orders', () => {
    expect(ordersWords('Μονάδα', { done: 3, failed: 0 })).toBe('Ήρθαν 3 αλλαγές από Μονάδα.');
    expect(ordersWords('Μονάδα', { done: 0, failed: 1 })).toBe('Ήρθε 1 αλλαγή από Μονάδα, 1 δεν έγινε.');
    expect(ordersWords('Μονάδα', { done: 1, failed: 2 })).toBe('Ήρθαν 3 αλλαγές από Μονάδα, 2 δεν έγιναν.');
    expect(ordersWords('Μονάδα', undefined)).toBe('');
    const l = lineWords({ status: 'new', text: 'Η «Μονάδα» πήρε τα στοιχεία σου ως την αλλαγή 5.', facts: { kind: 'answer', office: 'Μονάδα', orders: { done: 2, failed: 1 } } });
    expect(l.tone).toBe('warn');
    expect(l.text).toContain('πήρε τα στοιχεία σου');
    expect(l.text).toContain('Ήρθαν 3 αλλαγές από Μονάδα, 1 δεν έγινε.');
  });
});

// ---- a real round trip -------------------------------------------------------------------------------------------
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gil-ord-'));
const company: Office = { id: 'co-1', level: 'company', name: '1ος Λόχος' };
const unit: Office = { id: 'un-1', level: 'unit', name: 'Μονάδα' };
const applyJob = (job: { live: string; rows: never[] }) => applyChangesFile(WASM, job.live, job.rows);

async function world() {
  const dir = tmp(); // the company
  const st = new Store(dir, WASM);
  await st.open();
  st.setJournal({ office: company.id, desk: 'main' });
  st.commit({ ...fakeState(15), settings: st.state.settings });
  const data = tmp(); // the unit's data folder
  const shared = tmp();
  const env = { schema: SCHEMA_VERSION, appVersion: 't' };
  let orgC: OrgFile = { self: company, parent: unit, children: [], remindDays: 1 };
  let orgU: OrgFile = { self: unit, children: [company], remindDays: 1 };
  let unitState: AppState = fakeState(1);
  const file = path.join(dir, 'ilh.db');
  const audit: string[] = [];
  let ran = 0;
  const ansEnv: AnswerEnv = {
    head: async () => { st.flush(); return (await peekJournal(WASM, file)).head; },
    prune: (k) => st.pruneJournal(k),
    // what `takeOrdersFor` of main does: one `takeOrders` command on the open store
    orders: (from, fromName, orders) => {
      try {
        ran++;
        const r = apply(st.state, { t: 'takeOrders', from, fromName, orders }, ctx);
        st.commit(r.state);
        audit.push(r.text);
        const ids = new Set(orders.map((o) => o.id));
        const lines = (st.state.ordersIn ?? []).filter((l) => ids.has(l.id));
        const failed = lines.filter((l) => !l.ok).length;
        return { ok: true, done: lines.length - failed, failed };
      } catch (e) {
        return { ok: false, error: (e as Error).message };
      }
    },
  };
  let clock = 0;
  let day = '2026-12-16T00:00'; // earlier than every order (they carry today and the PC minute); `later()` makes it later than all
  const at = () => `${day}:${String(clock++).padStart(2, '0')}`;
  const doneOf = (f: string) => ordersDoneOf(WASM, f);
  const unitTake = { dataDir: data, schema: SCHEMA_VERSION, validate: (f: string) => st.validate(f), doneOf };
  const w = {
    st, shared, audit, ansEnv, later: () => { day = '2026-12-17T00:00'; }, ran: () => ran, orgC: () => orgC, orgU: () => orgU, unitState: () => unitState,
    copy: path.join(data, 'orgs', company.id, 'ilh.db'),
    sendUp: async () => {
      st.flush();
      const peek = await peekJournal(WASM, file, orgC.acked);
      const r = sendPackage(shared, orgC, at(), env, peek, fs.statSync(file).size, () => fs.readFileSync(file));
      if (!r.ok) throw new Error(r.error);
      orgC = r.org;
    },
    unitPoll: async () => {
      const r = await pollFolderAsync(unitTake, orgU, shared, applyJob as never, undefined, { at, appVersion: 't', orders: () => unitState.ordersOut ?? [] });
      orgU = r.org;
      return r;
    },
    companyPoll: async () => {
      const r = await pollFolderAsync({ ...unitTake, dataDir: tmp() }, orgC, shared, applyJob as never, ansEnv);
      orgC = r.org;
      return r;
    },
    /** What `orgOrder` does: the dry run on the copy, then `sendOrder` on the unit's own state. */
    order: async (cmd: Command) => {
      const t = await orderTryOn(data, WASM, company.id, cmd as never, D);
      if (!t.ok) return t;
      const r = apply(unitState, { t: 'sendOrder', to: company.id, toName: orgU.children[0].name, cmd: cmd as never, text: t.text, done: orgU.children.flatMap((c) => c.ordersDone ?? []) }, ctx);
      unitState = r.state;
      return t;
    },
  };
  return w;
}
const answers = (dir: string) => answerFilesIn(dir).map((f) => readAnswerBytes(fs.readFileSync(f)));

describe('a unit with one company (temp folders, shared folder)', () => {
  it('two orders go down in the answer, the company does both in ONE command, its next package tells the unit', async () => {
    const t = await world();
    await t.sendUp(); // full package: the unit gets a copy
    await t.unitPoll();
    expect(fs.existsSync(t.copy)).toBe(true);
    await t.companyPoll();
    // dry run on the copy: the text, and a refusal when nothing would change or the soldier is not there
    expect(await orderTryOn(tmp(), WASM, company.id, NIGHT as never, D)).toEqual({ ok: false, error: 'Δεν υπάρχει αντίγραφο αυτού του γραφείου.' });
    const dataDir = path.dirname(path.dirname(path.dirname(t.copy)));
    expect(await orderTryOn(dataDir, WASM, company.id, { t: 'deleteNote', id: 'none' } as never, D)).toMatchObject({ ok: false, error: 'Δεν βρέθηκε η σημείωση' });
    expect(await orderTryOn(dataDir, WASM, company.id, { t: 'setNightTraining', date: D, on: false } as never, D)).toEqual({ ok: false, error: 'Η αλλαγή δεν αλλάζει τίποτα.' });
    expect((await t.order(HOLIDAY)).ok).toBe(true);
    expect((await t.order(LEAVE(12))).ok).toBe(true);
    // the poll writes an answer although the company sent no package this round: the orders are waiting
    t.later();
    const u = await t.unitPoll();
    expect(u.answered).toHaveLength(1);
    const a = answers(t.shared);
    expect(a).toHaveLength(1);
    expect(a[0]?.orders?.map((o) => o.text.length > 0)).toEqual([true, true]);
    // not twice: the answer is newer than both orders, so the next poll writes nothing
    expect((await t.unitPoll()).answered).toEqual([]);
    const c = await t.companyPoll();
    expect(c.lines.map((l) => [l.status, l.facts?.orders])).toEqual([['old', { done: 2, failed: 0 }]]); // the position of the answer is old: the orders run all the same
    expect(t.ran()).toBe(1);
    expect(t.st.state.settings.holidays['2026-12-30']).toBe('Δοκιμή');
    expect(t.st.state.statuses.some((s) => s.pid === 12 && s.type === 'LEAVE')).toBe(true);
    expect(t.st.state.ordersIn).toHaveLength(2);
    expect(t.audit).toEqual(['Από Μονάδα: 2 αλλαγές']);
    // the company's next package carries `ordersIn`; the unit takes it and learns both ids
    await t.sendUp();
    await t.unitPoll();
    const ids = (t.unitState().ordersOut ?? []).map((o) => o.id).sort();
    expect([...(t.orgU().children[0].ordersDone ?? [])].sort()).toEqual(ids);
    expect(ids).toHaveLength(2);
    // the next answer carries none
    const w = writeAnswer(tmp(), t.orgU(), company.id, '2026-12-16T11:00:00', 't', t.unitState().ordersOut ?? []);
    if (!w.ok) throw new Error(w.error);
    expect(readAnswerBytes(fs.readFileSync(w.file))?.orders).toBeUndefined();
    // the same answer taken again (a USB copy, a second file) is no second command
    const dirA = tmp();
    const w2 = writeAnswer(dirA, { ...t.orgU(), children: [{ ...t.orgU().children[0], ordersDone: [] }] }, company.id, '2026-12-17T01:00:00', 't', t.unitState().ordersOut ?? []);
    if (!w2.ok) throw new Error(w2.error);
    expect(readAnswerBytes(fs.readFileSync(w2.file))?.orders).toHaveLength(2);
    const r2 = await takeFilesAsync({ dataDir: tmp(), schema: SCHEMA_VERSION, validate: () => null }, t.orgC(), [w2.file], applyJob as never, t.ansEnv);
    expect(r2.lines[0].facts?.orders).toBeUndefined(); // «Δεν ήρθε νέα εντολή.» is quiet
    expect(t.st.state.ordersIn).toHaveLength(2);
    expect(t.audit).toEqual(['Από Μονάδα: 2 αλλαγές']);
  }, 60000);

  it('an order that cannot be done on the company is written ok:false with the reason, and the unit sees it as done', async () => {
    const t = await world();
    await t.sendUp();
    await t.unitPoll();
    await t.companyPoll();
    expect((await t.order(LEAVE(13))).ok).toBe(true); // soldier 13 is in the copy
    t.st.commit({ ...t.st.state, people: t.st.state.people.filter((p) => p.id !== 13) }); // ...and deleted at the company
    t.later();
    await t.unitPoll();
    const c = await t.companyPoll();
    expect(c.lines[0].facts?.orders).toEqual({ done: 0, failed: 1 });
    const line = (t.st.state.ordersIn ?? [])[0];
    expect(line.ok).toBe(false);
    expect(line.why).toBeTruthy();
    await t.sendUp();
    await t.unitPoll();
    expect(t.orgU().children[0].ordersDone).toEqual([line.id]);
    expect(t.audit).toEqual(['Από Μονάδα: 0 αλλαγές, 1 δεν έγινε']);
  }, 60000);

  it('a package taken from an older company (no orders) leaves ordersDone as it was; a copy with no ordersIn gives []', async () => {
    const t = await world();
    await t.sendUp();
    await t.unitPoll();
    expect(t.orgU().children[0].ordersDone).toBeUndefined();
    expect((await ordersDoneOf(WASM, t.copy)).ids).toEqual([]);
    expect((await ordersDoneOf(WASM, path.join(tmp(), 'none.db'))).ids).toEqual([]);
  }, 60000);
});

describe('the desks of a company', () => {
  beforeEach(async () => {
    const { onCommandApplied } = await import('../src/main/features/commands');
    onCommandApplied(() => {});
  });
  afterEach(() => setDeskOrg(null));
  it('main writes in the area of another desk through takeOrders (not cut), and that desk gets the rows', async () => {
    const w = await makeWorld(); // main owns the rest, d2 = people + status, d3 = duty
    setStore(w.main.store);
    setDeskOrg(w.main.org);
    const { runCmd } = await import('../src/main/features/commands/service');
    // the same change made as an ordinary command is cut: duty belongs to d3
    const plain = apply(w.main.store.state, NIGHT, ctx);
    const cut = maskChange(w.main.org, w.main.store.state, plain.state);
    expect(cut.ok ? cut.dropped : ['refused']).toContain(cut.ok ? 'duty' : 'refused');
    // as an order it passes whole
    const order = mk({ id: 'oA', cmd: NIGHT });
    const seat = mk({ id: 'oB', cmd: LEAVE(2), text: 'Άδεια' });
    expect(runCmd({ t: 'takeOrders', from: 'un-1', fromName: 'Μονάδα', orders: [order, seat] })).toMatchObject({ ok: true, text: 'Από Μονάδα: 2 αλλαγές' });
    expect(w.main.store.state.nightTraining?.[D]).toBeTruthy(); // duty: d3
    expect(w.main.store.state.statuses.some((s) => s.pid === 2 && s.type === 'LEAVE')).toBe(true); // status: d2
    await settle(w);
    for (const pc of [w.d2, w.d3]) {
      expect(pc.store.state.nightTraining?.[D]).toBeTruthy();
      expect(pc.store.state.statuses.some((s) => s.pid === 2 && s.type === 'LEAVE')).toBe(true);
      expect((pc.store.state.ordersIn ?? []).map((l) => l.id).sort()).toEqual(['oA', 'oB']);
    }
  }, 90000);
  it('a desk that is not main still cuts its own command in another area (the exemption is for rows of the main desk only)', async () => {
    const w = await makeWorld();
    setStore(w.d2.store);
    setDeskOrg(w.d2.org);
    const { runCmd } = await import('../src/main/features/commands/service');
    expect(runCmd(NIGHT)).toMatchObject({ ok: false });
  }, 60000);
});

describe('orgOrder (the IPC) and no tree', () => {
  it('refuses an office that is not below: nothing is tried, nothing is stored', async () => {
    await import('../src/main/features/org/orderIpc').then((m) => m.registerOrderIpc());
    const h = handlers.get('org:order') as (e: unknown, id: string, cmd: Command, why?: string) => Promise<unknown>;
    expect(h).toBeTypeOf('function');
    expect(await h({}, 'nobody', NIGHT)).toEqual({ ok: false, error: 'Αυτό το γραφείο δεν είναι κάτω από εσένα.' });
  });
});

describe('the line of an old answer that brought orders', () => {
  it('does not say that nothing changed', () => {
    const facts = { kind: 'answerOld' as const, office: 'Μονάδα', orders: { done: 1, failed: 1 } };
    expect(lineWords({ status: 'old', text: 'Η απάντηση είναι παλιά: δεν άλλαξε κάτι.', facts })).toEqual({
      text: 'Ήρθαν 2 αλλαγές από Μονάδα, 1 δεν έγινε.',
      tone: 'warn',
    });
  });
});
