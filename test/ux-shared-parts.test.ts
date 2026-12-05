// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// UX v2 step 1 (plan 4/12, section 8): the three shared parts of the daily screens, the day strip («DateBar» with the state of
// each day in words), the next-step banner («NextStep») and the dock «Το χαρτί» («PaperDock», «ExportDock»). Only made-up names.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { fakeState } from './fixtures';
import { addDays } from '../src/core/lib/dates';
import { StoreCtx, ExportCtx } from '../src/renderer/shared/model';
import { DateBar, NextStep, PaperDock, emptyNote, ToastProvider } from '../src/renderer/shared/ui';
import { ExportDock } from '../src/renderer/widgets/export';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const TODAY = '2026-11-09';
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  (window as any).matchMedia = (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  (Element.prototype as any).scrollIntoView = () => {};
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });
async function mount(el: React.ReactElement, calls: unknown[][] = []) {
  const state = fakeState(5);
  const store: any = { state, today: TODAY, tomorrow: addDays(TODAY, 1), refresh: async () => {}, run: async () => state, boot: { templates: [] } };
  const ex = async (...a: unknown[]) => { calls.push(a); return true; };
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  await act(async () => { root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(ExportCtx.Provider, { value: ex as any }, el)))); });
  return host;
}
const btns = (h: HTMLElement) => [...h.querySelectorAll<HTMLButtonElement>('button.daybtn')];

describe('η λωρίδα των ημερών', () => {
  const days = [0, 1, 2].map(n => addDays(TODAY, n));
  it('λέει με λέξεις την κατάσταση κάθε μέρας, από τον αριθμό των κενών θέσεων', async () => {
    const empty: Record<string, number> = { [days[0]]: 2, [days[1]]: 0, [days[2]]: 1 };
    const h = await mount(React.createElement(DateBar, { value: days[0], onChange() {}, days, count: (d: string) => empty[d] }));
    const t = btns(h).map(b => b.textContent);
    expect(t[0]).toContain('2 κενές'); expect(t[1]).toContain('όλες γεμάτες ✓'); expect(t[2]).toContain('1 κενή');
    expect(t[0]).toContain('σήμερα'); expect(t[1]).toContain('αύριο');
    expect(btns(h)[0].getAttribute('aria-pressed')).toBe('true'); expect(btns(h)[1].getAttribute('aria-pressed')).toBe('false');
    // ο χρωματισμός δεν είναι το μόνο σημάδι: οι λέξεις υπάρχουν και χωρίς αυτόν
    expect(btns(h)[0].querySelector('.daybtn__n')!.className).toContain('is-bad'); expect(btns(h)[1].querySelector('.daybtn__n')!.className).toContain('is-ok');
  });
  it('η «note» κερδίζει το «count» (χωρίς «note» μετρά το «count»)· μια μέρα χωρίς κατάσταση δεν έχει δεύτερη γραμμή· το κλικ λέει ποια μέρα', async () => {
    const got: string[] = [];
    const h = await mount(React.createElement(DateBar, { value: days[0], onChange: (d: string) => got.push(d), days, count: () => 5, note: (d: string) => d === days[0] ? { text: '2 έξοδοι · 1 ΔΝ' } : d === days[1] ? 'κανένας' : null }));
    const b = btns(h);
    expect(b[0].querySelector('.daybtn__n')!.textContent).toBe('2 έξοδοι · 1 ΔΝ'); expect(b[1].querySelector('.daybtn__n')!.textContent).toBe('κανένας');
    expect(b[2].querySelector('.daybtn__n')!.textContent).toBe('5 κενές');
    await act(async () => { b[1].click(); }); expect(got).toEqual([days[1]]);
    const h2 = await mount(React.createElement(DateBar, { value: days[0], onChange() {}, days }));
    expect(h2.querySelectorAll('.daybtn__n')).toHaveLength(0);
  });
  it('μια αργία φαίνεται με τη λέξη «αργία»', async () => {
    // 2026-11-09 is a Monday; the 2026-12-25 holiday is in the default list of holidays
    const hol = '2026-12-25';
    const h = await mount(React.createElement(DateBar, { value: hol, onChange() {}, days: [hol], count: () => 1 }));
    expect(btns(h)[0].querySelector('.daybtn__n')!.textContent).toBe('αργία · 1 κενή');
    expect(btns(h)[0].getAttribute('data-tip')).toContain('Αργία:');
  });
  it('emptyNote: 0 = γεμάτες, 1 = κενή, πολλές = κενές', () => {
    expect(emptyNote(0)).toEqual({ text: 'όλες γεμάτες ✓', tone: 'ok' }); expect(emptyNote(1).text).toBe('1 κενή'); expect(emptyNote(7)).toEqual({ text: '7 κενές', tone: 'bad' });
  });
});

