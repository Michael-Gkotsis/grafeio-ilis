// The ranks of 2027, PR 2: the proposal tables of the two ΦΕΚ, the planned rank (before, on and after its day), the
// commands and what the papers of a day see. All names are invented.
import { describe, expect, it } from 'vitest';
import { apply, type Ctx } from '../src/shared/commands';
import { proposeRank } from '../src/core/people/rankProposal';
import { isOldRank, openRankPeople, rankPeople, readRankNext, withRanksOn } from '../src/core/people/rankNext';
import type { Cadre } from '../src/core/model/cadreRecord';
import type { AppState } from '../src/core/model/state';
import { fakeState } from './fixtures';

const TODAY = '2026-12-22';
const FROM = '2027-01-01';
const at = (today = TODAY): Ctx => ({ today, newId: () => 'n1' });
const member = (id: string, rank: string, hk: string, more: Partial<Cadre> = {}): Cadre => ({
  id,
  rank,
  hk,
  last: 'ΔΟΚΙΜΗ' + id,
  first: 'ΑΛΦΑ',
  active: true,
  ...more,
});
const world = (): AppState => {
  const s = fakeState(4);
  s.cadreList = [
    member('s1', 'ΑΝΘΣΤΗΣ', 'Ανθυπασπιστές'),
    member('s2', 'ΔΝΕΑΣ', 'Λοχίες'), // a row the user picked by hand
    member('s3', 'ΙΛΧΟΣ', 'Ίλαρχοι'),
    member('s4', 'ΑΛΧΙΑΣ', 'Αρχιλοχίες', { active: false }),
  ];
  s.people = s.people.map((p, i) =>
    i === 0 ? { ...p, rank: 'ΔΝΕΑΣ', origin: 'ΕΠΟΠ' } : i === 1 ? { ...p, rank: 'ΔΝΕΑΣ', origin: undefined } : p,
  );
  return s;
};
const plan = (s: AppState, from = FROM, today = TODAY) =>
  apply(
    s,
    {
      t: 'setNewRanks',
      from,
      rows: [
        { who: 'c', id: 's1', rank: 'ΑΝΘΣΤΗΣ Α΄' },
        { who: 'c', id: 's2', rank: 'ΔΝΕΑΣ Α΄' },
        { who: 'p', id: s.people[0].id, rank: 'ΔΝΕΑΣ Β΄' },
      ],
    },
    at(today),
  );

describe('proposeRank', () => {
  const perm = (year: number, current = 'ΑΛΧΙΑΣ') => proposeRank('perm', year, current);
  it('permanent NCOs by ΑΣΣΥ class (ΦΕΚ Β 5690/2026)', () => {
    expect([2009, 2013, 2014, 2015, 2016, 2018, 2022, 2023, 2024, 2025].map((y) => perm(y))).toEqual(
      [
        'ΑΝΘΣΤΗΣ Α΄',
        'ΑΝΘΣΤΗΣ Α΄',
        'ΑΛΧΙΑΣ Α΄',
        'ΑΛΧΙΑΣ Β΄',
        'ΑΛΧΙΑΣ Β΄',
        'ΑΛΧΙΑΣ Β΄',
        'ΑΛΧΙΑΣ Β΄',
        'ΕΠΛΧΙΑΣ Α΄',
        'ΕΠΛΧΙΑΣ Α΄',
        'ΕΠΛΧΙΑΣ Β΄',
      ].map((rank) => ({ rank })),
    );
    expect(perm(2014, 'ΑΝΘΣΤΗΣ')).toEqual({ rank: 'ΑΝΘΣΤΗΣ Β΄' });
    for (const y of [2008, 2017, 2026]) expect(perm(y)).toEqual({ why: 'Το ΦΕΚ Β΄ 5690/2026 δεν έχει τη σειρά ' + y });
  });
  it('ΕΠΟΠ by year (ΦΕΚ Β 5727/2026)', () => {
    const years = [2002, 2003, 2004, 2006, 2007, 2010, 2017, 2020, 2021, 2022, 2024, 2025];
    expect(years.map((y) => proposeRank('epop', y, 'ΔΝΕΑΣ'))).toEqual(
      [
        'ΑΛΧΙΑΣ',
        'ΑΛΧΙΑΣ',
        'ΕΠΛΧΙΑΣ Α΄',
        'ΕΠΛΧΙΑΣ Α΄',
        'ΕΠΛΧΙΑΣ Β΄',
        'ΕΠΛΧΙΑΣ Β΄',
        'ΛΧΙΑΣ Β΄',
        'ΔΝΕΑΣ Α΄',
        'ΔΝΕΑΣ Α΄',
        'ΔΝΕΑΣ Β΄',
        'ΔΝΕΑΣ Β΄',
        'ΣΤΡ',
      ].map((rank) => ({ rank })),
    );
    expect(proposeRank('epop', 2016, 'ΔΝΕΑΣ')).toEqual({ why: 'Το ΦΕΚ Β΄ 5727/2026 δεν έχει το έτος 2016' });
  });
  it('ΕΜΘ keeps the rank; no year gives nothing', () => {
    expect(proposeRank('emth', null, 'ΑΝΘΣΤΗΣ')).toEqual({ keep: true });
    expect(proposeRank('perm', null, 'ΑΝΘΣΤΗΣ')).toEqual({ why: '' });
  });
});

