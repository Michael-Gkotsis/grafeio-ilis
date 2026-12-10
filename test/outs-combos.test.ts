// Εξοδούχοι / Παραμένοντες σε όλους τους συνδυασμούς (Michael, 30/10: «να δοκιμάσεις όσους περισσότερους συνδυασμούς γίνεται… να
// βεβαιωθούμε ότι πάντα βγαίνουν σωστά»). Τυχαίες αλλά επαναλήψιμες δύο εβδομάδες (με την αργία της 28/10 και δύο ΣΚ): υπηρεσίες,
// έξοδοι, ΔΝ, ΔΝ ΣΚ, άδειες με και χωρίς ώρες, χωρίς λήξη, νοσοκομείο, ΣΤΕΠ, κωλυόμενοι, ποινές (και στέρηση εξόδου), ιατρικά,
// αλλαγές μιας μέρας (ώρες, εκπαίδευση), διορθώσεις επιστροφής, παρατηρήσεις. Μία φορά όπως τα αφήνει η οθόνη (όποιος δεν βγαίνει
// έξοδο δεν παίρνει έξοδο) και μία με «παρά τους κανόνες». Πάνω τους ελέγχονται οι κανόνες που πρέπει να ισχύουν πάντα. Μόνο ψεύτικα ονόματα.
// One part of the outs-combos*.test.ts files (split so the parts run in parallel; same seeds, days and checks): the
// 300 random weeks. The Excel and the fixes of 30/10 are in outs-combos-excel.test.ts.
import { describe, it, expect } from 'vitest';
import { outsTables, outHeld, dayTimes, returnsOn } from '../src/shared/returns';
import { outsAndStay } from '../src/shared/outsStay';
import { outsNote } from '../src/main/exports';
import { activePeople, postOf, statusesOn, strengthOf } from '../src/shared/rules';
import { dayBook, whenList } from '../src/shared/outsDay';
import { addDays, type ISODate } from '../src/shared/dates';
import { mins } from '../src/shared/hours';
import { upper } from '../src/shared/text';
import { TYPES, type AppState } from '../src/shared/domain';
import { genState, DAYS } from './outs-gen';
export { genState };

