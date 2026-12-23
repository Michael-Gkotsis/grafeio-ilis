// «Ρυθμίσεις» with closed functions («Λειτουργίες», step 5): no section, row, search result or paper of a closed function;
// with everything open the screen says what it said before; a save keeps the values of hidden rows.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement, type ComponentType } from 'react';
import * as H from './support/screens-harness';
import { leaksOf, type ClosedWord } from './support/leak';
import { TemplatesScreen } from '../src/renderer/screens/settings';
import { SET_GROUPS, groupSummary } from '../src/renderer/pages/settings/model/screenView';
import { SETTINGS_INDEX, groupCount, pathOf } from '../src/renderer/pages/settings/model/settingsIndex';
import {
  headerText,
  shownCount,
  shownEntry,
  shownGroups,
  shownOften,
  shownPath,
  shownSummary,
} from '../src/renderer/pages/settings/model/settingsShown';
import { OFTEN } from '../src/renderer/pages/settings/model/startView';
import { lookPapers, lookPapersText } from '../src/renderer/pages/settings/model/xlPapers';
import { paperShown, settingShown } from '../src/renderer/shared/lib/sectionRules';
import { fnShown, setupHide } from '../src/renderer/shared/lib/functions';
import { HIDE_V2 } from '../src/renderer/shared/lib/shown';
import { fileNamesForm, fileNamesSaved } from '../src/renderer/pages/settings/model/fileNamesView';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReact(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));

let world: H.World;
beforeAll(async () => {
  H.quietKnownWarnings();
  H.installBrowserStubs();
  H.freezeClock();
  world = await H.makeWorld();
});

const one = (...ids: string[]) => [HIDE_V2, ...ids];
const CASES: [string, string[], ClosedWord[]][] = [
  ['Στελέχη', setupHide('cadre'), ['people', 'guard', 'hkai', 'outs', 'weapons', 'hd']],
  ['Στρατιώτες', setupHide('people'), ['cadre']],
  ['Υπηρεσίες', setupHide('guard'), ['cadre', 'hkai', 'outs', 'weapons', 'hd']],
  ['Οπλισμό', setupHide('weapons'), ['cadre', 'guard', 'hkai', 'outs', 'hd']],
  ['only Υπηρεσίες closed', one('guard'), ['guard']],
  ['only Εξοδούχοι closed', one('outs'), ['outs']],
  ['only Οπλισμός closed', one('weapons'), ['weapons']],
  ['only ΗΚΑΙ closed', one('hkai'), ['hkai']],
  ['only Άδειες closed', one('records.leave'), ['records']],
  ['only Στελέχη closed', one('cadre'), ['cadre']],
  ['only Στρατιώτες closed', one('people', 'guard', 'outs', 'records.req', 'weapons', 'hkai', 'hd'), ['people']],
];

/**
 * Words that name a thing that stays open, though the leak list reads them as a closed one: the cadre's own duties,
 * the typed cadre counts and officer lines of the ΗΚΑΙ, where a weapon is (places of the register), the arm of service.
 */
