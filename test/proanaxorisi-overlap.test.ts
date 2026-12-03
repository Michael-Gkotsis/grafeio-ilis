// biome-ignore-all format: ported from main as it is (dense lines); the checks are the same
// Επικάλυψη αδειών (Michael, 28/11): ποια άδεια φαίνεται στα πλέγματα. Μόνο ψεύτικα ονόματα.
import { describe, it, expect, vi } from 'vitest';

vi.mock('../src/renderer/shared/lib/clock', async orig => ({ ...(await orig<typeof import('../src/renderer/shared/lib/clock')>()), useNowMin: () => 600, useNowSec: () => 0, useClock: () => 0 }));
import { renderToString } from 'react-dom/server';
import React from 'react';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import type { AppState, Status } from '../src/shared/domain';
import { dayCode } from '../src/shared/dayCode';
import { autoCell } from '../src/shared/imer';
import { overlapsOf } from '../src/core/statuses/overlap';
import { outBlock, planStatusChange, statusesOn, strengthOf } from '../src/shared/rules';
import { strengthView } from '../src/shared/strengthView';
import { NavCtx, StoreCtx } from '../src/renderer/store';
import { LeavesTab } from '../src/renderer/screens/leaves';
import { OverlapPick } from '../src/renderer/entities/status';
import { fakeState } from './fixtures';

const TODAY = '2026-11-28';
let seq = 0;
const ctx: Ctx = { today: TODAY, newId: () => 'o' + ++seq };
const runR = (s: AppState, c: Command) => apply(s, c, ctx);
const run = (s: AppState, c: Command) => runR(s, c).state;
const KA: Status = { id: 'ka', pid: 1, type: 'LEAVE', kind: 'Κανονική', from: '2026-12-01', to: '2026-12-07' };
const SICK: Status = { id: 'sk', pid: 1, type: 'SICK', from: '2026-12-03', to: '2026-12-09' };
const world = (...st: Status[]): AppState => { const s = fakeState(6); s.statuses = st; return s; };

describe('επικάλυψη: statusesOn και ό,τι τον διαβάζει', () => {
  it('χωρίς top: όπως πριν (η σειρά των ειδών, όχι η σειρά εισαγωγής)', () => {
    const s = world(KA, SICK);
    expect(statusesOn(s.statuses, 1, '2026-12-04').map(x => x.id)).toEqual(['ka', 'sk']);
    expect(dayCode(s, s.people[0], '2026-12-04')).toBe('Κ.Α');
    const r = world(SICK, KA);
    expect(statusesOn(r.statuses, 1, '2026-12-04').map(x => x.id)).toEqual(['ka', 'sk']);
  });
  it('με top: ψηλότερο πρώτο στα πλέγματα, στην ΗΚΑΙ, στο Ημερολόγιο, στη Δύναμη', () => {
    const s = world(KA, { ...SICK, top: 1 });
    expect(statusesOn(s.statuses, 1, '2026-12-04').map(x => x.id)).toEqual(['sk', 'ka']);
    expect(dayCode(s, s.people[0], '2026-12-04')).toBe('ΑΝ.ΑΔ');
    expect(autoCell(s, s.people[0], '2026-12-04')?.code).toBe('ΑΝ.ΑΔ');
    // μέρες χωρίς επικάλυψη: όπως πριν
    expect(dayCode(s, s.people[0], '2026-12-02')).toBe('Κ.Α'); expect(dayCode(s, s.people[0], '2026-12-08')).toBe('ΑΝ.ΑΔ');
    const v = strengthView(s, '2026-12-04', 15 * 60);
    const rows = Object.values(v.cats).flatMap(c => c.groups.flatMap(g => g.rows)).filter(r => r.p.id === 1);
    expect(rows).toHaveLength(1); expect(rows[0].what).toMatch(/αναρρωτ/i);
  });
  it('υπηρεσίες, έξοδοι και δύναμη δεν αλλάζουν με το top', () => {
    const a = world(KA, SICK), b = world(KA, { ...SICK, top: 5 });
    for (let d = '2026-11-30'; d <= '2026-12-10'; d = new Date(Date.parse(d) + 86400000).toISOString().slice(0, 10)) {
      expect(!!outBlock(a, d, 1), d).toBe(!!outBlock(b, d, 1)); { const x = strengthOf(a, d), y = strengthOf(b, d); expect([x.total, x.absent, x.present], d).toEqual([y.total, y.absent, y.present]); }   // μόνο η κατηγορία (ΚΑ ή ΑΝ.ΑΔ) αλλάζει, όχι οι απόντες
    }
    const cmd = { type: 'EY' as const, pids: [1], from: '2026-12-03', to: '2026-12-04' };
    expect(planStatusChange(a, cmd).files).toEqual(planStatusChange(b, cmd).files);
  });
});