describe('το πλαίσιο του επόμενου βήματος', () => {
  it('έχει σημάδι, τίτλο, γραμμή βοήθειας, κουμπιά και λεπτομέρειες· το «bad» διαβάζεται αμέσως', () => {
    const a = renderToStaticMarkup(React.createElement(NextStep, { tone: 'warn', title: 'Λείπουν 2 θέσεις', actions: React.createElement('button', null, 'Συμπλήρωσε αυτόματα'), details: React.createElement('ul', null, React.createElement('li', null, 'x')) }, 'Η εφαρμογή βάζει όποιον έχει σειρά.'));
    expect(a).toContain('next-step next-step--warn'); expect(a).toContain('role="status"'); expect(a).toContain('Λείπουν 2 θέσεις'); expect(a).toContain('Η εφαρμογή βάζει όποιον έχει σειρά.');
    expect(a).toContain('next-step__acts'); expect(a).toContain('next-step__more'); expect(a).toMatch(/aria-hidden="true">!</);
    const b = renderToStaticMarkup(React.createElement(NextStep, { tone: 'bad', title: 'Δεν βγαίνει' }));
    expect(b).toContain('role="alert"'); expect(b).not.toContain('next-step__acts'); expect(b).not.toContain('next-step__sub');
    expect(renderToStaticMarkup(React.createElement(NextStep, { tone: 'ok', title: 'Έτοιμο' }))).toMatch(/aria-hidden="true">✓</);
    expect(renderToStaticMarkup(React.createElement(NextStep, { tone: 'info', title: 'Ξέρεις' }))).toMatch(/aria-hidden="true">i</);
  });
});

describe('το «Το χαρτί»', () => {
  it('PaperDock: όνομα, κατάσταση με λέξεις και τα κουμπιά', () => {
    const a = renderToStaticMarkup(React.createElement(PaperDock, { title: 'ΦΡΟΥΡΑ Σάβ 05/12', status: 'Θα βγει με 2 κενές θέσεις', tone: 'bad' }, React.createElement('button', null, 'Εκτύπωση')));
    expect(a).toContain('aria-label="Το χαρτί"'); expect(a).toContain('Το χαρτί: ΦΡΟΥΡΑ Σάβ 05/12'); expect(a).toContain('Θα βγει με 2 κενές θέσεις'); expect(a).toContain('paper-dock__state is-bad'); expect(a).toContain('Εκτύπωση');
    expect(renderToStaticMarkup(React.createElement(PaperDock, { title: 'Χ' }))).not.toContain('paper-dock__state');
  });
  it('ExportDock: «Δες το χαρτί», «Εκτύπωση», «Αποθήκευση σε Excel», «Υπογραφές» με αυτή τη σειρά· κάθε κουμπί κάνει το δικό του', async () => {
    const calls: unknown[][] = []; let viewed = 0;
    const h = await mount(React.createElement(ExportDock, { kind: 'froura', date: TODAY, label: 'η ΦΡΟΥΡΑ', title: 'ΦΡΟΥΡΑ', status: 'Έτοιμο', onView: () => { viewed++; } }), calls);
    const words = [...h.querySelectorAll('.paper-dock__acts button')].map(b => (b.textContent || '').trim());
    const i = (w: string) => words.findIndex(x => x.includes(w));
    expect(i('Δες το χαρτί')).toBeGreaterThanOrEqual(0); expect(i('Δες το χαρτί')).toBeLessThan(i('Εκτύπωση')); expect(i('Εκτύπωση')).toBeLessThan(i('Αποθήκευση σε Excel')); expect(i('Αποθήκευση σε Excel')).toBeLessThan(i('Υπογραφές'));
    const click = async (w: string) => act(async () => { ([...h.querySelectorAll('.paper-dock__acts button')] as HTMLButtonElement[]).find(b => (b.textContent || '').includes(w))!.click(); });
    await click('Δες το χαρτί'); expect(viewed).toBe(1); expect(calls).toHaveLength(0);
    await click('Αποθήκευση σε Excel'); expect(calls[0].slice(0, 4)).toEqual(['froura', TODAY, 'η ΦΡΟΥΡΑ', false]);
    await click('Εκτύπωση'); expect(calls[1].slice(0, 4)).toEqual(['froura', TODAY, 'η ΦΡΟΥΡΑ', true]);
  });
  it('ExportDock χωρίς onView δεν έχει «Δες το χαρτί»', async () => {
    const h = await mount(React.createElement(ExportDock, { kind: 'froura', date: TODAY, label: 'η ΦΡΟΥΡΑ', title: 'ΦΡΟΥΡΑ' }));
    expect(h.textContent).not.toContain('Δες το χαρτί'); expect(h.textContent).toContain('Αποθήκευση σε Excel');
  });
});
