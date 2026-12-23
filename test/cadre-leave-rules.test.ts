// The warnings of the leaves of the στελέχη (ΦΕΚ proposal 15): each sentence and the case next to it that has none.
// Made-up names. December 2026: the 1st is a Tuesday.
import { describe, expect, it } from 'vitest';
import { cadreLeaveNotes, type CadreLeaveCand } from '../src/core/cadre/leaveNotes';
import { cadreRuleOf, readCadreLeaveRules } from '../src/core/cadre/leaveRules';
import { readyLeaveTiles } from '../src/core/cadre/leaveTiles';
import type { CadreAbs, CadreGrant } from '../src/core/model/cadreRecord';
import type { Settings } from '../src/core/model/settings';
import { emptyState, type AppState } from '../src/core/model/state';

let n = 0;
const rec = (kind: string, from: string, to: string): CadreAbs => ({ id: 'a' + ++n, cid: 'c1', kind, from, to });
const world = (abs: CadreAbs[] = [], set: Partial<Settings> = {}, grants: CadreGrant[] = []): AppState => {
  const s = emptyState();
  s.cadreAbs = abs;
  s.cadreGrants = grants;
  s.settings = { ...s.settings, ...set };
  return s;
};
const notes = (cand: CadreLeaveCand, abs: CadreAbs[] = [], set: Partial<Settings> = {}, g: CadreGrant[] = []) =>
  cadreLeaveNotes(world(abs, set, g), 'c1', cand);
const c = (kind: string, from: string, to: string, x: Partial<CadreLeaveCand> = {}): CadreLeaveCand => ({
  kind,
  from,
  to,
  ...x,
});
const STUDY = 'Φοιτητική άδεια';
const SCHOOL = 'Σχολική παρακολούθηση';

describe('each time', () => {
  it('Κανονική: 5 days at least, unless he has fewer left', () => {
    expect(notes(c('ka', '2026-12-07', '2026-12-09'))).toEqual([
      'Η Κανονική δίνεται ως 5 μέρες το λιγότερο κάθε φορά. Εδώ είναι 3.',
    ]);
    expect(notes(c('ka', '2026-12-07', '2026-12-11'))).toEqual([]);
    expect(notes(c('ka', '2026-12-07', '2026-12-09'), [rec('ka', '2026-03-01', '2026-03-27')])).toEqual([]);
  });
  it('μικρής διάρκειας: at most 4', () => {
    expect(notes(c('amd', '2026-12-07', '2026-12-12'))).toEqual([
      'Η άδεια μικρής διάρκειας είναι ως 4 μέρες κάθε φορά. Εδώ είναι 6.',
    ]);
    expect(notes(c('amd', '2026-12-07', '2026-12-10'))).toEqual([]);
  });
  it('μετάθεσης: the free days do not count to the 10', () => {
    const cand = c('Άδεια μετάθεσης', '2026-11-02', '2026-11-13');
    expect(notes(cand)).toEqual(['Η άδεια μετάθεσης είναι ως 10 μέρες κάθε φορά. Εδώ είναι 12.']);
    expect(notes({ ...cand, free: 2 })).toEqual([]);
  });
  it('αιμοδοσίας: 3 working days', () => {
    expect(notes(c('Άδεια αιμοδοσίας', '2026-12-04', '2026-12-09'))).toEqual([
      'Η άδεια αιμοδοσίας είναι ως 3 εργάσιμες μέρες κάθε φορά. Εδώ είναι 4.',
    ]);
    expect(notes(c('Άδεια αιμοδοσίας', '2026-12-04', '2026-12-08'))).toEqual([]);
  });
});

