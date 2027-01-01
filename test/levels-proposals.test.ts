// biome-ignore-all format: dense test code, one line per check
// L3.4: «Πρόταση αλλαγής»: the reader, the four commands, the proposal offer of main (`proposeTo`), and the round trip between desks.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import { Store } from '../src/main/db';
import { setStore, store as liveStore } from '../src/main/app/state';
import { guardChecks, proposeTo, setDeskOrg } from '../src/main/app/deskGuard';
import { KV_ENTRIES, KV_KEYS } from '../src/main/shared/db/kv';
import { addDesk, maskChange, readOrg, type DeskArea, type OrgFile } from '../src/core/org';
import { MAX_CMD_BYTES, answersFor, openFor, ownOpen, pruneProposals, readProposals, type Proposal } from '../src/core/org/proposals';
import type { AppState } from '../src/core/model/state';
import { fakeState } from './fixtures';
import { makeWorld, settle, WASM } from './support/desk-sync-world';

vi.mock('electron', () => ({ ipcMain: { handle: () => {} }, app: { isPackaged: false, getPath: () => os.tmpdir(), setPath: () => {}, getVersion: () => '1.0.0' } }));

const D = '2026-12-16';
let n = 0;
const ctx: Ctx = { today: D, newId: () => 'q' + ++n };
const NIGHT: Command = { t: 'setNightTraining', date: D, on: true };
const asProp = (over: Partial<Extract<Command, { t: 'propose' }>> = {}): Command => ({ t: 'propose', cmd: NIGHT, why: 'Χρειάζεται για την άσκηση', from: 'd2', fromName: '2ο Γραφείο', to: 'main', toName: 'Κύριο γραφείο', ...over });
const base = (): AppState => fakeState(3);
const mk = (o: Partial<Proposal> = {}): Proposal => ({ id: 'p1', at: D + 'T09:00', from: 'd2', fromName: '2ο', to: 'main', toName: 'Κύριο', cmd: { t: 'setNightTraining', date: D, on: true }, text: 'Άσκηση', why: 'γιατί', ...o });

describe('readProposals', () => {
  it('keeps good entries, drops junk, never throws', () => {
    expect(readProposals(undefined)).toEqual([]);
    expect(readProposals('x')).toEqual([]);
    expect(readProposals([null, 5, {}, { id: 'a' }, { ...mk(), cmd: 'no' }, { ...mk(), at: 'bad' }, { ...mk(), from: '' }])).toEqual([]);
    const good = { ...mk({ id: 'g' }), junk: 1, answer: { yes: false, at: D + 'T10:00', why: 'όχι', extra: 2 }, seen: true };
    expect(readProposals([good, 3])).toEqual([{ ...mk({ id: 'g' }), answer: { yes: false, at: D + 'T10:00', why: 'όχι' }, seen: true }]);
    expect(readProposals([{ ...mk(), answer: { yes: 'x' } }])[0].answer).toBeUndefined();
  });
  it('lists: open to a desk, answers not seen, own open; oldest first', () => {
    const s = { proposals: [mk({ id: 'b', at: D + 'T11:00' }), mk({ id: 'a' }), mk({ id: 'c', to: 'd3' }), mk({ id: 'd', from: 'main', to: 'd2', answer: { yes: true, at: D + 'T12:00' } }), mk({ id: 'e', from: 'main', to: 'd2', answer: { yes: true, at: D + 'T12:00' }, seen: true }), mk({ id: 'f', from: 'main', to: 'd2' })] };
    expect(openFor(s, 'main').map((p) => p.id)).toEqual(['a', 'b']);
    expect(answersFor(s, 'main').map((p) => p.id)).toEqual(['d']);
    expect(ownOpen(s, 'main').map((p) => p.id)).toEqual(['f']);
  });
  it('prune keeps every open one and the newest 100 answered', () => {
    const answered = Array.from({ length: 130 }, (_, i) => mk({ id: 'x' + i, answer: { yes: true, at: `2026-12-16T${String(Math.floor(i / 60)).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}` } }));
    const open = Array.from({ length: 5 }, (_, i) => mk({ id: 'o' + i }));
    const out = pruneProposals([...open, ...answered]);
    expect(out.length).toBe(105);
    expect(out.filter((p) => !p.answer).length).toBe(5);
    expect(out.some((p) => p.id === 'x0')).toBe(false);
    expect(out.some((p) => p.id === 'x129')).toBe(true);
  });
  it('is a kv key with entries by id, at the end of the list', () => {
    expect(KV_KEYS.slice(-11)).toEqual(['proposals', 'ordersOut', 'ordersIn', 'ownFields', 'tableViews', 'roomPlans', 'deskClash', 'paperLog', 'weaponPlans', 'wishes', 'apart']); // L3.5a added two after it, L3.8 one more
    expect(KV_ENTRIES.proposals).toBe('ids');
  });
});

