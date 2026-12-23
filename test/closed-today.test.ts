// «Σήμερα» with closed functions («Ρυθμίσεις › Λειτουργίες», step 1): each set-up and single closed functions leave no
// name of a closed side and no word of a closed function.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement, type ComponentType } from 'react';
import * as H from './support/screens-harness';
import { leaksOf, textsOf, type ClosedWord } from './support/leak';
import { TodayScreen } from '../src/renderer/screens/today';
import { HIDE_V2 } from '../src/renderer/shared/lib/shown';
import { setupHide, sidesOf } from '../src/renderer/shared/lib/functions';
import { hkaiGapText } from '../src/core/hkai/hkaiGap';
import { gapWordsOf } from '../src/renderer/shared/model/useHkaiGap';
import { openSources } from '../src/renderer/widgets/sources-alert/model/view';
import type { SourceStatus } from '../src/shared/api';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReact(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));

let world: H.World;
beforeAll(async () => {
  H.installBrowserStubs();
  H.freezeClock();
  H.quietKnownWarnings();
  world = await H.makeWorld();
});

/** «Σήμερα» of the snapshot unit with `settings.hide`. */
const today = (hide: string[], w: H.World = world) => {
  const state = { ...w.state, settings: { ...w.state.settings, hide } };
  const next = { ...w, state, store: { ...w.store, state } };
  return H.renderIn(next, 'home', {}, createElement(TodayScreen as ComponentType));
};
const one = (...ids: string[]) => [HIDE_V2, ...ids];

const CASES: [string, string[], ClosedWord[]][] = [
  ['Στελέχη', setupHide('cadre'), ['people', 'guard', 'hkai', 'outs', 'weapons', 'hd']],
  ['Στρατιώτες', setupHide('people'), ['cadre']],
  ['Υπηρεσίες', setupHide('guard'), ['cadre', 'hkai', 'outs', 'weapons', 'hd']],
  ['Οπλισμό', setupHide('weapons'), ['cadre', 'guard', 'hkai', 'outs', 'records', 'hd']],
  ['only Στελέχη closed', one('cadre'), ['cadre']],
  ['only ΗΚΑΙ closed', one('hkai'), ['hkai']],
  ['only Υπηρεσίες closed', one('guard'), ['guard']],
  ['only Εξοδούχοι closed', one('outs'), ['outs']],
];

describe('«Σήμερα» says nothing about a closed function', () => {
  it('everything open shows soldiers, cadre and every word', () => {
    const html = today([]);
    expect(leaksOf(html, world.state, ['cadre']).length).toBeGreaterThan(0);
    expect(leaksOf(html, world.state, ['guard']).length).toBeGreaterThan(0);
    expect(today(setupHide('all'))).toBe(html);
  });
  it.each(CASES)('%s', (_name, hide, closed) => {
    expect(leaksOf(today(hide), world.state, closed)).toEqual([]);
  });
  it('the «Στελέχη» set-up counts the στελέχη and offers their two tiles', () => {
    const text = textsOf(today(setupHide('cadre')));
    expect(sidesOf({ hide: setupHide('cadre') })).toBe('c');
    expect(text).toContain('τώρα · στελέχη');
    expect(text).toContain('Υπηρεσίες στελεχών');
    expect(text).toContain('Δήλωσε άδεια, ιατρικό ή ποινή');
  });
  it('the «Δήλωσε» tile names only what has an open page', () => {
    expect(textsOf(today([]))).toContain('Δήλωσε άδεια, ιατρικό ή ποινή');
    expect(textsOf(today(setupHide('guard')))).toContain('Δήλωσε άδεια ή ιατρικό');
    expect(leaksOf(today(one('records.pun')), world.state, [])).toEqual([]);
    expect(textsOf(today(one('records.pun')))).not.toContain('ποινή');
  });
  it('the «Οπλισμό» set-up keeps only the weapons box and tile', () => {
    const text = textsOf(today(setupHide('weapons')));
    expect(text).toContain('Οπλισμός τώρα');
    expect(text).toContain('Έξοδος και επιστροφή όπλων');
    expect(text).not.toContain('Παρόντες');
  });
  it('only the στελέχη open and none written yet: the card asks for them, not for soldiers', () => {
    const state = { ...world.state, cadreList: [], cadreAbs: [] };
    const text = textsOf(today(setupHide('cadre'), { ...world, state, store: { ...world.store, state } }));
    expect(text).toContain('Φέρε τα στελέχη από Excel…');
    expect(text).not.toMatch(/στρατιώτ/i);
  });
});

describe('the lines «Σήμερα» makes after the first paint', () => {
  it('«Η ΗΚΑΙ μετρά …» leaves out the cadre and the reasons it is told to', () => {
    const s = world.state;
    const all = hkaiGapText(s, H.TODAY);
    expect(all).toContain('στελέχη');
    const none = hkaiGapText(s, H.TODAY, { cadre: false, reasons: [] });
    expect(none).not.toMatch(/στελέχη|υπηρεσία|ΕΥ|ποινές/);
    // «Σήμερα» and «Δύναμη» take the words from the closed functions
    const words = (hide: string[]) => gapWordsOf({ ...s.settings, hide });
    expect(words(setupHide('people')).cadre).toBe(false);
    expect(words(one('guard'))).toEqual({ cadre: true, reasons: ['ΕΥ', 'ποινές'] });
    expect(hkaiGapText(s, H.TODAY, words(one()))).toBe(all);
  });
  it('a file of a closed function leaves the alert, unless an error can lose data', () => {
    const src = (kind: SourceStatus['kind'], o: Partial<SourceStatus> = {}): SourceStatus => ({
      ...{ kind, file: kind + '.xlsx', exists: false, changed: false, synced: false, at: '' },
      ...o,
    });
    const st = { sources: [src('people'), src('cadres'), src('duties', { month: '2026-09' })], forms: [] };
    const kinds = (hide: string[], x = st) =>
      openSources(x, { ...world.state.settings, hide }).sources.map((s) => s.kind);
    expect(openSources(st, world.state.settings)).toBe(st);
    expect(kinds(one('cadre', 'guard'))).toEqual(['people']);
    const lost = { sources: [src('duties', { error: 'x', month: '2026-09' })], forms: [] };
    expect(kinds(one('guard'), lost)).toEqual(['duties']);
    expect(openSources(lost, { ...world.state.settings, hide: one('guard') }).sources[0].month).toBeUndefined();
  });
});