describe('who is asked', () => {
  it('old ranks in the strength: cadre below the officers and ΕΠΟΠ soldiers', () => {
    const s = world();
    expect(rankPeople(s).map((p) => p.key)).toEqual(['c:s1', 'c:s2', 'p:' + s.people[0].id]);
    expect(openRankPeople(s)).toHaveLength(3);
  });
  it('knows the old ranks in every spelling a file may hold, and no other rank', () => {
    const old = ['ΔΝΕΑΣ', 'ΕΠΧΙΑΣ', 'ΕΠΙΛΧΙΑΣ', 'ΕΠΛΧΙΑΣ', 'Αρχιλοχίας', 'ΑΝΘΣΤΗΣ'];
    expect(old.filter((r) => !isOldRank(undefined, r))).toEqual([]);
    expect(['ΕΠΧΟΣ', 'ΔΕΑ', 'ΣΤΡ', 'ΑΛΧΙΑΣ Α΄'].filter((r) => isOldRank(undefined, r))).toEqual([]);
  });
  it('an ΕΠΟΠ ΣΤΡ is listed in the window but not counted by the job', () => {
    const s = world();
    s.cadreList[0] = { ...s.cadreList[0], rank: 'ΣΤΡ', origin: 'ΕΠΟΠ' };
    expect(rankPeople(s).map((p) => p.key)).toContain('c:s1');
    expect(openRankPeople(s).map((p) => p.key)).not.toContain('c:s1');
  });
  it('a planned, a kept and a closed question are not open', () => {
    const s = plan(world()).state;
    expect(openRankPeople(s)).toEqual([]);
    const kept = apply(
      world(),
      { t: 'setNewRanks', from: FROM, rows: [{ who: 'c', id: 's1', rank: 'ΑΝΘΣΤΗΣ' }] },
      at(),
    );
    expect(kept.state.settings.rankAsk).toEqual({ done: ['c:s1'] });
    expect(kept.text).toBe('Νέοι βαθμοί 2027: 1 κρατά τον βαθμό');
    expect(openRankPeople(kept.state).map((p) => p.key)).not.toContain('c:s1');
    const off = apply(world(), { t: 'setNewRanks', from: '', rows: [], off: true }, at());
    expect(off.state.settings.rankAsk).toEqual({ done: [], off: true });
    expect(openRankPeople(off.state)).toEqual([]);
  });
});