describe('επικάλυψη: εντολές', () => {
  const cmd = { type: 'SICK' as const, pids: [1], from: '2026-12-03', to: '2026-12-09' };
  it('declare με top: η νέα παίρνει 1 + το μεγαλύτερο top του ατόμου', () => {
    const s = run(world(KA), { t: 'declare', cmd: { ...cmd, top: true } });
    expect(s.statuses.find(x => x.type === 'SICK')!.top).toBe(1);
    const s2 = run(world({ ...KA, top: 3 }), { t: 'declare', cmd: { ...cmd, top: true } });
    expect(s2.statuses.find(x => x.type === 'SICK')!.top).toBe(4);
    expect(statusesOn(s2.statuses, 1, '2026-12-04')[0].type).toBe('SICK');
  });
  it('declare χωρίς top: δεν γράφεται πεδίο', () => {
    const s = run(world(KA), { t: 'declare', cmd });
    expect('top' in s.statuses.find(x => x.type === 'SICK')!).toBe(false);
  });
  it('άλλο άτομο δεν επηρεάζει το top', () => {
    const s = run(world({ ...KA, pid: 2, top: 7 }), { t: 'declare', cmd: { ...cmd, top: true } });
    expect(s.statuses.find(x => x.type === 'SICK')!.top).toBe(1);
  });
  it('setLeaveTop: αναιρέσιμη εντολή, αλλάζει ποια φαίνεται, και πίσω', () => {
    let s = world(KA, SICK);
    const r = runR(s, { t: 'setLeaveTop', id: 'sk' }); s = r.state;
    expect(r.undoable).not.toBe(false);
    expect(s.statuses.find(x => x.id === 'sk')!.top).toBe(1); expect(dayCode(s, s.people[0], '2026-12-04')).toBe('ΑΝ.ΑΔ');
    s = run(s, { t: 'setLeaveTop', id: 'ka' });
    expect(s.statuses.find(x => x.id === 'ka')!.top).toBe(2); expect(dayCode(s, s.people[0], '2026-12-04')).toBe('Κ.Α');
    expect(() => run(s, { t: 'setLeaveTop', id: 'nope' })).toThrow(/Δεν βρέθηκε/);
    expect(() => run(world({ id: 'e', pid: 1, type: 'EY', from: '2026-12-01', to: '2026-12-02' }), { t: 'setLeaveTop', id: 'e' })).toThrow(/Δεν βρέθηκε/);
  });
  it('Διόρθωση (replaceStatus) με top', () => {
    const s = run(world(KA, SICK), { t: 'replaceStatus', id: 'sk', cmds: [{ ...cmd, to: '2026-12-10', top: true }] });
    expect(s.statuses.find(x => x.type === 'SICK')).toMatchObject({ to: '2026-12-10', top: 1 });
  });
  it('«Εγκρίθηκε» αίτησης με top', () => {
    let s = run(world(KA), { t: 'addRequest', req: { pid: 1, date: TODAY, text: '', leave: { type: 'HON', from: '2026-12-03', to: '2026-12-05' } } });
    s = run(s, { t: 'decideRequest', id: s.requests[0].id, ok: true, top: true });
    expect(s.statuses.find(x => x.type === 'HON')!.top).toBe(1);
    let t = run(world(KA), { t: 'addRequest', req: { pid: 1, date: TODAY, text: '', leave: { type: 'HON', from: '2026-12-03', to: '2026-12-05' } } });
    t = run(t, { t: 'decideRequest', id: t.requests[0].id, ok: true });
    expect('top' in t.statuses.find(x => x.type === 'HON')!).toBe(false);
  });
});

