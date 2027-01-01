// Ctrl+K and the keys with closed functions («Λειτουργίες», step 5): no command, person or message of a closed function;
// with everything open the list is as before; a key of a closed function does nothing.
import { describe, expect, it } from 'vitest';
import type { Report } from '../src/core/model/reportTypes';
import { paletteActions, type PaletteContext } from '../src/renderer/app/paletteActions';
import { keyWorks, searchHint } from '../src/renderer/app/paletteShown';
import { setupHide } from '../src/renderer/shared/lib/functions';
import { HIDE_V2 } from '../src/renderer/shared/lib/shown';
import { shortcuts } from '../src/renderer/shared/lib/legendKeys';
import { leaksOf, type ClosedWord } from './support/leak';
import { fakeState } from './fixtures';

const one = (...ids: string[]) => [HIDE_V2, ...ids];
const titles = (hide: string[], reports: Report[] = []) => {
  const state = fakeState(3);
  state.settings = { ...state.settings, hide, reports };
  const ctx: PaletteContext = {
    nav: { go() {}, declare() {}, note() {} } as never,
    state,
    today: '2026-11-27',
    tomorrow: '2026-11-28',
    usb() {},
  };
  return paletteActions(ctx)
    .map((a) => a.t)
    .filter((t) => !t.startsWith('Βοήθεια:'));
};

const CASES: [string, string[], ClosedWord[], RegExp?][] = [
  // Michael 1/1/2027: the στελέχη have θάλαμοι too, so the two commands stay
  ['Στελέχη', setupHide('cadre'), ['people', 'guard', 'hkai', 'outs', 'weapons', 'hd'], /Υπηρεσίες|^Θάλαμοι$|Σχεδίασε θάλαμο/],
  ['Στρατιώτες', setupHide('people'), ['cadre']],
  ['Υπηρεσίες', setupHide('guard'), ['cadre', 'hkai', 'outs', 'weapons', 'hd']],
  ['Οπλισμό', setupHide('weapons'), ['cadre', 'guard', 'hkai', 'outs', 'hd']],
  ['only Υπηρεσίες closed', one('guard'), ['guard'], /Στελέχη|στελεχών/],
  ['only Εξοδούχοι closed', one('outs'), ['outs']],
  ['only Οπλισμός closed', one('weapons'), ['weapons']],
  ['only ΗΚΑΙ closed', one('hkai'), ['hkai']],
  ['only Στελέχη closed', one('cadre'), ['cadre']],
];

describe('Ctrl+K with closed functions', () => {
  it('«Κινήσεις δύναμης» leaves with «Κινήσεις»', () => {
    const moves = 'Ρυθμίσεις › Κινήσεις δύναμης (ΕΣΣΟ και κινήσεις)';
    expect(titles([])).toContain(moves);
    expect(titles(one('records.kin'))).not.toContain(moves);
  });

  it('everything open: every command, with its title as written', () => {
    const all = titles([]);
    for (const t of [
      'Νέα ποινή (αίτηση στην ΗΚΑΙ)',
      'Εκτύπωση (ΦΡΟΥΡΑ, ΗΚΑΙ, Εξοδούχοι, Έντυπα)',
      'Ρυθμίσεις › Ποιος μπαίνει πού: ιατρικά και ποινές',
      'Τέλος ΕΣΣΟ…',
      'Νέα σημείωση (Ctrl+Shift+N)',
    ])
      expect(all).toContain(t);
    expect(searchHint({})).toBe('Γράψε επώνυμο ή τι θέλεις να κάνεις (π.χ. «δν», «ποινη»)');
  });

  it.each(CASES)('%s: no command names it', (_name, hide, closed, stays) => {
    const lines = titles(hide)
      .flatMap((t) => leaksOf('<b>' + t + '</b>', fakeState(3), closed))
      .filter((l) => !stays?.test(l));
    expect(lines).toEqual([]);
  });

  it('«Άδειες» closed: no command gives or lists a leave of a soldier; a title keeps its open names', () => {
    const t = titles(one('records.leave'));
    for (const gone of ['Δώσε άδεια', 'Παραμεθόριος (ΤΑΠ)', 'Κανόνες αδειών στρατιωτών']) expect(t).not.toContain(gone);
    expect(titles(one('records.pun'))).toContain('Ρυθμίσεις › Ποιος μπαίνει πού: ιατρικά');
    expect(titles(one('hkai'))).toContain('Νέα ποινή');
    expect(titles(one('outs'))).toContain('Εκτύπωση (ΦΡΟΥΡΑ, ΗΚΑΙ, Έντυπα)');
  });

  it('«Βγάλε: …» lists the forms «Έντυπα» lists: a form of a closed function is not offered', () => {
    const forms = [
      { id: 'a', name: 'Λίστα στελεχών', kind: 'cadre' },
      { id: 'b', name: 'Λίστα όπλων', kind: 'weapon' },
    ] as Report[];
    const made = (hide: string[]) => titles(hide, forms).filter((x) => x.startsWith('Βγάλε: '));
    expect(made([])).toEqual(['Βγάλε: Λίστα στελεχών', 'Βγάλε: Λίστα όπλων']);
    expect(made(one('weapons'))).toEqual(['Βγάλε: Λίστα στελεχών']);
    expect(made(one('reports'))).toEqual([]);
  });

  it('a key of a closed function does nothing and the legend does not list it', () => {
    const closed = { hide: one('notes', 'records', 'reports') };
    expect([keyWorks(closed, 'newNote'), keyWorks(closed, 'declare'), keyWorks(closed, 'palette')]).toEqual([
      false,
      false,
      true,
    ]);
    expect([keyWorks({}, 'newNote'), keyWorks({}, 'declare')]).toEqual([true, true]);
    const keys = shortcuts(closed).map(([k]) => k);
    expect(keys).not.toContain('Ctrl N');
    expect(keys).not.toContain('Ctrl E');
    expect(shortcuts({}).map(([k]) => k)).toContain('Ctrl E');
  });

  it('the search box names only what it can find', () => {
    expect(searchHint({ hide: setupHide('weapons') })).toBe('Γράψε επώνυμο ή τι θέλεις να κάνεις');
  });
});
