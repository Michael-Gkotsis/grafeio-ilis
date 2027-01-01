// Step 8 c, d, e: what a short or a narrow window draws differently. A large window is pinned by the screen snapshots.
import { createElement, type ComponentType } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import * as H from './support/screens-harness';
import { CadreScreen } from '../src/renderer/screens/cadre';
import { OutsScreen } from '../src/renderer/screens/guard';
import { PeopleScreen } from '../src/renderer/screens/people';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReact(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));

let world: H.World;
beforeAll(async () => {
  H.quietKnownWarnings();
  H.installBrowserStubs();
  H.freezeClock();
  world = await H.makeWorld();
});

/** The screen as drawn in a window that matches `query` and no other media query. */
const draw = (view: string, comp: unknown, query?: string, params = {}): string => {
  const win = window as unknown as { matchMedia: (q: string) => object };
  win.matchMedia = (q) => ({ matches: !!query && q === query, addEventListener() {}, removeEventListener() {} });
  return H.renderIn(world, view, params, createElement(comp as ComponentType<object>));
};
const SHORT = '(max-height: 799px)';
const MID = '(min-width: 1280px) and (max-width: 1439px)';

describe('κοντό παράθυρο', () => {
  it('Εξοδούχοι: χωρίς υπότιτλο, χωρίς «Σειρά» στη γραμμή, οι ώρες σε μία φράση', () => {
    const tall = draw('outs', OutsScreen);
    const short = draw('outs', OutsScreen, SHORT);
    expect(tall).toContain('Σειρά');
    expect(tall).not.toContain('outs--short');
    expect(short).toContain('outs--short');
    expect(short).not.toContain('>Σειρά');
    expect(short).not.toContain('page-sub');
    expect(short).toMatch(/Έξοδος \d\d:\d\d, επιστροφή \d\d:\d\d/);
  });
  it('Ημερολόγιο μήνα που δεν χωρά: μισοί μήνες, και τα χαρτιά στο «Περισσότερα»', () => {
    const wide = draw('people', PeopleScreen, undefined, { ptab: 'cal' });
    const doc = document as unknown as { querySelector: (q: string) => object | null };
    const plain = doc.querySelector;
    doc.querySelector = (q) => (q === '.main' ? { clientWidth: 800 } : null);
    const narrow = draw('people', PeopleScreen, '(max-width: 1279px)', { ptab: 'cal' });
    doc.querySelector = plain;
    expect(wide).toContain('Αποθήκευση σε Excel');
    expect(wide).not.toContain('1–15');
    expect(narrow).toContain('1–15');
    expect(narrow).toContain('cal__more');
    expect(narrow).not.toContain('Αποθήκευση σε Excel');
  });
  it('Στρατιώτες: χωρίς υπότιτλο και χωρίς το κουμπί των υπογραφών στην κεφαλίδα', () => {
    const tall = draw('people', PeopleScreen);
    const short = draw('people', PeopleScreen, SHORT);
    expect(tall).toContain('Υπογραφές στο χαρτί');
    expect(short).not.toContain('Υπογραφές στο χαρτί');
    expect(short).not.toContain('page-sub');
  });
  it('Στελέχη σε 1366: το κουμπί λέει «Δήλωσε» και κρατά το όνομά του', () => {
    const wide = draw('cadre', CadreScreen);
    const mid = draw('cadre', CadreScreen, MID);
    expect(wide).toMatch(/>\s*Δήλωσε κατάσταση\s*</);
    expect(mid).toMatch(/>\s*Δήλωσε\s*</);
  });
});
