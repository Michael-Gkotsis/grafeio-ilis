// biome-ignore-all format: dense test code, one line per check
// PE.2 (Michael 15/12): the search and the filters of the two month calendars. Pure rules only; made-up people.
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { calModel } from '../src/core/cadre/monthCal';
import { calFindOf, dayFacts, filterCalRows, rankChoices, refDay, roomChoices, stateCounts, type CalFind } from '../src/renderer/pages/people/model/calFind';
import { cadreFindOf, filterCadre, filterSections, groupChoices, sexChoices, type CadreFind } from '../src/renderer/pages/cadre/model/cadreFind';
import { dutySections } from '../src/shared/cadreDuty';
import { fakeState } from './fixtures';

const T = '2026-11-10';
const YM = '2026-11';
let n = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: T, newId: () => 'p' + ++n }).state;
const none: CalFind = { q: '', room: '', rank: '', st: '' };
const find = (p: Partial<CalFind>): CalFind => ({ ...none, ...p });
const ids = (rows: { p: { id: number } }[]) => rows.map((r) => r.p.id);

function soldiers(): AppState {
  let s = fakeState(12);
  s = { ...s, people: s.people.map((p) => ({ ...p, post: null, si: 'Ι1' })), guards: { '2026-11-10': { th1: 2 }, '2026-11-12': { th1: 3 } } };
  s = run(s, { t: 'declare', cmd: { type: 'LEAVE', pids: [4], from: '2026-11-09', to: '2026-11-12' } });
  s = run(s, { t: 'declare', cmd: { type: 'EA', pids: [5], from: '2026-11-09', to: '2026-11-12' } });
  return s;
}
const ctx = (s: AppState) => { const m = calModel(s, YM, 'all'); const ref = refDay(m.days.map((x) => x.d), T); return { m, ref, facts: dayFacts(s.statuses, m.days[ref].d) }; };

describe('Ημερολόγιο μήνα: αναζήτηση', () => {
  it('χωρίς φίλτρο επιστρέφει τις ίδιες γραμμές (το ίδιο αντικείμενο)', () => {
    const { m, ref, facts } = ctx(soldiers());
    expect(filterCalRows(m.rows, none, ref, facts)).toBe(m.rows);
  });
  it('βρίσκει επώνυμο (χωρίς τόνους και πεζά), ΑΣΜ και κωδικό θέσης', () => {
    const { m, ref, facts } = ctx(soldiers());
    const last = m.rows[0].p.last;
    expect(ids(filterCalRows(m.rows, find({ q: last.toLowerCase().slice(0, 4) }), ref, facts))).toContain(m.rows[0].p.id);
    expect(ids(filterCalRows(m.rows, find({ q: m.rows[1].p.asm }), ref, facts))).toEqual([m.rows[1].p.id]);
    const seat = m.rows.find((r) => r.p.id === 2)!.cells[9].text;   // the duty of 10/11
    expect(seat).not.toBe('');
    expect(ids(filterCalRows(m.rows, find({ q: seat.toLowerCase() }), ref, facts))).toContain(2);
  });
  it('θάλαμος και βαθμός', () => {
    const { m, ref, facts } = ctx(soldiers());
    const room = String(m.rows[0].p.room);
    const got = filterCalRows(m.rows, find({ room }), ref, facts);
    expect(got.length).toBeGreaterThan(0);
    expect(got.every((r) => String(r.p.room) === room)).toBe(true);
    expect(filterCalRows(m.rows, find({ rank: 'ΔΝΕΑΣ' }), ref, facts).map((r) => r.p.rank)).toEqual(['ΔΝΕΑΣ']);
    expect(roomChoices(m.rows).map((o) => o.label)[0]).toBe('Θ1');
    expect(rankChoices(m.rows).map((o) => o.value).sort()).toEqual(['ΔΝΕΑΣ', 'ΣΤΡ']);
  });
});

describe('Ημερολόγιο μήνα: Κατάσταση σήμερα', () => {
  it('άδεια, ιατρικό, υπηρεσία σήμερα, παρόντες', () => {
    const s = soldiers();
    const { m, ref, facts } = ctx(s);
    expect(ids(filterCalRows(m.rows, find({ st: 'leave' }), ref, facts))).toEqual([4]);
    expect(ids(filterCalRows(m.rows, find({ st: 'med' }), ref, facts))).toEqual([5]);
    expect(ids(filterCalRows(m.rows, find({ st: 'duty' }), ref, facts))).toEqual([2]);
    const present = ids(filterCalRows(m.rows, find({ st: 'present' }), ref, facts));
    expect(present).not.toContain(4); expect(present).toContain(2);
  });
  it('χωρίς υπηρεσία τον μήνα = Υπ. 0· εξαίρεση = κάποια μέρα με εξαίρεση', () => {
    let s = soldiers();
    s = run(s, { t: 'calMark', pid: 7, from: '2026-11-03', to: '2026-11-04', kind: 'skip' });
    const { m, ref, facts } = ctx(s);
    expect(ids(filterCalRows(m.rows, find({ st: 'skip' }), ref, facts))).toEqual([7]);
    const nod = filterCalRows(m.rows, find({ st: 'noduty' }), ref, facts);
    expect(nod.every((r) => r.total === 0)).toBe(true);
    expect(ids(nod)).not.toContain(2);
  });
  it('οι αριθμοί κάθε επιλογής ακολουθούν την αναζήτηση και τον θάλαμο, όχι την ίδια την κατάσταση', () => {
    const { m, ref, facts } = ctx(soldiers());
    const all = stateCounts(m.rows, none, ref, facts);
    expect(all['']).toBe(m.rows.length);
    expect(all.leave).toBe(1); expect(all.med).toBe(1);
    const room4 = stateCounts(m.rows, find({ room: String(m.rows.find((r) => r.p.id === 4)!.p.room), st: 'duty' }), ref, facts);
    expect(room4.leave).toBe(1);
    expect(room4['']).toBeLessThan(all['']);
  });
  it('άλλος μήνας: κρίνεται στην 1η του μήνα', () => {
    const m = calModel(soldiers(), '2026-12', 'all');
    expect(refDay(m.days.map((x) => x.d), T)).toBe(0);
  });
});