describe('the commands', () => {
  const sent = (): AppState => apply(base(), asProp(), ctx).state;
  it('propose: the text of the dry run, one record, the history line', () => {
    const r = apply(base(), asProp(), ctx);
    const p = r.state.proposals?.[0] as Proposal;
    expect(p).toMatchObject({ from: 'd2', to: 'main', toName: 'Κύριο γραφείο', why: 'Χρειάζεται για την άσκηση', cmd: NIGHT });
    expect(p.id.startsWith('p')).toBe(true);
    expect(p.at).toMatch(/^2026-12-16T\d\d:\d\d$/);
    expect(p.text).toBe(apply(base(), NIGHT, ctx).text);
    expect(r.text).toBe('Πρόταση στο Κύριο γραφείο: ' + p.text);
    expect(r.state.settings).toEqual(base().settings); // only the record changed
  });
  it('propose refuses: no reason, same desk, a proposal inside, no change, too big, a command that throws', () => {
    expect(() => apply(base(), asProp({ why: '  ' }), ctx)).toThrow('Γράψε γιατί');
    expect(() => apply(base(), asProp({ to: 'd2' }), ctx)).toThrow('Διάλεξε άλλο γραφείο');
    for (const inner of [asProp(), { t: 'answerProposal', id: 'p', yes: true }, { t: 'seenProposal', id: 'p' }, { t: 'cancelProposal', id: 'p' }] as Command[])
      expect(() => apply(base(), asProp({ cmd: inner }), ctx)).toThrow('Μια πρόταση δεν μπαίνει μέσα σε άλλη πρόταση.');
    const withNote = { ...base(), notes: [{ id: 'n1', text: 'x', at: D }] } as AppState;
    expect(() => apply(withNote, asProp({ cmd: { t: 'doneNote', id: 'n1', done: false } }), ctx)).toThrow('Η αλλαγή δεν αλλάζει τίποτα.');
    const big: Command = { t: 'setSettings', settings: { unitName: 'x'.repeat(MAX_CMD_BYTES + 10) }, text: 't' };
    expect(() => apply(base(), asProp({ cmd: big }), ctx)).toThrow('Η αλλαγή είναι πολύ μεγάλη για πρόταση.');
    expect(() => apply(base(), asProp({ cmd: { t: 'deleteNote', id: 'none' } }), ctx)).toThrow('Δεν βρέθηκε η σημείωση');
  });
  it('answer yes: the inner command and the mark in ONE result', () => {
    const s = sent();
    const id = (s.proposals as Proposal[])[0].id;
    const r = apply(s, { t: 'answerProposal', id, yes: true }, ctx);
    expect(r.state.nightTraining?.[D]).toBeTruthy();
    const p = (r.state.proposals as Proposal[])[0];
    expect(p.answer).toMatchObject({ yes: true, text: apply(base(), NIGHT, ctx).text });
    expect(r.text).toBe('Πρόταση από 2ο Γραφείο: ναι — ' + p.answer?.text);
    expect(() => apply(r.state, { t: 'answerProposal', id, yes: true }, ctx)).toThrow('Η πρόταση έχει ήδη απάντηση');
  });
  it('answer yes stamps the moves of the PROPOSED command: a new soldier gets his day of arrival', () => {
    const add: Command = { t: 'addPerson', person: { rank: 'ΣΤΡ', spec: 'ΠΖ', last: 'ΝΕΟΦΕΡΤΟΣ', first: 'ΑΛΦΑΣ', father: 'Χ', asm: '999', phone: '6999', room: 1, si: 'Ι1', post: null, role: null, essos: '', attached: false, notes: '' } as never };
    const s1 = apply(base(), asProp({ cmd: add }), ctx).state;
    const id = (s1.proposals || [])[0].id;
    const s2 = apply(s1, { t: 'answerProposal', id, yes: true }, ctx).state;
    const neu = s2.people.find((p) => p.last === 'ΝΕΟΦΕΡΤΟΣ');
    expect(neu?.inOn).toBe(D);
    expect(apply(base(), add, ctx).state.people.find((p) => p.last === 'ΝΕΟΦΕΡΤΟΣ')?.inOn).toBe(D);
  });
  it('answer no needs a reason and changes nothing else', () => {
    const s = sent();
    const id = (s.proposals as Proposal[])[0].id;
    expect(() => apply(s, { t: 'answerProposal', id, yes: false }, ctx)).toThrow('Γράψε γιατί όχι');
    expect(() => apply(s, { t: 'answerProposal', id, yes: false, why: ' ' }, ctx)).toThrow('Γράψε γιατί όχι');
    const r = apply(s, { t: 'answerProposal', id, yes: false, why: 'Δεν γίνεται' }, ctx);
    expect(r.state.nightTraining).toBe(s.nightTraining);
    expect((r.state.proposals as Proposal[])[0].answer).toMatchObject({ yes: false, why: 'Δεν γίνεται' });
    expect(r.text).toBe('Πρόταση από 2ο Γραφείο: όχι (Δεν γίνεται)');
  });
  it('a command that cannot run any more is «Δεν γίνεται πια»', () => {
    const s = { ...base(), proposals: [mk({ id: 'p9', cmd: { t: 'deleteNote', id: 'gone' } })] } as AppState;
    expect(() => apply(s, { t: 'answerProposal', id: 'p9', yes: true }, ctx)).toThrow('Δεν γίνεται πια: Δεν βρέθηκε η σημείωση');
    const junk = { ...base(), proposals: [mk({ id: 'p8', cmd: { t: 'nothing' } })] } as AppState;
    expect(() => apply(junk, { t: 'answerProposal', id: 'p8', yes: true }, ctx)).toThrow('Δεν γίνεται πια');
    expect(() => apply(base(), { t: 'answerProposal', id: 'zzz', yes: true }, ctx)).toThrow('Δεν βρέθηκε η πρόταση');
  });
  it('seen closes an answer only; cancel takes back an open one only', () => {
    const s = sent();
    const id = (s.proposals as Proposal[])[0].id;
    expect(() => apply(s, { t: 'seenProposal', id }, ctx)).toThrow('Η πρόταση δεν έχει απάντηση ακόμα');
    const a = apply(s, { t: 'answerProposal', id, yes: false, why: 'όχι' }, ctx).state;
    expect(() => apply(a, { t: 'cancelProposal', id }, ctx)).toThrow('Η πρόταση έχει ήδη απάντηση');
    const seen = apply(a, { t: 'seenProposal', id }, ctx).state;
    expect((seen.proposals as Proposal[])[0].seen).toBe(true);
    expect(answersFor(seen, 'd2')).toEqual([]);
    const c = apply(s, { t: 'cancelProposal', id }, ctx);
    expect(c.state.proposals).toEqual([]);
    expect(c.text).toBe('Πήρες πίσω την πρόταση στο Κύριο γραφείο');
  });
});

