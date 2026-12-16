// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// L3.4: the screens of «Πρόταση αλλαγής»: the card on «Σήμερα» (owner and proposer), nothing without desks, the dialog that needs «Γιατί»,
// the toast button and the job.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { addDesk, type OrgFile } from '../src/core/org';
import type { Proposal } from '../src/core/org/proposals';
import { emptyState } from '../src/core/model/state';
import type { Command } from '../src/shared/commands';
import { NavCtx, OrgCtx, StoreCtx, type ProposeAsk } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/ui';
import { ProposalsCard, jobTitle, proposalRows } from '../src/renderer/widgets/proposals';
import { ProposeDialog, proposeCmd, whyProblem } from '../src/renderer/features/propose';
import { ProposeHost } from '../src/renderer/app/ProposeHost';
import { proposeActions } from '../src/renderer/app/proposeActions';
import { proposalTask } from '../src/renderer/pages/today/model/proposalTask';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

const one: OrgFile = { self: { id: 'u', level: 'unit', name: 'Μονάδα' }, children: [], remindDays: 1 };
const two = (() => { const a = addDesk(one, '2ο Γραφείο', ['duty'], 'd1'); if (!a.ok) throw new Error(a.error); return a.org; })();
const onMain: OrgFile = { ...two, desk: 'main' };
const onD1: OrgFile = { ...two, desk: 'd1' };
const NIGHT: Command = { t: 'setNightTraining', date: '2026-12-16', on: true };
const prop = (o: Partial<Proposal> = {}): Proposal => ({ id: 'p1', at: '2026-12-16T09:30', from: 'd1', fromName: '2ο Γραφείο', to: 'main', toName: 'Κύριο γραφείο', cmd: NIGHT as never, text: 'Νυχτερινή άσκηση 16/12', why: 'Έρχεται έλεγχος', ...o });

