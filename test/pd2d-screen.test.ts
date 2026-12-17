// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// PD.2d (mockup A28): the button «Τέλος ΕΣΣΟ…» of the guest box, the 3 steps, and ONE command at the final press.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { CentreCard } from '../src/renderer/pages/settings/ui/sections/CentreCard';
import { StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/ui';
import type { Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { fakeState } from './fixtures';
import { StatefulNav } from './support/stateful-nav';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  (window as any).api = { essoInfo: async () => ({ archiveRoot: 'E:\\ARXEIO' }), essoDir: async () => null, essoEndArchive: async (r: string, n: string) => ({ ok: true, dir: r + '\\' + n }) }; // PF.1: the archive row of step 3
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

const TODAY = '2027-02-01';
const G = { s: 'Δ' as const, y: 2026, from: '2026-10-01', to: '2027-02-05' };
const text = () => document.body.textContent || '';
const btn = (t: string) => [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim().startsWith(t)) as HTMLButtonElement | undefined;
const click = async (t: string) => { const b = btn(t); expect(b, t).toBeTruthy(); await act(async () => { b!.click(); }); };
function mk(nGuests: number): AppState {
  const s0 = fakeState(15);
  return { ...s0, people: s0.people.map((p) => ({ ...p, active: true, rank: 'ΣΤΡ', essos: p.id > 15 - nGuests ? '2026 Δ΄' : '2026 Γ΄' })), settings: { ...s0.settings, mode: 'unit', centreToo: true, guests: [G] } as never };
}
async function open(state: AppState) {
  const cmds: Command[] = [];
  const store: any = { state, today: TODAY, tomorrow: '2027-02-02', run: async (c: Command) => { cmds.push(c); return state; }, lastText: () => 'Τέλος ΕΣΣΟ 2026 Δ΄: φεύγουν 4', refresh: async () => {}, undoMark: () => ({ label: 'Αναίρεση', fn() {} }), boot: {}, audit: [] };
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  await act(async () => { root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(StatefulNav, null, React.createElement(CentreCard))))); });
  return cmds;
}

describe('PD.2d: «Τέλος ΕΣΣΟ…»', () => {
  it('the button shows only while the series has men in the strength', async () => {
    await open(mk(0)); expect(text()).toContain('Φέρε κι άλλους…'); expect(text()).not.toContain('Τέλος ΕΣΣΟ…');
  });
  it('three steps, the check lines, the gate, and ONE command at the final press', async () => {
    const cmds = await open(mk(5));
    expect(text()).toContain('Τέλος ΕΣΣΟ…'); await click('Τέλος ΕΣΣΟ…');
    expect(text()).toContain('Τέλος ΕΣΣΟ 2026 Δ΄ · Βήμα 1 από 3');
    for (const s of ['Ποιοι μένουν στην οργανική', 'Θέσεις και έξοδοι', 'Έλεγχος']) expect(text()).toContain(s);
    const first = document.body.querySelectorAll('li input[type=checkbox]:not([aria-label])')[0] as HTMLInputElement;
    await act(async () => { first.click(); }); // one man stays
    await click('Συνέχεια'); expect(text()).toContain('Βήμα 2 από 3'); expect(text()).toContain('Μέρα'); expect(text()).toContain('Ώρα');
    await click('Συνέχεια'); expect(text()).toContain('Βήμα 3 από 3');
    for (const s of ['Πότε', 'Φεύγουν', 'Μένουν στην οργανική', 'Θέσεις', 'Έξοδοι', 'Οργανική δύναμη', 'Μετά το τέλος', 'Κατάλαβα: φεύγουν 4 στρατιώτες στις 05/02']) expect(text(), s).toContain(s);
    const red = btn('Τέλος ΕΣΣΟ στις 05/02')!; expect(red.disabled).toBe(true); await act(async () => { red.click(); }); expect(cmds).toHaveLength(0);
    await click('Άλλαξε'); expect(text()).toContain('Βήμα 2 από 3'); // the first «Άλλαξε» is the line «Πότε»: step 2
  });
  it('after the tick box the red press runs ONE leaveStrength with the series', async () => {
    const cmds = await open(mk(5));
    await click('Τέλος ΕΣΣΟ…'); await click('Συνέχεια'); await click('Συνέχεια');
    const ack = [...document.body.querySelectorAll('label.essoend__ack input')][0] as HTMLInputElement;
    await act(async () => { ack.click(); });
    const red = btn('Τέλος ΕΣΣΟ στις 05/02')!; expect(red.disabled).toBe(false); await act(async () => { red.click(); });
    expect(cmds).toHaveLength(1);
    expect(cmds[0]).toMatchObject({ t: 'leaveStrength', pids: [11, 12, 13, 14, 15], on: '2027-02-05', at: '14:00', why: 'Τέλος ΕΣΣΟ', esso: { s: 'Δ', y: 2026, stay: [] } });
  });
});