const orgOf = (self: string, areas: DeskArea[] = ['people'], third?: DeskArea[]): OrgFile => {
  const a = addDesk({ ...readOrg(null, () => 'office-1'), desk: 'main' }, '2ο Γραφείο', areas, 'd2');
  if (!a.ok) throw new Error(a.error);
  const b = third ? addDesk(a.org, '3ο Γραφείο', third, 'd3') : a;
  if (!b.ok) throw new Error(b.error);
  return { ...b.org, desk: self };
};

describe('main: proposeTo and runCmd', () => {
  let dir = '';
  beforeEach(async () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gi-prop-'));
    const st = new Store(dir, WASM);
    await st.open();
    st.commit({ ...fakeState(3), settings: st.state.settings });
    setStore(st);
    const { onCommandApplied } = await import('../src/main/features/commands');
    onCommandApplied(() => {});
  });
  afterEach(() => { setDeskOrg(null); liveStore.close(); fs.rmSync(dir, { recursive: true, force: true }); });

  it('a refused command names the ONE owner desk; the same command passes on the owner', async () => {
    const { runCmd } = await import('../src/main/features/commands/service');
    setDeskOrg(orgOf('d2'));
    const before = liveStore.state;
    expect(runCmd(NIGHT)).toEqual({ ok: false, error: 'Αυτό το αλλάζει το Κύριο γραφείο.', proposeTo: { id: 'main', name: 'Κύριο γραφείο' } });
    expect(liveStore.state).toBe(before);
    setDeskOrg(orgOf('main'));
    expect(runCmd(NIGHT)).toMatchObject({ ok: true });
  });
  it('a refusal that touches two areas of the same owner is offered to that owner', async () => {
    const { runCmd } = await import('../src/main/features/commands/service');
    setDeskOrg(orgOf('d2', ['people']));
    // the desk owns people only: forms + duty both belong to the main desk
    const r = runCmd({ t: 'setSettings', settings: { unitName: '7ης ΙΛΗΣ', fixedNoWk: { x: true } as never }, text: 'δ' }); // forms (main) + duty (main)
    expect(r).toMatchObject({ ok: false });
    expect((r as { proposeTo?: unknown }).proposeTo).toEqual({ id: 'main', name: 'Κύριο γραφείο' });
  });
  it('a command that is only cut still passes and carries the offer', async () => {
    const { runCmd } = await import('../src/main/features/commands/service');
    const { guards } = apply(liveStore.state, { t: 'autofill', date: '2099-06-01' }, ctx).state;
    liveStore.commit({ ...liveStore.state, guards });
    const pid = Object.values(guards['2099-06-01'] || {}).find((v) => typeof v === 'number') as number | undefined;
    expect(pid).toBeTruthy();
    setDeskOrg(orgOf('d2'));
    const r = runCmd({ t: 'deletePerson', pid: pid as number } as Command);
    expect(r).toMatchObject({ ok: true, proposeTo: { id: 'main', name: 'Κύριο γραφείο' } });
    expect((r as { text: string }).text).toContain('Δεν άλλαξαν');
  });
  it('a proposal command itself is never offered again, and the proposal passes the guard', async () => {
    const { runCmd } = await import('../src/main/features/commands/service');
    setDeskOrg(orgOf('d2'));
    const r = runCmd(asProp());
    expect(r).toMatchObject({ ok: true });
    expect((r as { proposeTo?: unknown }).proposeTo).toBeUndefined();
    expect(liveStore.state.proposals).toHaveLength(1);
    expect(proposeTo(base(), { ...base(), nightTraining: { [D]: true } as never }, asProp())).toBeNull();
  });
  it('answer yes then ONE undo puts back both the change and the mark', async () => {
    const { runCmd } = await import('../src/main/features/commands/service');
    setDeskOrg(orgOf('d2'));
    expect(runCmd(asProp())).toMatchObject({ ok: true });
    const id = (liveStore.state.proposals as Proposal[])[0].id;
    setDeskOrg(orgOf('main'));
    const was = liveStore.state;
    expect(runCmd({ t: 'answerProposal', id, yes: true })).toMatchObject({ ok: true });
    expect(liveStore.state.nightTraining?.[D]).toBeTruthy();
    expect((liveStore.state.proposals as Proposal[])[0].answer?.yes).toBe(true);
    const last = liveStore.lastUndoable() as NonNullable<ReturnType<typeof liveStore.lastUndoable>>;
    liveStore.revert(last.patch);
    expect(liveStore.state.nightTraining).toEqual(was.nightTraining);
    expect((liveStore.state.proposals as Proposal[])[0].answer).toBeUndefined();
  });
  it('two owners or no desks: no offer; no desks costs nothing', () => {
    const prev = base();
    const next = { ...prev, people: prev.people.map((p, i) => (i ? p : { ...p, monthMax: 9 })), nightTraining: { [D]: true } } as unknown as AppState;
    setDeskOrg(orgOf('main', ['people'], ['duty']));
    expect(maskChange(orgOf('main', ['people'], ['duty']), prev, next)).toMatchObject({ ok: false });
    expect(proposeTo(prev, next, NIGHT)).toBeNull(); // people -> 2ο, duty -> 3ο
    expect(proposeTo(prev, next, NIGHT, ['people'])).toEqual({ id: 'd2', name: '2ο Γραφείο' });
    const big: Command = { t: 'setSettings', settings: { unitName: 'x'.repeat(MAX_CMD_BYTES + 10) }, text: 't' };
    expect(proposeTo(prev, next, big, ['people'])).toBeNull();
    setDeskOrg(readOrg(null, () => 'o'));
    const was = guardChecks();
    expect(proposeTo(prev, next, NIGHT, ['people'])).toBeNull();
    expect(guardChecks()).toBe(was);
  });
});

