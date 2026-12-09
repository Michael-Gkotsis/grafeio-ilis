// biome-ignore-all format: dense test code, one line per check
// Έντυπα redesign, step B (plan `designs/entypa-ux-2026-12-05/sxedio.md`, sections 5 and 7): the new list. Three tabs, one
// main button on the head, a row for each form with «Περισσότερα ▾», the question before a delete. Nothing of the old
// list goes away: each old button is found in its new place and does the same thing. Only made-up names.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { paletteActions } from '../src/renderer/app/paletteActions';
import { ReportsScreen } from '../src/renderer/screens/reports';
import { FORM_PARAM } from '../src/shared/repPage';
import type { Nav } from '../src/renderer/shared/model';
import { fakeState } from './fixtures';
import * as H from './support/screens-harness';
import { loadWorld, withState, type BehaviourWorld } from './support/behaviour';
import { buttonsOf, flat, textOfHtml, textsIn } from './support/html';
import { settle, startSession, type Session } from './support/probe';

vi.mock('react', async orig => (await import('./support/ssr-shims')).mockReactProbe(orig));
vi.mock('react-dom', async orig => (await import('./support/ssr-shims')).mockReactDom(orig));
vi.mock('react/jsx-runtime', async orig => (await import('./support/ssr-shims')).mockJsxRuntime(orig));
vi.mock('react/jsx-dev-runtime', async orig => (await import('./support/ssr-shims')).mockJsxRuntime(orig));

let bw: BehaviourWorld;
beforeAll(async () => { bw = await loadWorld(); });
let session: Session | null = null;
afterEach(() => { session?.stop(); session = null; });
const open = (params: Record<string, unknown> = {}, nav: Partial<Nav> = {}, world: H.World = bw.world): Session => {
  session?.stop();
  session = startSession(() => H.renderIn(world, 'reports', params, createElement(ReportsScreen as never), {}, nav));
  return session;
};
const selectedTab = (out: string) => flat(out).match(/role="tab" aria-selected="true">([^<]*)</)?.[1];
const labels = (out: string) => buttonsOf(out).map(b => b.label);
const form = () => bw.world.state.settings.reports![0];

describe('Έντυπα: τρεις καρτέλες', () => {
  it('η οθόνη ανοίγει στα «Τα χαρτιά της μέρας»· οι άλλες δύο καρτέλες ανοίγουν με την παράμετρό τους', () => {
    expect(selectedTab(open().render())).toBe('Τα χαρτιά της μέρας');
    expect(selectedTab(open({ repTab: 'ready' }).render())).toBe('Τα έντυπά μου (1)');
    expect(selectedTab(open({ repTab: 'tpls' }).render())).toBe('Τα Excel που έφερα (1)');
  });
  it('ένα πάτημα σε καρτέλα αλλάζει μόνο την παράμετρο της οθόνης', () => {
    const set = vi.fn();
    const s = open({}, { set });
    s.render();
    s.press('Τα έντυπά μου (1)'); s.press('Τα Excel που έφερα (1)'); s.press('Τα χαρτιά της μέρας');
    expect(set.mock.calls.map(c => c[0])).toEqual([{ repTab: 'ready' }, { repTab: 'tpls' }, { repTab: undefined }]);
  });
  it('Ctrl+K «Τα έντυπά μου» ανοίγει την καρτέλα του', () => {
    const calls: unknown[][] = [];
    const actions = paletteActions({ nav: { go: (...a: unknown[]) => calls.push(a) } as never, state: fakeState(4), today: H.TODAY, tomorrow: H.TOMORROW, usb() {} });
    actions.find(a => a.t === 'Τα έντυπά μου')!.fn();
    expect(calls).toEqual([['reports', { repTab: 'ready' }]]);
    expect(selectedTab(open(calls[0][1] as Record<string, unknown>).render())).toBe('Τα έντυπά μου (1)');
  });
  it('ένα κύριο κουμπί στην κεφαλή: «+ Νέο έντυπο», και «Φέρε ένα Excel που έχω…» στην καρτέλα των αρχείων', () => {
    const head = (out: string) => labels(out).filter(l => l === '+ Νέο έντυπο' || l === 'Φέρε ένα Excel που έχω…');
    expect(head(open().render())).toEqual(['+ Νέο έντυπο']);
    expect(head(open({ repTab: 'ready' }).render())).toEqual(['+ Νέο έντυπο']);
    expect(head(open({ repTab: 'tpls' }).render())).toEqual(['Φέρε ένα Excel που έχω…']);
  });
  it('ένα έντυπο που ανοίγει γυρίζει στα «Τα έντυπά μου»: εκεί είναι το νέο έντυπο όταν κλείσει η σελίδα', () => {
    const set = vi.fn();
    const s = open({}, { set });
    s.render(); s.press('+ Νέο έντυπο');
    expect(set).toHaveBeenCalledTimes(1);
    expect(set.mock.calls[0][0]).toMatchObject({ repTab: 'ready' });
    expect(set.mock.calls[0][0][FORM_PARAM]).toBeTruthy();
    const up = vi.fn();
    const t = open({ repTab: 'tpls' }, { set: up });
    t.render(); t.press('Φέρε ένα Excel που έχω…');
    expect(up.mock.calls[0][0][FORM_PARAM]).toMatchObject({ start: 'upload' });
  });
});