const STAYS: [(hide: string[]) => boolean, RegExp][] = [
  [
    (h) => fnShown({ hide: h }, 'cadre.duty'),
    /υπηρεσίες, οι λίστες|: Υπηρεσίες$|Στελέχη › Υπηρεσίες|απαλλαγές|Απαλλαγές|κατάσταση \(άδεια/,
  ],
  [(h) => fnShown({ hide: h }, 'hkai'), /Στελέχη ανά βαθμό|στελέχη ανά βαθμό|Μόνο τα στελέχη/],
  [(h) => fnShown({ hide: h }, 'weapons'), /^assets: (Σε υπηρεσία|Φρουρά)$/],
  // the officer lines of every paper's signatures; the sample line says «παράδειγμα»
  [() => true, /Βαθμός και όπλο πριν το όνομα|γραμμές αξιωματικών|παράδειγμα, δεν είναι δικά σου/],
  // «Άδειες» alone closed: the leak list names every status page, so only lines about a soldier's leave count
  [
    (h) => fnShown({ hide: h }, 'records.med'),
    /^(?!.*[Άάα]δει)|απαλλαγές|Άδειες και απαλλαγές στελεχών|Είδος άδειας|Κανονική άδεια|μικρής διάρκειας|είδος άδειας|^assets: Σε άδεια$|καταστάσεις στελεχών/,
  ],
];
const stays = (hide: string[], line: string) => STAYS.some(([open, re]) => open(hide) && re.test(line));

const withHide = (hide: string[]): H.World => {
  const state = { ...world.state, settings: { ...world.state.settings, hide } };
  return { ...world, state, store: { ...world.store, state } };
};
/** «Λειτουργίες» (screens) always lists every function, so it is not read. */
const sectionsOf = (hide: string[]) => [
  'home',
  ...shownGroups({ hide })
    .flatMap((g) => g.sections)
    .filter((t) => t !== 'screens'),
];
const render = (w: H.World, tab: string) =>
  H.renderIn(w, 'templates', { tab }, createElement(TemplatesScreen as ComponentType<object>));

describe('closed functions in «Ρυθμίσεις»', () => {
  it('everything open: the same groups, counts, paths, summaries and rows as before', () => {
    expect(shownGroups({}).map((g) => g.sections)).toEqual(SET_GROUPS.map((g) => g.sections));
    for (const g of SET_GROUPS) {
      expect(shownCount({}, g.key), g.key).toBe(groupCount(g.key));
      expect(shownSummary({}, g.key), g.key).toBe(groupSummary(g.key));
    }
    for (const e of SETTINGS_INDEX) {
      expect(shownEntry({}, e), e.label).toBe(e);
      expect(shownPath({}, e.where), e.label).toBe(pathOf(e.where));
    }
    expect(shownOften({})).toEqual(OFTEN);
    expect(headerText({})).toBe(
      'Η μονάδα, οι υπηρεσίες, οι λίστες, τα αρχεία Excel και τα έντυπα που συμπληρώνει η εφαρμογή.',
    );
    expect(lookPapersText(lookPapers('ΗΚΑΙ', {}))).toEqual(lookPapersText(lookPapers('ΗΚΑΙ')));
  });

  it('everything open names every word', () => {
    const all = sectionsOf([])
      .map((t) => render(world, t))
      .join('\n');
    for (const c of ['guard', 'hkai', 'outs', 'weapons', 'records', 'cadre'] as ClosedWord[])
      expect(leaksOf(all, world.state, [c]).length, c).toBeGreaterThan(0);
  });

  it.each(CASES)('%s: no section says anything about it', (_name, hide, closed) => {
    const w = withHide(hide);
    const lines = sectionsOf(hide)
      .flatMap((t) => leaksOf(render(w, t), w.state, closed).map((l) => t + ': ' + l.trim()))
      .filter((l) => !stays(hide, l));
    expect(lines).toEqual([]);
  });

  it('the paper of a closed function is not listed, the saved names of a hidden row stay', () => {
    const hide = one('outs', 'hkai');
    expect(paperShown({ hide }, 'outs')).toBe(false);
    expect(paperShown({ hide }, 'hkai')).toBe(false);
    expect(paperShown({ hide }, 'froura')).toBe(true);
    const saved = { per: { outs: { name: 'ΕΞ', sep: '' as const, date: '' as const } }, date: '' as const };
    const stored = fileNamesSaved(saved);
    expect(fileNamesSaved(fileNamesForm(stored))).toEqual(stored);
  });

  it('a section of a closed function has no section and no search row', () => {
    const hide = setupHide('cadre');
    for (const k of ['duty', 'hkrows', 'esso', 'import']) expect(settingShown({ hide }, k), k).toBe(false);
    const rows = SETTINGS_INDEX.flatMap((e) => shownEntry({ hide }, e) ?? []);
    expect(rows.map((e) => e.label).filter((l) => /ΗΚΑΙ|Εξοδούχ|Άγνωστοι κωδικοί/.test(l))).toEqual([]);
  });
});
