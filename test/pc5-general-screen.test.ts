// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// PC.5a (mockup C10): the row «Γενικό πρότυπο υπηρεσιών της μονάδας» in Ρυθμίσεις › Αρχεία Excel › Έντυπα. Fake data only.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { fakeState } from './fixtures';
import type { AppState } from '../src/core/model/state';
import { GeneralRow } from '../src/renderer/pages/settings/ui/sections/GeneralRow';
import { fromChoices, generalPatch, generalSets, mapLineOf, shownFrom, withFrom } from '../src/renderer/pages/settings/model/generalView';
import { StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import { draftMap } from '../src/main/cellMapModel';
import type { MapSlot } from '../src/core/excel-in/cellMap';

const env = globalThis as unknown as Record<string, unknown>;
env.IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null; let host: HTMLElement | null = null;
beforeAll(() => {
  (window as unknown as Record<string, unknown>).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  env.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });
const btn = (re: RegExp) => [...document.body.querySelectorAll('button')].find((x) => re.test(x.textContent || '')) as HTMLButtonElement | undefined;
async function show(s: AppState) {
  const store = { state: s, today: '2026-11-16', refresh: async () => {}, run: async () => s };
  const opened: unknown[] = [];
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  await act(async () => { root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store as never }, React.createElement(GeneralRow, { openMap: (f: string, file: string) => opened.push([f, file]), pickOwn: () => {} })))); });
  return opened;
}
const withSettings = (s: AppState, patch: object): AppState => ({ ...s, settings: { ...s.settings, ...patch } });

describe('η γραμμή του γενικού προτύπου', () => {
  it('χωρίς γενικό αρχείο: το λέει, δεν έχει «Χάρτης…», και οι επιλογές κάθε σετ δεν έχουν «Το γενικό πρότυπο»', async () => {
    await show(fakeState(10));
    expect(document.body.textContent).toContain('Γενικό πρότυπο υπηρεσιών της μονάδας');
    expect(document.body.textContent).toContain('Δεν έχεις βάλει γενικό πρότυπο');
    expect(btn(/^Χάρτης…$/)).toBeFalsy(); expect(btn(/^Διάλεξε αρχείο…$/)).toBeTruthy();
    expect(document.querySelectorAll('.general__tr').length).toBe(0);
    expect(fromChoices(false, undefined, (x) => x).map((c) => c.value)).toEqual(['app']);
    expect(fromChoices(false, '/x/Δικό.xlsx', (x) => x).map((c) => c.value)).toEqual(['own', 'app']);
  });
  it('με γενικό αρχείο: δείχνει αρχείο › φύλλο, γραμμή χάρτη ανά σετ, κουμπιά, και ένα επιλεγμένο «Από πού βγαίνει» ανά σετ', async () => {
    const slots: MapSlot[] = [{ ref: 'A1', t: 'seat', k: 'th1', part: 'name' } as MapSlot];
    const map = draftMap({ sheet: 'ΦΡΟΥΡΑ', phase: 'sven', slots, skip: [], done: true }, 'h', { id: 'm', name: 'ΦΡΟΥΡΑ_ΜΟΝΑΔΑΣ', done: true });
    const s = withSettings(fakeState(10), { svcGeneral: { file: '/x/ΦΡΟΥΡΑ_ΜΟΝΑΔΑΣ.xlsx', sheet: 'ΦΡΟΥΡΑ' }, cellMaps: [map] });
    const opened = await show(s);
    const t = document.body.textContent || '';
    expect(t).toContain('ΦΡΟΥΡΑ_ΜΟΝΑΔΑΣ.xlsx › ΦΡΟΥΡΑ'); expect(t).toContain('πλήρης (1 κελιά)');
    expect(t).toContain('Το γενικό πρότυπο');
    expect(btn(/^Άλλο αρχείο…$/)).toBeTruthy();
    await act(async () => { btn(/^Χάρτης…$/)!.click(); });
    expect(opened).toEqual([[generalSets(s.settings)[0].form, '/x/ΦΡΟΥΡΑ_ΜΟΝΑΔΑΣ.xlsx']]);
    expect(document.querySelectorAll('.general__tr').length).toBe(generalSets(s.settings).length);
  });
});

describe('οι κανόνες της γραμμής', () => {
  it('μία επιλογή ενός σετ γράφει μόνο εκείνο το σετ· το γενικό αρχείο βγαίνει με ένα patch', () => {
    const s = withSettings(fakeState(10), { svcFrom: { spen: 'own' } });
    expect(withFrom(s.settings, 'sven', 'gen')).toEqual({ spen: 'own', sven: 'gen' });
    expect(generalPatch('/a.xlsx', 'S')).toEqual({ svcGeneral: { file: '/a.xlsx', sheet: 'S' } });
    expect(generalPatch('')).toEqual({ svcGeneral: undefined });
    expect(mapLineOf(s.settings, 'ΣΒΕΝ', 'sven', 'a')).toBe('ΣΒΕΝ δεν έχει χάρτη');
    const one = generalSets(s.settings)[0];
    expect(shownFrom({ ...one, from: 'own', ownFile: undefined })).toBe('app');
    expect(shownFrom({ ...one, from: 'own', ownFile: '/x/Δικό.xlsx' })).toBe('own');
    expect(shownFrom({ ...one, from: 'gen' })).toBe('gen');
  });
});
