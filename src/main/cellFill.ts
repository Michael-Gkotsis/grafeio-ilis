// Τρία είδη χάρτη: έντυπο υπηρεσιών, ΗΚΑΙ, και (βήμα 5β) το αρχείο Εξοδούχων της μονάδας (kind 'outs': λίστες και κείμενα).
// Γέμισμα εντύπου άλλης μονάδας με τον χάρτη του (shared/cellMap.ts): γράφονται ΜΟΝΟ τα κελιά του χάρτη, μέσα από το safeWrite
// (κελί με τύπο ή μέσα σε ένωση δεν αλλάζει, η μορφή του κελιού μένει, το κείμενο γίνεται κεφαλαία). Τίποτα άλλο στο έντυπο δεν αγγίζεται.
// Χάρτης με αλλαγές γραμμών (ops): πρώτα αλλάζουν οι γραμμές στο αντίγραφο (cellEdit.ts), μετά γράφονται τα κελιά. Αν μια αλλαγή δεν γίνεται, η εξαγωγή σταματά.
// Κελιά της πίσω σελίδας της ΗΚΑΙ (βήμα 5γ): τις τιμές τους τις δίνει το cellBack.ts (δίπλωμα γραμμών στο πλάτος του κελιού) και γράφονται με τα άλλα κελιά.
// Λίστες ονομάτων που παίρνουν νέες γραμμές (grow, βήμα 5): μετά τις αλλαγές γραμμών, όσες δεν χωρούν τη μέρα αυτή μεγαλώνουν στο αντίγραφο (cellListGrow.ts).
//   null          = δεν υπάρχει χάρτης για αυτό το αρχείο: γεμίζει ο δρόμος που γέμιζε πάντα
//   { stop }      = υπάρχει χάρτης αλλά δεν είναι έτοιμος: η εξαγωγή σταματά με αυτό το μήνυμα και δεν γράφει τίποτα
//   { data, … }   = το αρχείο γεμάτο
import crypto from 'crypto';
import { Workbook, colNum } from './xlsx';
import { safeWrite, type PlannedWrite } from './safeWrite';
import { applyRowOps, RowOpError } from './cellEdit';
import { growLists } from './cellListGrow';
import { backWrites } from './cellBack';
import { cellMapFor, cellMapsOf, listsOver, mapValues, seatsWithoutCell, type CellMap } from '../shared/cellMap';
import { mapCheck, mapServices, phasePosts } from '../shared/cellMapEdit';
import { hkCover, hkUnshown } from '../shared/cellMapHk';
import { listRows } from '../shared/cellMapLists';
import type { AppState, Phase } from '../shared/domain';
import type { ISODate } from '../shared/dates';

export const tplHash = (tpl: Buffer) => crypto.createHash('sha1').update(tpl).digest('hex');
const WHY: Record<string, string> = { formula: 'έχει τύπο', label: 'έχει κείμενο του εντύπου', 'merge-child': 'είναι μέσα σε ενωμένο κελί', outside: 'είναι έξω από το φύλλο', 'no-sheet': 'λείπει το φύλλο', 'bad-value': 'δεν είναι έγκυρη τιμή', conflict: 'το ζητούν δύο εγγραφές' };
export type MapFill = { data: Buffer; warnings: string[]; sheet: string } | { stop: string } | null;