describe('Έντυπα › «Τα χαρτιά της μέρας»', () => {
  it('κάθε χαρτί έχει τη γραμμή του, την κατάστασή του και το κουμπί της οθόνης του', () => {
    const go = vi.fn();
    const s = open({}, { go });
    const out = s.render();
    const text = textOfHtml(out);
    for (const t of ['ΦΡΟΥΡΑ, για αύριο', 'ΗΚΑΙ, για σήμερα', 'Ημερήσια Διαταγή, για αύριο', 'Εξοδούχοι και παραμένοντες, για σήμερα']) expect(text, t).toContain(t);
    expect(text).toMatch(/χαρτιά της μέρας (θέλει|θέλουν) κάτι από εσένα\.|χαρτιά της μέρας είναι έτοιμα\./);
    s.press('Άνοιξε τις Υπηρεσίες'); s.press('Άνοιξε την ΗΚΑΙ'); s.press('Άνοιξε την Ημερήσια Διαταγή'); s.press('Άνοιξε τους Εξοδούχους');
    // the same places as the old row of buttons «Της μέρας»
    expect(go.mock.calls).toEqual([['guard', { guardDate: H.TOMORROW }], ['hkai', { hkaiDate: H.TODAY }], ['hd', { hdDate: H.TOMORROW }], ['outs', { outDate: H.TODAY }]]);
  });
  it('το κουμπί της μπάρας ανοίγει το παράθυρο «Τα χαρτιά της μέρας»', () => {
    const s = open();
    expect(textsIn(s.render(), 'h2')).not.toContain('Τα χαρτιά της μέρας');
    s.press(/^Βγάλε (όσα είναι έτοιμα|τα όλα μαζί)…$/);
    expect(textsIn(s.render(), 'h2')).toContain('Τα χαρτιά της μέρας');
  });
});