describe('επικάλυψη: λίστα για την οθόνη Άδειες', () => {
  it('βρίσκει ζευγάρια που επικαλύπτονται και δεν έχουν λήξει, με πρώτη αυτή που φαίνεται', () => {
    const o = overlapsOf([KA, SICK], TODAY);
    expect(o).toHaveLength(1); expect(o[0]).toMatchObject({ pid: 1, from: '2026-12-03', to: '2026-12-07' }); expect(o[0].list.map(x => x.id)).toEqual(['ka', 'sk']);
    expect(overlapsOf([KA, { ...SICK, top: 2 }], TODAY)[0].list.map(x => x.id)).toEqual(['sk', 'ka']);
  });
  it('μετράνε και οι μέρες προαναχώρησης· όχι άλλοι άνθρωποι, όχι ιατρικά, όχι ό,τι έληξε', () => {
    const pre: Status = { ...KA, id: 'p', from: '2026-11-30', leaveFrom: '2026-12-01', fromTime: '14:00' };
    expect(overlapsOf([pre, { ...SICK, from: '2026-11-30', to: '2026-11-30' }], TODAY)).toHaveLength(1);
    expect(overlapsOf([KA, { ...SICK, pid: 2 }], TODAY)).toEqual([]);
    expect(overlapsOf([KA, { id: 'e', pid: 1, type: 'EY', from: '2026-12-03', to: '2026-12-04' }], TODAY)).toEqual([]);
    expect(overlapsOf([{ ...KA, from: '2026-11-01', to: '2026-11-10' }, { ...SICK, from: '2026-11-05', to: '2026-11-08' }], TODAY)).toEqual([]);
  });
  it('νοσοκομείο χωρίς λήξη μετρά', () => {
    const nos: Status = { id: 'n', pid: 1, type: 'NOS', from: '2026-12-02', to: '2026-12-02', open: true };
    expect(overlapsOf([KA, nos], TODAY)).toHaveLength(1);
  });
});

describe('επικάλυψη: οθόνη', () => {
  const store = (state: AppState): any => ({ state, audit: [], boot: {}, today: TODAY, tomorrow: '2026-11-29', run: async () => null, undo: async () => {}, undoMark: () => ({ label: '', fn() {} }), refresh: async () => {}, sync: async () => {} });
  const nav: any = { view: 'leaves', params: {}, go() {}, set() {}, declare() {}, note() {}, openPerson() {}, openCadre() {}, guard: (f: () => void) => f(), setDirty() {} };
  const page = (state: AppState, C: React.ComponentType<any>, props: object = {}) => {
    const g = globalThis as any; const had = g.window;
    g.window = { innerHeight: 800, addEventListener() {}, removeEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) };
    try { return renderToString(React.createElement(StoreCtx.Provider, { value: store(state) }, React.createElement(NavCtx.Provider, { value: nav }, React.createElement(C, props)))).replace(/<!-- -->/g, ''); }
    finally { if (had === undefined) delete g.window; else g.window = had; }
  };
  it('Άδειες: πλαίσιο με την επικάλυψη και «Άλλαξε…»· χωρίς επικάλυψη δεν φαίνεται', () => {
    const h = page(world(KA, SICK), LeavesTab);
    expect(h).toContain('1 επικάλυψη'); expect(h).toContain('Στα πλέγματα φαίνεται: <b>ΚΑ</b>'); expect(h).toContain('Άλλαξε…');
    expect(page(world(KA), LeavesTab)).not.toContain('επικάλυψη');
  });
  it('η ερώτηση: δύο επιλογές, η πρώτη διαλεγμένη', () => {
    const h = page(world(), OverlapPick, { range: '03/12–07/12', value: 'new', onChange() {}, opts: [{ key: 'new', title: 'Η νέα: Αναρρωτική', sub: 'α' }, { key: 'old', title: 'Η παλιά: Κανονική', sub: 'β' }] });
    expect(h).toContain('Στις μέρες 03/12–07/12, ποια άδεια φαίνεται στα πλέγματα;'); expect(h).toContain('Η νέα: Αναρρωτική'); expect(h).toContain('Η παλιά: Κανονική');
    expect(h.match(/checked/g)).toHaveLength(1);
  });
});
