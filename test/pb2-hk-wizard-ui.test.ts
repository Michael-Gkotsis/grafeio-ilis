// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// PB.2a (mockups A11-A15): the «Οδηγός ΗΚΑΙ» opens by the route param `hkwiz`, walks the five steps and closes with «Τέλος».
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { Command } from '../src/shared/commands';
import { emptyState } from '../src/core/model/state';
import { HkWizardHost } from '../src/renderer/pages/hkai/ui/HkWizardHost';
import { StoreCtx, ScopeCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/ui';
import { StatefulNav } from './support/stateful-nav';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

const pv = { css: '', sheets: [{ name: 'Μπροστά', html: '<div class="pg">μπροστά</div>', pages: 1 }, { name: 'Πίσω', html: '<div class="pg">πίσω</div>', pages: 1 }], warnings: ['Το έντυπο έχει 3 παλιά κελιά.'], marks: [], ms: 0 };
async function show(params: Record<string, unknown>, scope: Record<string, unknown> = {}) {
  const runs: Command[] = [], previews: unknown[] = [];
  (window as any).api = { formPreview: async (r: unknown) => { previews.push(r); return pv; }, formSave: async () => ({ ok: true }) };
  const store: any = { state: emptyState(), today: '2026-12-15', tomorrow: '2026-12-16', run: async (c: Command) => { runs.push(c); return emptyState(); }, refresh: async () => {}, undoMark: () => ({ label: 'Αναίρεση', fn() {} }), boot: { outputDir: 'C:\\Έγγραφα\\Γραφείο Ίλης' }, audit: [] };
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  const el = React.createElement(ScopeCtx.Provider, { value: { office: null, all: null, loading: false, setScope() {}, notice: null, closeNotice() {}, ...scope } as any }, React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(StatefulNav, { start: params }, React.createElement(HkWizardHost)))));
  await act(async () => { root!.render(el); });
  for (let i = 0; i < 100 && params.hkwiz && !scope.office && !text().includes('Οδηγός'); i++) await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
  await act(async () => { await new Promise((r) => setTimeout(r, 80)); });
  return { runs, previews };
}
const btn = (t: string) => [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim().startsWith(t)) as HTMLButtonElement | undefined;
const click = async (t: string) => { const b = btn(t); expect(b, t).toBeTruthy(); await act(async () => { b!.click(); }); };
const text = () => document.body.textContent || '';

describe('«Οδηγός ΗΚΑΙ»', () => {
  it('δεν ανοίγει χωρίς την παράμετρο hkwiz ούτε σε γραφείο μόνο για ανάγνωση', async () => {
    await show({});
    expect(text()).not.toContain('Οδηγός');
    expect(host!.querySelector('.hkwiz')).toBeNull();
    await act(async () => root!.unmount()); host!.remove();
    await show({ hkwiz: '1' }, { office: { id: 'x' } });
    expect(text()).not.toContain('Οδηγός ΗΚΑΙ');
  });
  it('ανοίγει με την παράμετρο, περνά και τα 5 βήματα και το «Τέλος» τον κλείνει', async () => {
    const { runs, previews } = await show({ hkwiz: '1' });
    expect(text()).toContain('Οδηγός ΗΚΑΙ · Βήμα 1 από 5');
    expect(text()).toContain('Ποιο χαρτί βγάζεις κάθε μέρα;');
    expect(text()).toContain('Το έντυπο της εφαρμογής');
    expect(text()).toContain('Το Excel της μονάδας μου…');
    expect(text()).toContain('Πυροβολαρχία / Μοίρα');
    expect(text()).toContain('Η ΗΚΑΙ μετρά στις');
    expect(text()).toContain('Πού γράφεται το αρχείο');
    expect(text()).toContain('C:\\Έγγραφα\\Γραφείο Ίλης');
    expect(previews[0]).toMatchObject({ kind: 'hkai', date: '2026-12-15' });
    expect(btn('‹ Πίσω')).toBeUndefined();
    await click('Επόμενο');
    expect(text()).toContain('Οδηγός ΗΚΑΙ · Βήμα 2 από 5');
    expect(text()).toContain('Δικές μου στήλες');
    expect(btn('Παράλειψη (όπως είναι)')).toBeTruthy();
    await click('Επόμενο');
    expect(text()).toContain('Βήμα 3 από 5');
    expect(text()).toContain('Κεφαλίδα της ΗΚΑΙ');
    expect(text()).toContain('Υπογραφές της ΗΚΑΙ');
    await click('Επόμενο');
    expect(text()).toContain('Τι γράφει η πίσω σελίδα;');
    expect(text()).toContain('Ενότητες της ΗΚΑΙ');
    await click('Παράλειψη (όπως είναι)');
    expect(text()).toContain('Βήμα 5 από 5');
    expect(text()).toContain('Μετρήθηκαν όλοι');
    expect(text()).toContain('Το έντυπο έχει 3 παλιά κελιά.');
    expect(text()).toContain('Βήμα 2 · Γραμμές και στήλες');
    expect(text()).toContain('Μετά το «Τέλος»');
    expect(btn('Επόμενο')).toBeUndefined();
    await click('Βήμα 2 · Γραμμές');
    expect(text()).toContain('Βήμα 2 από 5');
    await click('Επόμενο'); await click('Επόμενο'); await click('Επόμενο');
    await click('Τέλος');
    expect(text()).not.toContain('Οδηγός ΗΚΑΙ');
    expect(runs).toHaveLength(0);
  });
  it('μια αλλαγή στις υπογραφές γράφεται όταν πας σε άλλο βήμα (δεν χάνεται)', async () => {
    const { runs } = await show({ hkwiz: '3' });
    const del = document.body.querySelector('[aria-label="Αφαίρεση υπογραφής 2"]') as HTMLButtonElement;
    expect(del).toBeTruthy();
    await act(async () => { del.click(); });
    await click('Επόμενο');
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({ t: 'setSettings' });
    expect((runs[0] as any).settings.sigs.hkai).toHaveLength(1);
    expect(text()).toContain('Βήμα 4 από 5');
  });
  it('η παράμετρος hkwiz=4 ανοίγει στο βήμα 4', async () => {
    await show({ hkwiz: '4' });
    expect(text()).toContain('Βήμα 4 από 5');
  });
});
