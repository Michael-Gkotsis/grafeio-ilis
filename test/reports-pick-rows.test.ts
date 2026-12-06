// biome-ignore-all format: dense test code, one line per check
// Έντυπα redesign, step D (plan `designs/entypa-ux-2026-12-05/sxedio.md`, sections 4.2 and 4.3): the pure rules of the
// steps «Ποιους αφορά» and «Ποιοι μπαίνουν». The step shows only the conditions in use; the others are the choices of
// «+ Πρόσθεσε όρο»; the conditions with many values exist only where they have something to offer; one sentence says
// how many go in; the open table (first, 2, 3…, «Κενός πίνακας») is one shape. Only made-up names.
import { describe, expect, it } from 'vitest';
import { COND_LISTS, extraClear, extrasOf, findConds, freeConds, kindCountText, kindCounts, moreWords, pickSay, usedConds } from '../src/renderer/pages/reports/model/pickRows';
import { openTable } from '../src/renderer/pages/reports/model/openPick';
import { REP_CONDS, candidates, defaultPick, pickText, rowsOf, type RepPick, type RepTable, type Report } from '../src/shared/reports';
import { fakeState } from './fixtures';

const D = '2026-10-29';
const pick = (x: Partial<RepPick> = {}): RepPick => ({ ...defaultPick(), ...x });
const form = (x: Partial<Report> = {}): Report => ({ id: 'f1', name: 'ΔΟΚΙΜΗ', kind: 'people', day: 'today', pick: pick(), sort: 'name', cells: [], ...x }) as Report;
const ids = (l: { id: string }[]) => l.map(c => c.id);

describe('η πρόταση «ποιοι μπαίνουν» με σωστό γένος', () => {
  it('«Όλοι οι στρατιώτες», αλλά «Όλα τα στελέχη»', () => {
    const s = fakeState();
    expect(pickText(form(), s)).toBe('Όλοι οι στρατιώτες');
    expect(pickText(form({ kind: 'cadre' }), s)).toBe('Όλα τα στελέχη');
    expect(pickText(form({ kind: 'cadre', pick: pick({ from: 'present' }) }), s)).toBe('Όλοι από τα παρόντα στελέχη');
  });
});

describe('οι όροι ενός πίνακα: σε χρήση και ελεύθεροι', () => {
  it('σε χρήση είναι μόνο όσοι έχουν απάντηση, με τη σειρά της λίστας· οι άλλοι είναι οι επιλογές του «+ Πρόσθεσε όρο»', () => {
    const g = { need: ['weapon', 'present'], not: ['duty'] };
    expect(ids(usedConds(g))).toEqual(['present', 'duty', 'weapon']);
    expect(ids(freeConds(g))).toEqual(ids(REP_CONDS).filter(c => !['present', 'duty', 'weapon'].includes(c)));
    expect(usedConds({ need: [], not: [] })).toEqual([]);
    expect(freeConds({ need: [], not: [] })).toHaveLength(REP_CONDS.length);
  });
  it('η λίστα προσθήκης έχει κάθε όρο μία φορά, σε δύο μέρη', () => {
    const all = COND_LISTS.flatMap(l => l.ids);
    expect([...all].sort()).toEqual(ids(REP_CONDS).sort());
    expect(COND_LISTS.map(l => l.title)).toEqual(['Τη μέρα του χαρτιού', 'Ο στρατιώτης']);
  });
  it('η αναζήτηση βρίσκει από το όνομα ή από μια απάντηση, χωρίς τόνους· κενή = όλοι', () => {
    expect(ids(findConds(REP_CONDS, 'οπλ'))).toEqual(['weapon']);
    expect(ids(findConds(REP_CONDS, 'ΑΔΕΙΑ'))).toEqual(['leave']);
    expect(ids(findConds(REP_CONDS, 'τιμωρημενοι'))).toEqual(['pun']);
    expect(findConds(REP_CONDS, '  ')).toHaveLength(REP_CONDS.length);
    expect(findConds(REP_CONDS, 'δεν υπάρχει')).toEqual([]);
  });
});

describe('οι όροι με πολλές τιμές', () => {
  it('στρατιώτες: θάλαμος όταν υπάρχουν θάλαμοι· ΕΚΕ μόνο σε μονάδα· ό,τι δεν έχει τι να δείξει λείπει', () => {
    const s = fakeState(12);
    const got = extrasOf(s, pick(), true).map(x => x.id);
    expect(got).toContain('rooms');
    expect(got).not.toContain('eke');
    expect(extrasOf(s, pick(), true).every(x => !x.has)).toBe(true);
  });
  it('ένας όρος με τιμή φαίνεται πάντα και λέει ότι έχει τιμή· το «Βγάλε» αδειάζει μόνο το δικό του πεδίο', () => {
    const s = fakeState(12);
    const rows = extrasOf(s, pick({ rooms: [3], eke: 'in' as RepPick['eke'] }), true);
    expect(rows.filter(x => x.has).map(x => x.id)).toEqual(['rooms', 'eke']);
    expect(extraClear('rooms')).toEqual({ rooms: undefined });
    expect(extraClear('religions')).toEqual({ religions: undefined });
  });
  it('στελέχη: ούτε θάλαμος, ούτε Σ.Ι., ούτε θρήσκευμα', () => {
    const got = extrasOf(fakeState(12), pick(), false).map(x => x.id);
    for (const id of ['rooms', 'si', 'eke', 'religions']) expect(got, id).not.toContain(id);
  });
});