describe('setNewRanks and the day', () => {
  it('plans a later day: ranks stay, one undo, a history line', () => {
    const s = world();
    const r = plan(s);
    expect(r.state.cadreList[0]).toMatchObject({ rank: 'ΑΝΘΣΤΗΣ', rankNext: { rank: 'ΑΝΘΣΤΗΣ Α΄', from: FROM } });
    expect(r.state.people[0]).toMatchObject({ rank: 'ΔΝΕΑΣ', rankNext: { rank: 'ΔΝΕΑΣ Β΄', from: FROM } });
    expect(r.text).toContain('Νέοι βαθμοί από 01/01/2027: ');
    expect(r.undoable).not.toBe(false);
    expect(r.files).toEqual([]);
  });
  it('a day that has come changes the rank at once; the ΗΚΑΙ row follows unless it was picked by hand', () => {
    const r = plan(world(), TODAY);
    expect(r.state.cadreList[0]).toMatchObject({ rank: 'ΑΝΘΣΤΗΣ Α΄', hk: 'Ανθυπασπιστές' });
    expect(r.state.cadreList[1]).toMatchObject({ rank: 'ΔΝΕΑΣ Α΄', hk: 'Λοχίες' });
    expect(r.state.cadreList[0].rankNext).toBeUndefined();
    const s = world();
    s.cadreList[1] = member('s2', 'ΔΝΕΑΣ', 'Δεκανείς');
    const up = apply(s, { t: 'setNewRanks', from: TODAY, rows: [{ who: 'c', id: 's2', rank: 'ΛΧΙΑΣ Β΄' }] }, at());
    expect(up.state.cadreList[1].hk).toBe('Λοχίες');
  });
  it('the papers of a day see it from that day on; with nothing due the same object', () => {
    const s = plan(world()).state;
    expect(withRanksOn(s, '2026-12-31')).toBe(s);
    const later = withRanksOn(s, FROM);
    expect(later.cadreList[0].rank).toBe('ΑΝΘΣΤΗΣ Α΄');
    expect(later.cadreList[2]).toBe(s.cadreList[2]);
    expect(withRanksOn(world(), FROM).cadreList).toEqual(world().cadreList);
  });
  it('applyRanks: nothing before the day; on and after it the same records as the papers, once, with no undo', () => {
    const s = plan(world()).state;
    const early = apply(s, { t: 'applyRanks' }, at('2026-12-31'));
    expect([early.state, early.text]).toEqual([s, '']);
    for (const day of [FROM, '2027-01-05']) {
      const r = apply(s, { t: 'applyRanks' }, at(day)); // 05/01: the PC was off on 1/1
      expect(r.state.cadreList).toEqual(withRanksOn(s, FROM).cadreList);
      expect(r.state.people).toEqual(withRanksOn(s, FROM).people);
      expect(r.text).toContain('Νέοι βαθμοί που έφτασε η ημέρα τους: ');
      expect([r.source, r.undoable]).toEqual(['auto', false]);
      expect(apply(r.state, { t: 'applyRanks' }, at(day)).state).toBe(r.state);
    }
  });
  it("«Βγάλ' το» removes the planned rank and asks nothing about who was answered", () => {
    const s = plan(world()).state;
    const r = apply(s, { t: 'setNewRanks', from: '', rows: [{ who: 'c', id: 's1', rank: '' }] }, at());
    expect(r.state.cadreList[0].rankNext).toBeUndefined();
    expect(r.state.settings).toBe(s.settings);
    expect(r.text).toContain('Βγήκε ο νέος βαθμός');
  });
  it('a change on the card keeps the planned rank', () => {
    const s = plan(world()).state;
    const c = apply(s, { t: 'saveCadre', cadre: { ...s.cadreList[0], phone: '99', rankNext: undefined } }, at());
    expect(c.state.cadreList[0].rankNext).toEqual({ rank: 'ΑΝΘΣΤΗΣ Α΄', from: FROM });
    const p = apply(s, { t: 'updatePerson', person: { ...s.people[0], rankNext: undefined, phone: '99' } }, at());
    expect(p.state.people[0].rankNext).toEqual({ rank: 'ΔΝΕΑΣ Β΄', from: FROM });
  });
  it('junk in the stored field is ignored (an edited or newer file)', () => {
    for (const v of [null, {}, { rank: 'ΣΤΡ' }, { rank: '', from: FROM }, { rank: 'ΣΤΡ', from: 'x' }])
      expect(readRankNext(v)).toBeUndefined();
    const s = world();
    s.cadreList[0] = { ...s.cadreList[0], rankNext: { rank: 5, from: FROM } as never };
    expect(withRanksOn(s, FROM)).toBe(s);
  });
});