describe('Έντυπα › «Τα έντυπά μου»: μία γραμμή για κάθε έντυπο', () => {
  it('η γραμμή έχει το όνομα, το έντυπο με λόγια, πότε βγήκε και τρία κουμπιά με λέξεις', () => {
    const out = open({ repTab: 'ready' }).render();
    const text = textOfHtml(out);
    expect(text).toContain(form().name);
    expect(text).toContain('Όλοι οι στρατιώτες');
    expect(text).toContain('Δεν έχει βγει ακόμα');
    for (const l of ['Βγάλε', 'Εκτύπωση', 'Άλλαξε']) expect(labels(out), l).toContain(l);
    // the old row had seven buttons; the rare ones are behind «Περισσότερα»
    for (const l of ['Υπογραφές…', 'Ιστορικό', 'Αντίγραφο', 'Τύπωσε']) expect(labels(out), l).not.toContain(l);
    expect(flat(out)).toContain('aria-label="Περισσότερα: ' + form().name + '"');
  });
  it('«Άλλαξε» ανοίγει τη σελίδα του εντύπου', () => {
    const set = vi.fn();
    const s = open({ repTab: 'ready' }, { set });
    s.render(); s.press('Άλλαξε');
    expect(set.mock.calls[0][0][FORM_PARAM]).toEqual({ id: form().id });
  });
  it('«Περισσότερα»: Υπογραφές στο χαρτί, Ιστορικό, άλλο ένα σαν αυτό και, χωριστά και κόκκινο, το σβήσιμο', () => {
    const s = open({ repTab: 'ready' });
    s.render(); s.press('Περισσότερα: ' + form().name);
    const out = s.render();
    const items = [...flat(out).matchAll(/<button type="button" role="menuitem"[^>]*class="([^"]*)"[^>]*><span class="more__lbl">([^<]*)<\/span>/g)].map(m => [m[2], m[1].includes('danger')]);
    expect(items).toEqual([['Υπογραφές στο χαρτί…', false], ['Ιστορικό…', false], ['Φτιάξε άλλο ένα σαν αυτό', false], ['Σβήσε το έντυπο…', true]]);
    s.press(/^Ιστορικό…/);
    expect(textsIn(s.render(), 'h2')).toContain('Ιστορικό: ' + form().name);
  });
  it('«Υπογραφές στο χαρτί…» ανοίγει το παράθυρο των υπογραφών του εντύπου', () => {
    const s = open({ repTab: 'ready' });
    s.render(); s.press('Περισσότερα: ' + form().name); s.render();
    s.press(/^Υπογραφές στο χαρτί…/);
    expect(textOfHtml(s.render())).toContain('Να μείνουν για αυτό το έντυπο');
  });
  it('το σβήσιμο ρωτά πρώτα με το όνομα του εντύπου· «Όχι» δεν σβήνει, «Ναι» σβήνει με μία αλλαγή', async () => {
    const run = vi.fn(async () => null);
    const world = withState(bw.world, bw.world.state, { run });
    const s = open({ repTab: 'ready' }, {}, world);
    s.render(); s.press('Περισσότερα: ' + form().name); s.render();
    s.press(/^Σβήσε το έντυπο…/);
    const ask = s.render();
    expect(textsIn(ask, 'h2')).toContain('Να σβηστεί το έντυπο «' + form().name + '»;');
    expect(textOfHtml(ask)).toContain('Μπορείς να το πάρεις πίσω αμέσως μετά με «Αναίρεση».');
    s.press('Όχι');
    expect(textsIn(s.render(), 'h2')).not.toContain('Να σβηστεί το έντυπο «' + form().name + '»;');
    expect(run).not.toHaveBeenCalled();
    s.press('Περισσότερα: ' + form().name); s.render(); s.press(/^Σβήσε το έντυπο…/); s.render();
    s.press('Ναι, σβήσε το έντυπο');
    await settle();
    expect(run).toHaveBeenCalledWith({ t: 'setSettings', settings: { reports: [] }, text: 'Διαγραφή εντύπου «' + form().name + '»' }, false);
  });
  it('«Φτιάξε άλλο ένα σαν αυτό» αποθηκεύει ένα αντίγραφο με άλλο όνομα', async () => {
    const run = vi.fn(async () => null);
    const s = open({ repTab: 'ready' }, {}, withState(bw.world, bw.world.state, { run }));
    s.render(); s.press('Περισσότερα: ' + form().name); s.render();
    s.press('Φτιάξε άλλο ένα σαν αυτό');
    await settle();
    const sent = run.mock.calls[0] as unknown as [{ settings: { reports: { name: string }[] } }];
    expect(sent[0].settings.reports.map(r => r.name)).toEqual([form().name, form().name + ' (αντίγραφο)']);
  });
});

describe('Έντυπα › «Τα Excel που έφερα»', () => {
  it('κάθε αρχείο έχει «Νέο έντυπο από αυτό»· ένα αρχείο που το χρησιμοποιεί έντυπο δεν σβήνεται και λέει γιατί', () => {
    const set = vi.fn();
    const s = open({ repTab: 'tpls' }, { set });
    const first = s.render();
    expect(textOfHtml(first)).toContain('το χρησιμοποιεί το έντυπο «' + form().name + '»');
    expect(textOfHtml(first)).toContain('Τα έντυπα της μονάδας για ΦΡΟΥΡΑ, ΗΚΑΙ και Εξοδούχους δεν είναι εδώ.');
    expect(labels(first)).toContain('Ρυθμίσεις › Αρχεία Excel');
    s.press('Νέο έντυπο από αυτό');
    expect(set.mock.calls[0][0][FORM_PARAM]).toMatchObject({ start: 'tpl', tpl: bw.world.state.settings.reportTpls![0].id });
    s.press(/^Περισσότερα: /);
    const menu = buttonsOf(s.render());
    expect(menu.some(b => b.label.startsWith('Άνοιξέ το στο Excel'))).toBe(true);
    const del = menu.find(b => b.label.startsWith('Σβήσε το αρχείο…'))!;
    expect(del.disabled).toBe(true);
    expect(del.attrs['data-tip']).toBe('Το χρησιμοποιούν έντυπα: σβήσε πρώτα εκείνα');
  });
});
