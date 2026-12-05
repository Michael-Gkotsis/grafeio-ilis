// Προτάσεις για τον χάρτη ενός αρχείου Εξοδούχων ΑΛΛΗΣ μονάδας (βήμα 5β του «Χάρτη προτύπου»): ό,τι βρίσκει η ανίχνευση του εντύπου της εφαρμογής (tplmap.ts mapOuts:
// η γραμμή με τις επικεφαλίδες ΒΑΘΜΟΣ, ΕΠΩΝΥΜΟ, ΟΝΟΜΑ…) γίνεται κίτρινα κελιά που ο χρήστης δέχεται ή αλλάζει. Τίποτα εδώ δεν γράφει σε αρχείο.
//   λίστα      = οι έτοιμες γραμμές κάτω από τις επικεφαλίδες (όσες έχουν τη μορφή της πρώτης, ως πριν τον τόπο): κάθε στήλη γίνεται η στήλη της λίστας
//                (Εξοδούχοι· Παραμένοντες όταν το λέει ο τίτλος ή το όνομα του φύλλου· ένα φύλλο με τις δύο λίστες χωρίζεται στον τίτλο της δεύτερης, όπως στο fillOuts)
//                Σε άλλο φύλλο (π.χ. μέσα στο αρχείο υπηρεσιών) προτείνεται μόνο όταν το φύλλο λέει ποια λίστα είναι: «ΕΞΟΔΟΥΧΟΙ», «ΠΑΡΑΜΕΝΟΝΤΕΣ», «ΘΑΛΑΜΟΣ 3» (λίστα θαλάμου)
//   τίτλος     = κείμενο με τη μέρα («ΕΞΟΔΟΥΧΟΙ ΤΗΣ 01/01/2026» → «ΕΞΟΔΟΥΧΟΙ ΤΗΣ {date}»)· το ίδιο για το κελί «ΤΟΠΟΣ, ημερομηνία»
import { Workbook, colName } from './xlsx';
import { mapOuts, textCells, tnorm, type OutsMap } from './tplmap';
import { textWithDay } from '../shared/cellMapEdit';
import { isListPart, type ListPart, type MapSlot } from '../shared/cellMap';

const MAX_ROWS = 60;   // έτοιμες γραμμές μιας λίστας που προτείνονται το πολύ
const STAY = /^ΠΑΡΑΜΕΝ/; const ROOM_WORD = /^ΘΑΛΑΜΟΣ\s*(\d{1,2})$/;
/** Το φύλλο του αρχείου όπου είναι η λίστα εξοδούχων: με το όνομα «ΕΞΟΔΟΥΧΟΙ…», αλλιώς το πρώτο όπου η ανίχνευση βρίσκει λίστα· null = κανένα. */
export async function outsSheet(src: Buffer, names: string[], place: string): Promise<string | null> {
  const wb = await Workbook.open(src); const named = names.find(n => /^ΕΞΟΔΟΥΧ/.test(tnorm(n))); if (named) return named;
  // ordered: το πρώτο φύλλο με λίστα
  for (const n of names) { if (!wb.hasSheet(n)) continue; const ws = await wb.sheet(n); if (mapOuts(await wb.values(n, 200, 40), ws.merges(), place)) return n; }
  return null;
}
/**
 * Οι προτάσεις για το φύλλο sheet του αρχείου src (όπως είναι μετά τις αλλαγές γραμμών του χάρτη).
 * Ποια λίστα είναι: από τις λέξεις του φύλλου (όνομα ή τίτλος πάνω από τις επικεφαλίδες): «ΕΞΟΔΟΥΧΟΙ», «ΠΑΡΑΜΕΝΟΝΤΕΣ», «ΘΑΛΑΜΟΣ 3». Χωρίς τέτοια λέξη: dflt
 * (το φύλλο του χάρτη ενός αρχείου Εξοδούχων = εξοδούχοι)· χωρίς dflt δεν προτείνεται τίποτα, γιατί η εφαρμογή δεν ξέρει ποια λίστα είναι.
 */
export async function proposeOuts(src: Buffer, sheet: string, place: string, dflt?: string): Promise<MapSlot[]> {
  const wb = await Workbook.open(src); if (!wb.hasSheet(sheet)) return [];
  const ws = await wb.sheet(sheet); const vals = await wb.values(sheet, 2000, 40); const merges = ws.merges(); const cs = textCells(vals);
  const ref = (c: number, r: number) => colName(c) + r; const raw = (x: { r: number; c: number }) => String(vals[x.r - 1]?.[x.c - 1] ?? '');
  // το πρώτο κελί της ένωσης όπου πέφτει το κελί (εκεί γράφει η εφαρμογή)· null = έχει τύπο
  const cell = (c: number, r: number): string | null => { const m = merges.find(k => r >= k.r1 && r <= k.r2 && c >= k.c1 && c <= k.c2); const a = m ? ref(m.c1, m.r1) : ref(c, r); return ws.hasFormula(a) ? null : a; };
  const t1 = cs.find(x => /^ΕΞΟΔΟΥΧ/.test(x.t))?.r, t2 = cs.find(x => /^ΠΑΡΑΜΕΝΟΝΤΕΣ/.test(x.t))?.r; const end = 2000;
  const says = (re: RegExp) => re.test(tnorm(sheet)) || cs.some(x => x.r <= 40 && re.test(x.t));
  const room = [tnorm(sheet), ...cs.filter(x => x.r <= 40).map(x => x.t)].map(t => ROOM_WORD.exec(t)).find(Boolean);
  const one = says(/(^|\s)ΕΞΟΔΟΥΧ/) ? 'out:OUT' : says(/(^|\s)ΠΑΡΑΜΕΝΟΝΤ/) ? 'out:STAY' : room && Number(room[1]) > 0 ? 'room:' + Number(room[1]) : dflt;
  const parts: { state: string; from: number; to: number }[] = t1 != null && t2 != null && t1 !== t2
    ? (t1 < t2 ? [{ state: 'out:OUT', from: 1, to: t2 - 1 }, { state: 'out:STAY', from: t2, to: end }] : [{ state: 'out:STAY', from: 1, to: t1 - 1 }, { state: 'out:OUT', from: t1, to: end }])
    : STAY.test(tnorm(sheet)) || (t2 != null && t1 == null) ? [{ state: 'out:STAY', from: 1, to: end }] : one ? [{ state: one, from: 1, to: end }] : [];
  const out = new Map<string, MapSlot>(); const put = (x: MapSlot) => { if (!out.has(x.ref)) out.set(x.ref, x); };
  for (const p of parts) {
    const m: OutsMap | null = mapOuts(vals, merges, place, p.from, p.to); if (!m) continue;
    const cols = Object.entries(m.cols).filter((x): x is [ListPart, number] => isListPart(x[0])); if (!cols.length) continue;
    const c0 = Math.min(...cols.map(x => x[1])); const s0 = ws.style(ref(c0, m.first)); const stop = Math.min(m.place ? m.place.r - 1 : p.to, m.first + MAX_ROWS);
    let ready = 1; while (m.first + ready < stop && s0 != null && ws.style(ref(c0, m.first + ready)) === s0) ready++;
    for (let i = 0; i < ready; i++) for (const [part, c] of cols) { const a = cell(c, m.first + i); if (a) put({ ref: a, t: 'list', state: p.state, i, part }); }
    for (const t of [m.title, m.place]) { if (!t) continue; const a = cell(t.c, t.r); const text = textWithDay(raw(t)); if (a && text) put({ ref: a, t: 'text', text }); }
  }
  return [...out.values()];
}
