// @vitest-environment jsdom
// biome-ignore-all format: dense test code, like the other cell-map tests
// PR 2.16 (P-192 P-194 a P-198 a b): a copy of a set of services keeps the map; the set list has a title; «Διαγραφή» asks.
import { afterEach, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { apply, type Ctx } from '../src/core/commands';
import { cellMapFor, type CellMap } from '../src/core/excel-in/cellMap';
import { mapsForCopy } from '../src/core/commands/phaseMaps';
import type { AppState } from '../src/core/model/state';
import { BlocksCard } from '../src/renderer/pages/settings/ui/sections/BlocksCard';
import { StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import { phaseTip } from '../src/renderer/pages/settings/model/blocksView';
import { fakeState } from './fixtures';
import { waitUntil } from './support/wait';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let seq = 0; const ctx: Ctx = { today: '2026-10-12', newId: () => 'n' + ++seq };
const slots = [{ ref: 'C3', t: 'seat', k: 'th1', part: 'who' }, { ref: 'C4', t: 'seat', k: 'th2', part: 'who' }] as CellMap['slots'];
const map = (o: Partial<CellMap> = {}): CellMap => ({ id: 'm1', kind: 'services', phase: 'sven', name: 'ky', sheet: 'ΚΥ', hash: 'h1', done: true, slots, ...o }) as CellMap;
const withMap = (m: CellMap[]): AppState => { const s = fakeState(30); return { ...s, settings: { ...s.settings, cellMaps: m as any } }; };

describe('P-192: το αντίγραφο σετ παίρνει τον χάρτη', () => {
  it('ο χάρτης της ΣΒΕΝ γίνεται και χάρτης του αντιγράφου, με τις ίδιες θέσεις· ο αρχικός μένει', () => {
    const s = apply(withMap([map()]), { t: 'addPhase', name: 'Άσκηση', from: 'sven' }, ctx).state;
    const id = s.settings.phases!.at(-1)!.id;
    const own = cellMapFor(s.settings, 'services', 'h1', id)!;
    expect(own.done).toBe(true); expect(own.slots).toEqual(slots); expect(own.phase).toBe(id);
    expect(cellMapFor(s.settings, 'services', 'h1', 'sven')!.id).toBe('m1');
    expect(s.settings.cellMaps).toHaveLength(2);
    expect(new Set(s.settings.cellMaps!.map((m) => m.id)).size).toBe(2);
  });
  it('αντίγραφο αντιγράφου παίρνει τον χάρτη του· χάρτης άλλης φάσης ή ΗΚΑΙ δεν αντιγράφεται', () => {
    const s0 = withMap([map(), map({ id: 'm2', phase: 'spen' }), map({ id: 'm3', kind: 'hkai', phase: undefined })]);
    const s1 = apply(s0, { t: 'addPhase', name: 'Α', from: 'sven' }, ctx).state;
    const a = s1.settings.phases!.at(-1)!.id;
    expect(s1.settings.cellMaps).toHaveLength(4);
    const s2 = apply(s1, { t: 'addPhase', name: 'Β', from: a }, ctx).state;
    expect(cellMapFor(s2.settings, 'services', 'h1', s2.settings.phases!.at(-1)!.id)).not.toBeNull();
    expect(s2.settings.cellMaps).toHaveLength(5);
  });
  it('χωρίς χάρτη δεν αλλάζει τίποτα στα cellMaps', () => {
    const s = apply(fakeState(30), { t: 'addPhase', name: 'Χ', from: 'sven' }, ctx).state;
    expect(s.settings.cellMaps).toBeUndefined();
    expect(mapsForCopy(undefined, 'sven', 'f1', () => 'x')).toEqual([]);
  });
});

describe('P-198 b: τα λόγια', () => {
  it('δικό σου σετ υπηρεσιών, όχι έντυπο', () => {
    expect(phaseTip({ id: 'f1', base: 'sven', custom: true })).toBe('Δικό σου σετ υπηρεσιών, βγαίνει στο Excel με το έντυπο της ΣΒΕΝ');
    const s = apply(fakeState(30), { t: 'addPhase', name: 'Χ', from: 'sven' }, ctx);
    expect(s.text).toMatch(/^Νέο σετ υπηρεσιών/);
  });
});

describe('P-194 a, P-198 a: τίτλος και ερώτηση πριν τη διαγραφή', () => {
  let root: Root | null = null; let host: HTMLElement | null = null;
  afterEach(() => { act(() => root?.unmount()); host?.remove(); });
  const btn = (re: RegExp) => Array.from(document.body.querySelectorAll('button')).find((b) => re.test(b.textContent || ''));
  it('το «Διαγραφή» ανοίγει ερώτηση· η εντολή τρέχει μόνο με το δεύτερο «Διαγραφή»', async () => {
    const st = apply(fakeState(30), { t: 'addPhase', name: 'Δοκιμή', from: 'sven' }, ctx).state;
    const own = st.settings.phases!.at(-1)!.id;
    const cmds: any[] = [];
    const store: any = { state: st, today: '2026-10-13', refresh: async () => {}, sync: async () => {}, run: async (c: any) => { cmds.push(c); return true; } };
    window.history.replaceState({}, '');
    host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
    await act(async () => { root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(BlocksCard)))); });
    expect(host.textContent).toContain('Σετ υπηρεσιών');
    expect(host.textContent).toContain('+ Νέο σετ υπηρεσιών…');
    expect(host.textContent).not.toContain('Νέο έντυπο');
    await act(async () => { btn(/^ΦΡΟΥΡΑ ΔΟΚΙΜΗ/)!.click(); });
    await act(async () => { btn(/^Διαγραφή$/)!.click(); });
    await waitUntil(() => !!document.body.querySelector('[role=alertdialog]'), 'η ερώτηση άνοιξε');
    expect(cmds.some((c) => c.t === 'delPhase')).toBe(false);
    await act(async () => { Array.from(document.body.querySelectorAll('[role=alertdialog] button')).find((b) => /^Άκυρο$/.test(b.textContent || ''))!.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
    expect(cmds.some((c) => c.t === 'delPhase')).toBe(false);
    await act(async () => { btn(/^Διαγραφή$/)!.click(); });
    await act(async () => { Array.from(document.body.querySelectorAll('[role=alertdialog] button')).find((b) => /^Διαγραφή$/.test(b.textContent || ''))!.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
    await waitUntil(() => cmds.some((c) => c.t === 'delPhase' && c.id === own), 'η διαγραφή έτρεξε');
  });
});
