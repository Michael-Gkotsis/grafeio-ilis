// PA.5 «Ποιος κάνει τι» of the cadre: the pure view (sections, cells, filters, words, days). Fake names only.
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import type { AppState, CadreDutyCfg } from '../src/shared/domain';
import {
  WHO_NOTE,
  cellTip,
  cellWord,
  daysAfter,
  flipTo,
  sectionTitle,
  whoFindOf,
  whoFindOn,
  whoTable,
} from '../src/renderer/pages/cadre/model/cadreWho';
import { fakeState } from './fixtures';

let n = 0;
const T = '2026-12-15';
const run = (s: AppState, c: Command) => apply(s, c, { today: T, newId: () => 'w' + ++n }).state;
const CFG = {
  groups: [
    {
      id: 'g1',
      name: 'Αξιωματικοί υπηρεσίας',
      services: [
        { id: 'sa', name: '24ωρη', short: 'Α24', perDay: 1, h24: true, hkCol: '' },
        { id: 'sb', name: 'Ημερήσια', short: 'ΗΜ', perDay: 1, h24: false, hkCol: '' },
      ],
    },
    { id: 'g2', name: 'Λ/Υ', services: [{ id: 'sc', name: 'Λ/Υ', short: 'ΛΥ', perDay: 1, h24: false, hkCol: '' }] },
    { id: 'g3', name: 'Άδεια ομάδα', services: [] },
  ],
} as unknown as CadreDutyCfg;

function world() {
  let s = run(fakeState(20), { t: 'setSettings', settings: { cadreDuty: CFG }, text: 'δ' });
  for (const l of ['ΑΛΦΑ', 'ΒΗΤΑ', 'ΓΑΜΑ'])
    s = run(s, { t: 'saveCadre', cadre: { rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last: l, first: 'Ο' } });
  const [a, b, c] = s.cadreList;
  s = run(s, { t: 'setCadreDutyOf', cid: a.id, person: { group: 'g1', more: ['g2'] } });
  s = run(s, { t: 'setCadreDutyOf', cid: b.id, person: { group: 'g1' } });
  s = run(s, { t: 'setCadreDutyOf', cid: c.id, person: { group: 'g2' } });
  return { s, a, b, c };
}
const NOFIND = { q: '', grp: '', only: false };