const TABS = ['dn', 'out', 'tonight', 'tomorrow'] as const;
const bad = (t: string) => /undefined|null|NaN|\(\)|,\s*,|,\s*$|^\s*,|\s\s/.test(t);
// όλα τα λάθη μιας μέρας (κενό = σωστά)
function check(s: AppState, d: ISODate, realistic: boolean): string[] {
  const errs: string[] = []; const E = (t: string) => errs.push(d + ' ' + t);
  const { outs, stay } = outsAndStay(s, d); const t = outsTables(s, d); const backs = returnsOn(s, d);
  const oi = new Set(outs.map(x => x.p.id)), si = new Set(stay.map(x => x.p.id));
  const inT = (k: typeof TABS[number], pid: number) => t[k].some(y => y.p.id === pid);
  const outM = mins(dayTimes(s, d).out), n = addDays(d, 1);
  for (const p of activePeople(s)) {
    if (oi.has(p.id) && si.has(p.id)) E('p' + p.id + ' και εξοδούχος και παραμένων');
    if (statusesOn(s.statuses, p.id, d).some(x => TYPES[x.type].cat === 'out') && !oi.has(p.id)) E('p' + p.id + ' έχει έξοδο/ΔΝ αλλά δεν είναι στους εξοδούχους');
    if ((['dn', 'out', 'tonight'] as const).filter(k => inT(k, p.id)).length > 1) E('p' + p.id + ' σε δύο από τους πίνακες 1, 2, 3');
  }
  // παραμένων = μέσα το βράδυ: όχι κάποιος που λείπει ακόμα από χθες (εκτός αν έχει υπηρεσία σήμερα)
  for (const x of stay) {
    if (outHeld(s, x.p.id, d, outM) && !postOf(s, d, x.p.id)) E('p' + x.p.id + ' παραμένων ενώ λείπει ακόμα');
    const po = postOf(s, d, x.p.id); if (po && !upper(x.note).includes(upper(po.label))) E('p' + x.p.id + ' παραμένων χωρίς την υπηρεσία του: ' + x.note);
    if (bad(x.note)) E('κείμενο παραμένοντα: «' + x.note + '»');
  }
  // κάθε εξοδούχος λέει πότε γυρνά (ή ότι δεν ξέρουμε / δεν γυρνά), με τις λέξεις της οθόνης
  for (const x of outs) {
    const note = outsNote(s, d, x.p.id, x.st);
    if (!/ΓΥΡΝΑ|ΔΗΛΩΘΕΙ/.test(note)) E('p' + x.p.id + ' εξοδούχος χωρίς «ΓΥΡΝΑ»: «' + note + '»');
    if (bad(note)) E('κείμενο εξοδούχου: «' + note + '»');
  }
  for (const k of TABS) {
    const ids = t[k].map(y => y.p.id); if (new Set(ids).size !== ids.length) E('δύο φορές στον πίνακα ' + k);
    for (const row of t[k]) if (!row.why || bad(row.why) || bad(row.when)) E('Πότε/Γιατί: «' + row.when + '» «' + row.why + '»');
  }
  // «Όλη η δύναμη» (outsDay.ts), όπως στο σχέδιο 30/10. P1: κάθε ενεργό άτομο μία φορά· P2: οι εξοδούχοι της Τωρινής μορφής στο Α ∪ Β και οι
  // παραμένοντες στο Γ· P3: Α και Β απόντες στη Δύναμη στην ώρα εξόδου, Γ1, Γ2, Γ3, Γ5 παρόντες· P4: Α, Β, Γ4 έχουν επιστροφή, ίδια με την οθόνη· Δ = Α + Β + Γ4.
  // Η μόνη επιτρεπτή διαφορά: υπηρεσία ενώ η διόρθωση λέει έξω (Γ1 με ΠΡΟΣΟΧΗ), και υπηρεσία μαζί με έξοδο/ΔΝ (Α1/Α2 με ΠΡΟΣΟΧΗ).
  const book = dayBook(s, d), grp = new Map(book.map(r => [r.p.id, r.g])), pres = new Set(strengthOf(s, d, outM).lists.present.map(p => p.id));
  const people = activePeople(s);
  if (book.length !== people.length || new Set(book.map(r => r.p.id)).size !== people.length) E('P1 δεν είναι ο καθένας μία φορά');
  for (const x of outs) if (!/^[AB]/.test(grp.get(x.p.id)!)) E('P2 p' + x.p.id + ' εξοδούχος στο ' + grp.get(x.p.id));
  for (const x of stay) if (!/^G/.test(grp.get(x.p.id)!)) E('P2 p' + x.p.id + ' παραμένων στο ' + grp.get(x.p.id));
  for (const r of book) {
    // ο Α3/Β1 που φεύγει για (νέα) άδεια μετά την ώρα εξόδου είναι παρών ως να φύγει (όπως στην ΗΚΑΙ, Michael 1/11 και 2/11)
    if (/^[AB]/.test(r.g) && pres.has(r.p.id) && !(/^A3|^B1/.test(r.g) && r.lv?.from === d && !!r.lv.fromTime && mins(r.lv.fromTime) > outM)) E('P3 p' + r.p.id + ' ' + r.g + ' παρών στην ώρα εξόδου');
    if (/^G[1235]/.test(r.g) && !pres.has(r.p.id) && !(r.g === 'G1' && r.warn?.includes('ΔΙΟΡΘΩΣΗ'))) E('P3 p' + r.p.id + ' ' + r.g + ' απών στην ώρα εξόδου');
    if (r.warn && !(r.g === 'G1' ? r.warn.includes('ΔΙΟΡΘΩΣΗ') : /^A[12]$/.test(r.g) && r.warn.includes('ΥΠΗΡΕΣΙΑ'))) E('P1 p' + r.p.id + ' ΠΡΟΣΟΧΗ εκτός των δύο γνωστών: ' + r.warn);
    if (/^[AB]|^G4/.test(r.g)) {
      const o = backs.find(b => b.p.id === r.p.id);
      if (!r.r) { E('P4 p' + r.p.id + ' ' + r.g + ' χωρίς επιστροφή'); continue; }
      if (o && (o.r.day !== r.r.day || (o.r.time || '') !== (r.r.time || '') || !!o.r.open !== !!r.r.open)) E('P4 p' + r.p.id + ' ' + r.g + ' άλλη επιστροφή από την οθόνη');
      if (/^[AB]/.test(r.g) && !r.r.open && !r.r.pending && r.r.day < d) E('P4 p' + r.p.id + ' ' + r.g + ' γύρισε ήδη');
    }
  }
  const dl = whenList(book).flatMap(w => w.rows.map(r => r.p.id)).sort((a, b) => a - b), want = book.filter(r => /^[AB]|^G4/.test(r.g) && r.r).map(r => r.p.id).sort((a, b) => a - b);
  if (dl.join() !== want.join()) E('Δ δεν είναι Α + Β + Γ4');
  if (realistic) {
    // όσοι έχουν έξοδο/ΔΝ σήμερα: όχι και υπηρεσία (η οθόνη δεν το αφήνει χωρίς επιβεβαίωση)
    for (const x of outs) if (statusesOn(s.statuses, x.p.id, d).some(y => TYPES[y.type].cat === 'out') && postOf(s, d, x.p.id)) E('p' + x.p.id + ' εξοδούχος με υπηρεσία');
    // η οθόνη «Ποιοι γυρίζουν και πότε» και οι πίνακες 2–4 λένε το ίδιο για σήμερα και αύριο
    for (const b of backs) {
      if (b.r.open || b.r.pending) continue;
      const k = b.r.day === d ? 'tonight' : b.r.day === n ? 'tomorrow' : null; if (!k) continue;
      const row = t[k].find(y => y.p.id === b.p.id) || (k === 'tonight' ? t.out.find(y => y.p.id === b.p.id) : undefined);
      if (!row) E('p' + b.p.id + ' γυρνά ' + (k === 'tonight' ? 'σήμερα' : 'αύριο') + ' στην οθόνη αλλά λείπει από τους πίνακες');
      else if (row.r.day !== b.r.day || (row.r.time || '') !== (b.r.time || '')) E('p' + b.p.id + ' οθόνη και πίνακας με άλλη ώρα');
    }
    // ο 4 είναι μόνο για αύριο
    for (const row of t.tomorrow) if (row.r.day !== n) E('p' + row.p.id + ' στο «Γυρίζουν αύριο» με άλλη μέρα');
  }
  return errs;
}

describe('Εξοδούχοι σε όλους τους συνδυασμούς', () => {
  it('300 τυχαίες εβδομάδες × 10 μέρες: τίποτα δεν χάνεται, τίποτα δεν βγαίνει δύο φορές, η οθόνη και το Excel λένε το ίδιο', () => {
    const errs: string[] = [];
    for (let seed = 1; seed <= 300; seed++) {
      const realistic = seed % 2 === 0, s = genState(seed, realistic);
      for (const d of DAYS.slice(2, 12)) errs.push(...check(s, d, realistic).map(e => 'seed ' + seed + ': ' + e));
    }
    expect(errs.slice(0, 20)).toEqual([]);
  });
});