async function mount(el: React.ReactElement, org: OrgFile | null, proposals: Proposal[], runs: Command[] = []) {
  (window as any).api = {};
  const store: any = { state: { ...emptyState(), proposals }, today: '2026-12-16', tomorrow: '2026-12-17', run: async (c: Command) => { runs.push(c); return emptyState(); }, boot: {}, audit: [] };
  const nav: any = { view: 'home', params: {}, go() {}, set() {}, guard: (f: () => void) => f(), setDirty() {} };
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  await act(async () => {
    root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(NavCtx.Provider, { value: nav }, React.createElement(OrgCtx.Provider, { value: { org, setOrg() {}, sentAt: undefined, reload: async () => {} } }, el)))));
  });
}
const btn = (t: string) => [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim().startsWith(t)) as HTMLButtonElement | undefined;
const text = () => document.body.textContent || '';
const click = async (b: HTMLElement | undefined) => { await act(async () => { b!.click(); }); };
async function type(id: string, value: string) {
  const el = document.getElementById(id) as HTMLTextAreaElement;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

describe('the rows', () => {
  it('three lists for the desk of this PC, nothing with one desk or no org', () => {
    const list = [prop(), prop({ id: 'p2', from: 'main', fromName: 'Κύριο γραφείο', to: 'd1', toName: '2ο Γραφείο' }), prop({ id: 'p3', from: 'main', to: 'd1', answer: { yes: true, at: '2026-12-16T10:00' } })];
    const s = { proposals: list };
    expect(proposalRows(s, onMain)).toMatchObject({ incoming: [{ id: 'p1' }], answers: [{ id: 'p3' }], waiting: [{ id: 'p2' }] });
    expect(proposalRows(s, onD1)).toMatchObject({ incoming: [{ id: 'p2' }], answers: [], waiting: [{ id: 'p1' }] });
    expect(proposalRows(s, one).incoming).toEqual([]);
    expect(proposalRows(s, null).waiting).toEqual([]);
    expect(jobTitle(1)).toBe('1 πρόταση περιμένει απάντηση');
    expect(jobTitle(3)).toBe('3 προτάσεις περιμένουν απάντηση');
  });
  it('the job counts only the proposals to this desk', () => {
    expect(proposalTask(proposalRows({ proposals: [prop()] }, onMain), () => {}).map((t) => t.title)).toEqual(['1 πρόταση περιμένει απάντηση']);
    expect(proposalTask(proposalRows({ proposals: [prop()] }, onD1))).toEqual([]);
    expect(proposalTask(proposalRows({ proposals: [prop()] }, one))).toEqual([]);
  });
});

describe('the card', () => {
  it('on the owner: the proposal with who, when, what and why; Ναι runs the answer; Όχι asks the reason', async () => {
    const runs: Command[] = [];
    await mount(React.createElement(ProposalsCard), onMain, [prop()], runs);
    expect(text()).toContain('Από 2ο Γραφείο · 16/12 09:30');
    expect(text()).toContain('Νυχτερινή άσκηση 16/12');
    expect(text()).toContain('Γιατί: Έρχεται έλεγχος');
    await click(btn('Ναι'));
    expect(runs).toEqual([{ t: 'answerProposal', id: 'p1', yes: true }]);
    await click(btn('Όχι…'));
    const send = btn('Στείλε το «Όχι»')!;
    expect(send.disabled).toBe(true);
    await type('pr-no-why', 'Δεν γίνεται τώρα');
    await click(btn('Στείλε το «Όχι»'));
    expect(runs[1]).toEqual({ t: 'answerProposal', id: 'p1', yes: false, why: 'Δεν γίνεται τώρα' });
  });
  it('on the proposer: the answer with Κλείσε, and the open one with Πάρ\' την πίσω', async () => {
    const runs: Command[] = [];
    const yes = prop({ id: 'a', answer: { yes: true, at: '2026-12-16T10:00', text: 'Έγινε' } });
    const no = prop({ id: 'b', answer: { yes: false, at: '2026-12-16T10:00', why: 'Δεν γίνεται' } });
    await mount(React.createElement(ProposalsCard), onD1, [yes, no, prop({ id: 'c', from: 'd1', to: 'main' })], runs);
    expect(text()).toContain('Το Κύριο γραφείο είπε ναι: Έγινε');
    expect(text()).toContain('Το Κύριο γραφείο είπε όχι: Νυχτερινή άσκηση 16/12 (Γιατί: Δεν γίνεται)');
    expect(text()).toContain('Περιμένει απάντηση από Κύριο γραφείο');
    await click(btn('Κλείσε'));
    await click(btn("Πάρ' την πίσω"));
    expect(runs).toEqual([{ t: 'seenProposal', id: 'a' }, { t: 'cancelProposal', id: 'c' }]);
  });
  it('draws nothing without desks, without an org, or when there is nothing', async () => {
    await mount(React.createElement(ProposalsCard), one, [prop()]);
    expect(document.getElementById('today-proposals')).toBeNull();
    act(() => root!.unmount()); host!.remove();
    await mount(React.createElement(ProposalsCard), null, [prop()]);
    expect(document.getElementById('today-proposals')).toBeNull();
    act(() => root!.unmount()); host!.remove();
    await mount(React.createElement(ProposalsCard), onMain, []);
    expect(document.getElementById('today-proposals')).toBeNull();
  });
});

describe('the dialog', () => {
  const ask: ProposeAsk = { cmd: NIGHT, error: 'Αυτό το αλλάζει το Κύριο γραφείο.', to: { id: 'main', name: 'Κύριο γραφείο' } };
  it('needs «Γιατί» before it sends, then runs `propose` with the same command', async () => {
    const runs: Command[] = [];
    let closed = 0;
    await mount(React.createElement(ProposeDialog, { ask, onClose: () => { closed++; } }), onD1, [], runs);
    expect(text()).toContain('Πρόταση αλλαγής');
    expect(text()).toContain('Αυτό το αλλάζει το Κύριο γραφείο.');
    expect(text()).toContain('Στείλε στο Κύριο γραφείο');
    expect(btn('Στείλε στο')!.disabled).toBe(true);
    await type('pr-why', '   ');
    expect(btn('Στείλε στο')!.disabled).toBe(true);
    await type('pr-why', 'Έρχεται έλεγχος');
    await click(btn('Στείλε στο'));
    expect(runs).toEqual([{ t: 'propose', cmd: NIGHT, why: 'Έρχεται έλεγχος', from: 'd1', fromName: '2ο Γραφείο', to: 'main', toName: 'Κύριο γραφείο' }]);
    expect(closed).toBe(1);
  });
  it('words: the reason rule and the command', () => {
    expect(whyProblem(' ')).toBe('Γράψε γιατί το ζητάς');
    expect(whyProblem('ναι')).toBeNull();
    expect(proposeCmd(ask, ' λόγος ', { id: 'd1', name: '2ο' })).toMatchObject({ t: 'propose', why: 'λόγος', to: 'main' });
  });
  it('the toast button asks the host, which opens the dialog; no owner = no button', async () => {
    expect(proposeActions(NIGHT, 'x', undefined)).toEqual([]);
    const [a] = proposeActions(NIGHT, ask.error, ask.to);
    expect(a.label).toBe('Στείλε ως πρόταση…');
    await mount(React.createElement(ProposeHost), onD1, []);
    expect(text()).not.toContain('Πρόταση αλλαγής');
    await act(async () => { a.fn(); });
    expect(text()).toContain('Πρόταση αλλαγής');
    expect(btn('Άκυρο')).toBeTruthy();
    await click(btn('Άκυρο'));
    expect(text()).not.toContain('Πρόταση αλλαγής');
  });
});