export interface MapFilled { data: Buffer; warnings: string[]; sheet: string; written: number; refused: { ref: string; why: string }[] }
// Το γέμισμα με έναν συγκεκριμένο χάρτη (η εξαγωγή και η δοκιμή της οθόνης «Χάρτης…» γράφουν με τον ίδιο κώδικα)
export async function fillWithMap(tpl: Buffer, s: AppState, d: ISODate, m0: CellMap): Promise<MapFilled> {
  const wb = await Workbook.open(tpl);
  await applyRowOps(wb, m0.sheet, m0.ops);
  const grown = await growLists(wb, s, d, m0); const m = grown.map;   // m: ο χάρτης με τα κελιά των νέων γραμμών των λιστών
  const back = await backWrites(wb, s, d, m);   // τα κελιά της πίσω σελίδας της ΗΚΑΙ (βήμα 5γ)
  const plan: PlannedWrite[] = [...mapValues(s, d, m).map(v => { const x = /^([A-Z]+)(\d+)$/.exec(v.ref)!; return { sheet: v.sheet, r: Number(x[2]) - 1, c: colNum(x[1]) - 1, value: v.value }; }), ...back.plan];
  // κάθε κελί του χάρτη είναι κελί δεδομένων: ό,τι είχε από την προηγούμενη χρήση (όνομα, αριθμός) αντικαθίσταται
  const rep = await safeWrite(wb, plan, { dataBoxes: plan.map(w => ({ sheet: w.sheet, r1: w.r, c1: w.c, r2: w.r, c2: w.c })) });
  await back.finish(rep.written);
  const refused = rep.refused.map(x => ({ ref: x.ref, why: WHY[x.reason] || x.detail }));
  const warnings = rep.refused.map(x => 'Το κελί ' + x.ref + (x.sheet !== m.sheet ? ' («' + x.sheet + '»)' : '') + ' δεν γράφτηκε: ' + (WHY[x.reason] || x.detail));
  if (m.kind === 'services') {
    const posts = phasePosts(s, m.phase || s.settings.phase);
    for (const k of seatsWithoutCell(s, d, m, posts.map(p => p.k))) warnings.push('Η θέση «' + (posts.find(p => p.k === k)?.label || k) + '» δεν έχει κελί στο πρότυπο: το άτομό της δεν γράφτηκε');
  }
  if (m.kind === 'hkai') {
    const un = hkUnshown(s, d, m); const ppl = (n: number) => (n === 1 ? '1 άτομο' : n + ' άτομα');
    for (const x of un.rows) warnings.push('Το πρότυπο δεν έχει κελί για τη γραμμή «' + x.label + '»: ' + ppl(x.n) + (x.n === 1 ? ' δεν μετρήθηκε' : ' δεν μετρήθηκαν'));
    for (const x of un.states) warnings.push('Το πρότυπο δεν έχει κελί για «' + x.label + '» στη γραμμή τους: ' + ppl(x.n) + (x.n === 1 ? ' δεν φαίνεται' : ' δεν φαίνονται') + ' σε αυτή την κατάσταση');
  }
  // αρχείο Εξοδούχων χωρίς λίστα εξοδούχων στον χάρτη: η εξαγωγή λέει πόσοι δεν γράφτηκαν
  if (m.kind === 'outs' && !m.slots.some(x => x.t === 'list' && x.state === 'out:OUT')) { const n = listRows(s, d, 'out:OUT').length; if (n) warnings.push('Ο χάρτης δεν έχει λίστα εξοδούχων: ' + (n === 1 ? '1 εξοδούχος δεν γράφτηκε' : n + ' εξοδούχοι δεν γράφτηκαν')); }
  warnings.push(...back.warnings, ...grown.warnings);
  for (const x of listsOver(s, d, m)) warnings.push('Η λίστα «' + x.label + '» έχει ' + x.people + ' άτομα και ' + x.cells + ' κελιά στο πρότυπο: ' + (x.people - x.cells) + ' δεν γράφτηκαν');
  return { data: await wb.save({ lowerOrd: true }), warnings, sheet: m.sheet, written: rep.written.length, refused };
}
// γιατί ένας χάρτης δεν είναι έτοιμος, για το μήνυμα της εξαγωγής: οι υπηρεσίες με θέσεις χωρίς κελί (ΗΚΑΙ: γραμμές και καταστάσεις χωρίς κελί), αλλιώς δεν πατήθηκε «Αποθήκευση και χρήση»
function notDone(s: AppState, m: CellMap): string {
  const left = m.kind === 'services' ? mapCheck(mapServices(s, m.phase || s.settings.phase), m.slots, m.skip || []).noCell : [];
  const n = left.reduce((a, v) => a + v.seats.length, 0);
  if (m.kind === 'hkai') {
    const c = hkCover(s.settings, m.slots, m.skip || []); const l = [...c.rows, ...c.cols];
    if (l.length) return (l.length === 1 ? 'μένει 1 γραμμή ή κατάσταση χωρίς κελί' : 'μένουν ' + l.length + ' γραμμές ή καταστάσεις χωρίς κελί') + ' (' + l.slice(0, 4).map(v => v.label).join(', ') + (l.length > 4 ? '…' : '') + ')';
  }
  if (!n) return 'δεν έχεις πατήσει «Αποθήκευση και χρήση» στον χάρτη του';
  return (n === 1 ? 'μένει 1 θέση χωρίς κελί' : 'μένουν ' + n + ' θέσεις χωρίς κελί') + ' (' + left.slice(0, 4).map(v => v.label).join(', ') + (left.length > 4 ? '…' : '') + ')';
}
// use: ο χάρτης που διάλεξε το main για αυτό το αρχείο όταν οι ρυθμίσεις δεν έχουν δικό του (το ίδιο έντυπο αποθηκευμένο ξανά, cellMapModel.ts mapSource)
export async function fillByMap(tpl: Buffer, s: AppState, d: ISODate, kind: CellMap['kind'], phase?: Phase, use?: CellMap | null): Promise<MapFill> {
  if (!use && !cellMapsOf(s.settings).length) return null;
  const hash = tplHash(tpl); const m = cellMapFor(s.settings, kind, hash, phase) || (use && use.kind === kind && use.hash === hash ? use : null); if (!m) return null;
  if (!m.done) return { stop: 'Το πρότυπο «' + (m.name || m.sheet) + '» δεν είναι έτοιμο: ' + notDone(s, m) + '. Η εφαρμογή δεν έγραψε τίποτα. Τελείωσέ το στις Ρυθμίσεις › Αρχεία Excel.' };
  try {
    const r = await fillWithMap(tpl, s, d, m);
    return { data: r.data, warnings: r.warnings, sheet: r.sheet };
  } catch (e) {
    if (e instanceof RowOpError) return { stop: 'Το πρότυπο «' + (m.name || m.sheet) + '» δεν βγήκε: ' + e.message + ' Η εφαρμογή δεν έγραψε τίποτα. Άνοιξε τον χάρτη στις Ρυθμίσεις › Αρχεία Excel.' };
    throw e;
  }
}