describe('the round trip between desks (L3.3b world)', () => {
  it('d2 proposes a change of the main desk, main says yes, d2 gets the answer and the data', async () => {
    const w = await makeWorld();
    const cmd: Command = { t: 'setSettings', settings: { unitName: '9ης ΙΛΗΣ' }, text: 'Όνομα' };
    const put = (pc: typeof w.d2, c: Command) => {
      const prev = pc.store.state;
      const r = apply(prev, c, ctx);
      const m = maskChange(pc.org, prev, r.state);
      expect(m.ok).toBe(true);
      pc.store.commit(m.ok ? m.state : r.state);
    };
    // d2 does not own «forms»: its own command is refused, the proposal passes
    expect(maskChange(w.d2.org, w.d2.store.state, apply(w.d2.store.state, cmd, ctx).state)).toMatchObject({ ok: false });
    put(w.d2, asProp({ cmd }));
    await settle(w);
    expect(openFor(w.main.store.state, 'main')).toHaveLength(1);
    expect(w.main.store.state.settings.unitName).not.toBe('9ης ΙΛΗΣ');
    const id = (w.main.store.state.proposals as Proposal[])[0].id;
    put(w.main, { t: 'answerProposal', id, yes: true });
    expect(w.main.store.state.settings.unitName).toBe('9ης ΙΛΗΣ');
    await settle(w);
    expect(answersFor(w.d2.store.state, 'd2').map((p) => p.answer?.yes)).toEqual([true]);
    expect(w.d2.store.state.settings.unitName).toBe('9ης ΙΛΗΣ');
    expect(openFor(w.main.store.state, 'main')).toEqual([]);
    put(w.d2, { t: 'seenProposal', id });
    await settle(w);
    expect(answersFor(w.d2.store.state, 'd2')).toEqual([]);
    expect(w.main.store.state.proposals?.[0].seen).toBe(true);
  }, 60000);
});