describe('whoTable', () => {
  it('one column per service of every group; one section per group with members; a member in many groups shows in each', () => {
    const { s, a } = world();
    const t = whoTable(s, T, NOFIND);
    expect(t.services.map((v) => v.short)).toEqual(['Α24', 'ΗΜ', 'ΛΥ']);
    expect(t.sections.map((x) => sectionTitle(x))).toEqual(['Αξιωματικοί υπηρεσίας · 2', 'Λ/Υ · 2']); // g3 has nobody: no band
    expect(t.sections[0].members.map((m) => m.c.last)).toEqual(['ΑΛΦΑ', 'ΒΗΤΑ']);
    expect(t.sections[1].members.map((m) => m.c.last)).toEqual(['ΑΛΦΑ', 'ΓΑΜΑ']);
    // the same cells for him in both sections (made once)
    expect(t.sections[0].members[0]).toBe(t.sections[1].members[0]);
    expect(t.sections[0].members[0].c.id).toBe(a.id);
    expect(t.total).toBe(3);
  });
  it('the cells: «—» outside his groups, «Ναι», «Όχι», «μέτρο»', () => {
    let { s, a, b } = world();
    s = run(s, { t: 'setCadreSkip', cid: b.id, svc: 'sb', on: true });
    s = run(s, { t: 'setMemberMeasure', cid: b.id, mid: 'b:no24', on: true, to: '2027-01-31' });
    const t = whoTable(s, T, NOFIND);
    const word = (cid: string) => t.sections[0].members.find((m) => m.c.id === cid)!.cells.map(cellWord);
    expect(word(a.id)).toEqual(['Ναι', 'Ναι', 'Ναι']); // in both groups
    expect(word(b.id)).toEqual(['μέτρο', 'Όχι', '—']);
  });
  it('the switch «Καμία», the days and the limit', () => {
    let { s, a, b } = world();
    s = run(s, { t: 'setMemberMeasure', cid: a.id, mid: 'b:none', on: true });
    s = run(s, { t: 'setMemberMeasure', cid: a.id, mid: 'b:noDow', on: true, days: [6, 0] });
    s = run(s, { t: 'setMemberMeasure', cid: b.id, mid: 'b:none', on: true, to: '2026-12-01' }); // ended
    const [ma, mb] = whoTable(s, T, NOFIND).sections[0].members;
    expect([ma.none, ma.days, ma.limit]).toEqual([true, [0, 6], '4+1']);
    expect([mb.none, mb.chips]).toEqual([false, []]);
  });
  it('the filters: search, group, only with measures; a section with no member left is gone', () => {
    let { s, a } = world();
    s = run(s, { t: 'setMemberMeasure', cid: a.id, mid: 'b:no24', on: true });
    expect(whoTable(s, T, { ...NOFIND, q: 'βητα' }).sections.map((x) => x.members.map((m) => m.c.last))).toEqual([
      ['ΒΗΤΑ'],
    ]);
    expect(whoTable(s, T, { ...NOFIND, grp: 'g2' }).sections.map((x) => x.id)).toEqual(['g2']);
    expect(whoTable(s, T, { ...NOFIND, only: true }).sections.map((x) => x.members.map((m) => m.c.last))).toEqual([
      ['ΑΛΦΑ'],
      ['ΑΛΦΑ'],
    ]);
    expect(whoTable(s, T, { ...NOFIND, q: 'ΖΖΖ' }).sections).toEqual([]);
  });
  it('an inactive member is not in the table', () => {
    const { s, c } = world();
    const gone = { ...s, cadreList: s.cadreList.map((x) => (x.id === c.id ? { ...x, active: false } : x)) };
    expect(whoTable(gone, T, NOFIND).sections[1].members.map((m) => m.c.last)).toEqual(['ΑΛΦΑ']);
  });
});

describe('words and small rules', () => {
  it('the filters from the route params; a wrong value is no filter', () => {
    expect(whoFindOf({ cwq: 'α', cwg: 'g1', cwm: '1' })).toEqual({ q: 'α', grp: 'g1', only: true });
    expect(whoFindOf({ cwq: 5, cwm: '0' })).toEqual(NOFIND);
    expect(whoFindOn(NOFIND)).toBe(false);
    expect(whoFindOn({ ...NOFIND, only: true })).toBe(true);
  });
  it('a press: «Ναι» becomes «Όχι» and back; «—» and «μέτρο» are not flipped here', () => {
    expect(flipTo({ kind: 'yes' })).toBe(true);
    expect(flipTo({ kind: 'no' })).toBe(false);
    expect(flipTo({ kind: 'none' })).toBeNull();
    expect(flipTo({ kind: 'measure', mid: 'm1', text: 'x' })).toBeNull();
  });
  it('the days: a press adds or takes one day; the last one gone leaves none', () => {
    expect(daysAfter([6], 0)).toEqual([6, 0]);
    expect(daysAfter([6, 0], 6)).toEqual([0]);
    expect(daysAfter([6], 6)).toEqual([]);
  });
  it('the tips and the note', () => {
    expect(cellTip({ kind: 'measure', mid: 'm1', text: 'Όχι 24ωρες' }, false)).toContain('Όχι 24ωρες');
    expect(cellTip({ kind: 'yes' }, false)).toBeUndefined();
    expect(cellTip({ kind: 'yes' }, true)).toContain('Πάτα');
    expect(WHO_NOTE).toContain('«—» = δεν είναι σε αυτή την ομάδα.');
  });
});