describe('οι παράμετροι της διαδρομής', () => {
  it('μια λάθος τιμή είναι σαν να μην υπάρχει', () => {
    expect(calFindOf({ calst: 'xx', calroom: 'a', calq: 5, calrank: 'ΣΤΡ' })).toEqual({ q: '', room: '', rank: 'ΣΤΡ', st: '' });
    expect(calFindOf({ calst: 'leave', calroom: '3', calq: 'ΑΛΦ' })).toEqual({ q: 'ΑΛΦ', room: '3', rank: '', st: 'leave' });
    expect(cadreFindOf({ crank: 'zz', csex: 'Θ', cq: 'Κ', cgrp: 'g1' })).toEqual({ q: 'Κ', rank: '', grp: 'g1', sex: 'Θ' });
  });
});

describe('Στελέχη: αναζήτηση και φίλτρα', () => {
  function cadre(): AppState {
    let s = fakeState(4);
    const mk = (last: string, rank: string, hk: string, sex?: 'Α' | 'Θ') =>
      (s = run(s, { t: 'saveCadre', cadre: { rank, hk, last, first: 'ΧΧ', ...(sex ? { sex } : {}) } }));
    mk('ΑΛΦΑΙΟΣ', 'ΛΧΙΑΣ', 'Λοχίες', 'Α'); mk('ΒΗΤΑΙΟΥ', 'ΥΠΛΓΟΣ', 'Ανθυπίλαρχοι-Ανθλγοι', 'Θ'); mk('ΓΑΜΜΑΙΟΣ', 'ΑΛΧΙΑΣ', 'Αρχιλοχίες');
    const [a, b] = s.cadreList;
    s = { ...s, settings: { ...s.settings, cadreDuty: { groups: [{ id: 'g1', name: 'ΑΥΔΜ', services: [] }] } as unknown as AppState['settings']['cadreDuty'] }, cadreDutyOf: { [a.id]: { group: 'g1' }, [b.id]: { group: 'g2', more: ['g1'] } } };
    return s;
  }
  const f = (p: Partial<CadreFind>): CadreFind => ({ q: '', rank: '', grp: '', sex: '', ...p });
  it('επώνυμο, ομάδα ηΚΑΙ (υπαξιωματικοί), ομάδα υπηρεσίας (και η δεύτερη ομάδα), φύλο', () => {
    const s = cadre();
    const names = (p: Partial<CadreFind>) => filterCadre(s.cadreList, f(p), s).map((c) => c.last);
    expect(names({})).toHaveLength(3);
    expect(names({ q: 'βητ' })).toEqual(['ΒΗΤΑΙΟΥ']);
    expect(names({ rank: 'nco' })).toEqual(['ΑΛΦΑΙΟΣ', 'ΓΑΜΜΑΙΟΣ']);
    expect(names({ rank: 'off' })).toEqual(['ΒΗΤΑΙΟΥ']);
    expect(names({ grp: 'g1' })).toEqual(['ΑΛΦΑΙΟΣ', 'ΒΗΤΑΙΟΥ']);   // ΒΗΤΑΙΟΥ is in g1 only through `more`
    expect(names({ sex: 'Θ' })).toEqual(['ΒΗΤΑΙΟΥ']);
    expect(names({ sex: 'Α', rank: 'off' })).toEqual([]);
  });
  it('μέλος χωρίς φύλο φαίνεται μόνο στο «όλοι»· τα φίλτρα δεν προσφέρονται όταν δεν έχουν νόημα', () => {
    const s = cadre();
    expect(filterCadre(s.cadreList, f({ sex: 'Α' }), s).map((c) => c.last)).not.toContain('ΓΑΜΜΑΙΟΣ');
    expect(sexChoices(s.cadreList)).toHaveLength(3);
    expect(sexChoices(s.cadreList.map((c) => ({ ...c, sex: undefined })))).toEqual([]);
    expect(groupChoices(s.settings)).toEqual([{ value: 'g1', label: 'ΑΥΔΜ' }]);
  });
  it('Υπηρεσίες › Μήνας: οι ενότητες κρατούν μόνο όσους ταιριάζουν και οι άδειες φεύγουν', () => {
    const s = cadre();
    const secs = dutySections(s, YM);
    const cut = filterSections(secs, f({ q: 'αλφ' }), s);
    expect(cut.flatMap((x) => x.people.map((c) => c.last))).toEqual(['ΑΛΦΑΙΟΣ']);
    expect(cut.every((x) => x.people.length > 0)).toBe(true);
    expect(filterSections(secs, f({}), s)).toBe(secs);
  });
});