describe('πόσοι μπαίνουν, σε μία πρόταση', () => {
  it('όλοι: «Μπαίνουν 42 στρατιώτες, για αύριο.»· οι πίνακες 2, 3… δεν λένε μέρα', () => {
    expect(pickSay({ kind: 'people', pick: pick(), day: 'tomorrow', pass: 42, rows: 42 })).toBe('Μπαίνουν 42 στρατιώτες, για αύριο.');
    expect(pickSay({ kind: 'cadre', pick: pick(), day: 'today', pass: 6, rows: 6, sub: true })).toBe('Μπαίνουν 6 στελέχη.');
  });
  it('οι πρώτοι Ν και η κλήρωση λένε και πόσοι περνούν', () => {
    expect(pickSay({ kind: 'people', pick: pick({ mode: 'first', n: 10 }), day: 'today', pass: 42, rows: 10 })).toBe('Περνούν 42. Μπαίνουν οι πρώτοι 10, για σήμερα.');
    expect(pickSay({ kind: 'people', pick: pick({ mode: 'random', n: 20 }), day: 'today', pass: 42, rows: 20 })).toBe('Περνούν 42. Μπαίνουν 20 με κλήρωση, άλλοι κάθε φορά.');
    // the first 10 of 6: everybody goes in, so the plain sentence
    expect(pickSay({ kind: 'people', pick: pick({ mode: 'first', n: 10 }), day: 'today', pass: 6, rows: 6 })).toBe('Μπαίνουν 6 στρατιώτες, για σήμερα.');
  });
  it('«Περισσότερες επιλογές» λέει με λίγα λόγια τι έχει μέσα· κενό όταν δεν έχει τίποτα', () => {
    expect(moreWords(form())).toBe('');
    const words = moreWords(form({ sort: 'room', pick: pick({ always: [1, 2], never: [3], or: [{ need: ['med'] }], stNew: true }) }));
    expect(words).toBe('σειρά: θάλαμος · πάντα μέσα 2 · ποτέ 1 · 2 ομάδες όρων · μόνο όσα δηλώθηκαν τη μέρα');
    // a table that is not of soldiers has no groups on the step, so the words do not name them
    expect(moreWords(form({ kind: 'duty', sort: 'seat', pick: pick({ or: [{ need: ['med'] }] }) }))).toBe('');
  });
});

describe('«Ποιους αφορά»: ο αριθμός κάτω από κάθε είδος', () => {
  it('είναι οι γραμμές ενός εντύπου του είδους χωρίς κανέναν όρο, για τη μέρα', () => {
    const s = fakeState(12), counts = kindCounts(s, D);
    expect(counts.people).toBe(rowsOf(s, { kind: 'people', pick: defaultPick(), sort: 'name' }, D).length);
    expect(counts.people).toBe(candidates(s, { kind: 'people', pick: defaultPick() }, D).length);
    expect(Object.keys(counts).sort()).toEqual(['cadre', 'duty', 'people', 'status', 'weapon', 'wmove']);
  });
  it('σε λόγια, με ενικό για το ένα', () => {
    expect(kindCountText('people', 180)).toBe('180 σε δύναμη');
    expect(kindCountText('cadre', 1)).toBe('1 στέλεχος');
    expect(kindCountText('cadre', 6)).toBe('6 στελέχη');
    expect(kindCountText('duty', 1)).toBe('1 θέση τη μέρα');
    expect(kindCountText('duty', 31)).toBe('31 θέσεις τη μέρα');
    expect(kindCountText('weapon', 170)).toBe('170 όπλα');
    expect(kindCountText('status', 4)).toBe('4 τη μέρα του χαρτιού');
    expect(kindCountText('wmove', 0)).toBe('0 τη μέρα του χαρτιού');
  });
});

describe('ο ανοιχτός πίνακας του «Ποιοι μπαίνουν»', () => {
  const sub = { id: 't2', title: 'ΑΠΟΝΤΕΣ', kind: 'people', pick: pick({ not: ['present'], mode: 'random', n: 5 }), sort: 'room', cells: [] } as unknown as RepTable;
  it('ο πρώτος πίνακας είναι το ίδιο το έντυπο', () => {
    const r = form(), o = openTable(r, 0);
    expect(o.mode).toBe('main'); expect(o.tr).toBe(r); expect(o.t).toBeNull(); expect(o.n).toBe(1);
  });
  it('ο πίνακας 2 φαίνεται ως έντυπο με το δικό του είδος, όρους και σειρά, χωρίς κλήρωση', () => {
    const o = openTable(form({ more: [sub] }), 1);
    expect(o.mode).toBe('sub'); expect(o.n).toBe(2); expect(o.t).toBe(sub);
    expect(o.tr.kind).toBe('people'); expect(o.tr.sort).toBe('room'); expect(o.tr.pick.not).toEqual(['present']);
    expect(o.tr.pick.mode).not.toBe('random');
    expect(o.tr.more).toBeUndefined();
  });
  it('«Κενός πίνακας» χωρίς λίστα: κανείς δεν μπαίνει· με λίστα: όλοι όσοι περνούν, ποτέ οι πρώτοι Ν', () => {
    expect(openTable(form({ kind: 'blank' }), 0).mode).toBe('none');
    const o = openTable(form({ kind: 'blank', src: 'cadre', pick: pick({ mode: 'first', n: 4 }) } as Partial<Report>), 0);
    expect(o.mode).toBe('src'); expect(o.tr.kind).toBe('cadre'); expect(o.tr.pick.mode).toBe('all'); expect(o.tr.src).toBeUndefined();
  });
  it('ένας αριθμός πίνακα που δεν υπάρχει δίνει τον πρώτο', () => {
    expect(openTable(form(), 3).mode).toBe('main');
  });
});