describe('place in the year', () => {
  it('μικρής διάρκειας not right after Κανονική, also over a weekend', () => {
    const ka = rec('ka', '2026-11-30', '2026-12-04');
    const said = 'Η άδεια μικρής διάρκειας δεν δίνεται αμέσως μετά από Κανονική (ως 04/12).';
    expect(notes(c('amd', '2026-12-07', '2026-12-08'), [ka])).toEqual([said]);
    expect(notes(c('amd', '2026-12-08', '2026-12-09'), [ka])).toEqual([]);
  });
  it('μικρής διάρκειας until 30/12', () => {
    expect(notes(c('amd', '2026-12-30', '2026-12-31'))).toEqual(['Η άδεια μικρής διάρκειας δίνεται ως 30/12.']);
    expect(notes(c('amd', '2026-12-29', '2026-12-30'))).toEqual([]);
  });
  it('days a year', () => {
    const before = [rec(STUDY, '2026-03-02', '2026-03-09')];
    expect(notes(c(STUDY, '2026-12-07', '2026-12-10'), before)).toEqual([
      'Μένουν 2 από τις 10 μέρες της χρονιάς. Εδώ είναι 4.',
    ]);
    expect(notes(c(STUDY, '2026-12-07', '2026-12-08'), before)).toEqual([]);
  });
  it('one day in each two months of the school year', () => {
    const before = [rec(SCHOOL, '2026-11-03', '2026-11-03')];
    expect(notes(c(SCHOOL, '2026-12-07', '2026-12-07'), before)).toEqual([
      'Στο δίμηνο Νοέμβριος–Δεκέμβριος πήρε ήδη 1 μέρα.',
    ]);
    expect(notes(c(SCHOOL, '2027-01-11', '2027-01-11'), before)).toEqual([]);
  });
  it('the school year goes over New Year', () => {
    const days = ['2026-09-07', '2026-11-03', '2027-01-11', '2027-03-08', '2027-05-10'];
    const before = days.map((d) => rec(SCHOOL, d, d));
    expect(notes(c(SCHOOL, '2027-02-08', '2027-02-08'), before)).toContain(
      'Μένουν 0 από τις 5 μέρες της σχολικής χρονιάς. Εδώ είναι 1.',
    );
    expect(notes(c(SCHOOL, '2027-09-06', '2027-09-06'), before)).toEqual([]);
  });
  it('the days of last year end on 31/01', () => {
    const carry = [{ id: 'g', cid: 'c1', year: 2027, kind: 'carry', quota: 'ka', days: 5 }] as never;
    const full = [rec('ka', '2027-03-01', '2027-03-30')];
    expect(notes(c('ka', '2027-05-03', '2027-05-07'), full, {}, carry)).toEqual([
      'Οι 5 μέρες από πέρσι ίσχυαν ως 31/01.',
    ]);
    expect(notes(c('ka', '2027-01-18', '2027-01-22'), full, {}, carry)).toEqual([]);
  });
});

describe('no new warning', () => {
  it('for a correction of the same kind that is not longer, and it never counts itself', () => {
    const old = rec('amd', '2026-12-07', '2026-12-12');
    expect(notes({ ...c('amd', '2026-12-08', '2026-12-13'), id: old.id }, [old])).toEqual([]);
    const study = rec(STUDY, '2026-03-02', '2026-03-09');
    expect(notes({ ...c(STUDY, '2026-03-02', '2026-03-11'), id: study.id }, [study])).toEqual([]);
  });
  it('for a kind the unit put in its own quota', () => {
    const quotas = [{ id: 'q', name: 'Φοιτητική', perYear: 30, kinds: [STUDY], all: true }];
    const cadreLeave = { quotas } as never;
    expect(notes(c(STUDY, '2026-12-01', '2026-12-20'), [], { cadreLeave })).toEqual([]);
  });
});

describe('the stored changes', () => {
  it('drops junk and never throws', () => {
    expect(readCadreLeaveRules('x')).toEqual({});
    expect(readCadreLeaveRules({ amd: { most: 'a', until: '13-40' }, zz: { most: 1 }, death: null })).toEqual({});
    expect(readCadreLeaveRules({ amd: { most: 6, apart: false, x: 1 } })).toEqual({ amd: { most: 6, apart: false } });
  });
  it('null turns a check off', () => {
    const set = { cadreLeaveRules: { amd: { most: null, apart: false } } } as Partial<Settings>;
    expect(cadreRuleOf(world([], set).settings, 'amd')).toEqual({ until: '12-30' });
    expect(notes(c('amd', '2026-12-07', '2026-12-12'), [], set)).toEqual([]);
  });
});

describe('the tiles of the card', () => {
  it('show a yearly ready leave taken this year or the one before, and no other', () => {
    const s = world([rec(STUDY, '2025-03-03', '2025-03-04'), rec('Άδεια γάμου', '2026-05-04', '2026-05-08')]);
    expect(readyLeaveTiles(s, 'c1', 2026, '2026-12-23')).toEqual([
      { id: 'study', name: STUDY, total: 10, used: 0, left: 10 },
    ]);
    expect(readyLeaveTiles(s, 'c1', 2028, '2026-12-23')).toEqual([]);
  });
  it('the school leave counts the school year of today', () => {
    const s = world([rec(SCHOOL, '2026-10-05', '2026-10-05')]);
    expect(readyLeaveTiles(s, 'c1', 2026, '2026-12-23')[0]).toMatchObject({ used: 1, left: 4, perTwo: 1 });
  });
});
