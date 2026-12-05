// Λίστες ονομάτων που παίρνουν νέες γραμμές στην εξαγωγή (βήμα 5 του «Χάρτη προτύπου», shared/cellMap.ts CellMap.grow): «τι γίνεται όταν τα άτομα είναι περισσότερα από τις γραμμές».
// Για κάθε λίστα του grow που δεν χωρά τη μέρα αυτή, μπαίνουν στο βιβλίο που είναι στη μνήμη όσες γραμμές λείπουν, ακριβώς κάτω από τη γραμμή του τελευταίου ατόμου της
// και ίδιες με αυτήν: μορφή, ύψος, ενώσεις και οι τύποι της γραμμένοι μία γραμμή πιο κάτω (cellGrow.ts growLines, down)· οι τύποι του φύλλου που μετρούν ως την
// τελευταία γραμμή μετρούν και τις νέες, και η περιοχή εκτύπωσης που τελείωνε εκεί μεγαλώνει. Ό,τι είναι πιο κάτω στο φύλλο (υπογραφές, άλλη λίστα) κατεβαίνει, και τα
// κελιά του χάρτη το ακολουθούν. Οι νέες γραμμές παίρνουν τα ίδια κελιά λίστας με την τελευταία (ίδιες στήλες), για τα επόμενα άτομα.
// Λίστες που τελειώνουν στην ίδια γραμμή του ίδιου φύλλου (δίπλα δίπλα) μοιράζονται τις νέες γραμμές. Το αρχείο της μονάδας στον δίσκο δεν αλλάζει ποτέ.
// Λίστα που δεν είναι στο grow, ή που δεν μπορεί να μεγαλώσει, μένει όπως είναι και η εξαγωγή λέει πόσοι δεν χώρεσαν (cellMap.ts listsOver).
import type { Workbook } from './xlsx';
import { growLines } from './cellGrow';
import { RowOpError } from './cellEdit';
import { listCells, type CellMap, type MapSlot } from '../shared/cellMap';
import { rcRef, refRC } from '../shared/cellMapEdit';
import { listLabel, listRows } from '../shared/cellMapLists';
import type { AppState } from '../shared/domain';
import type { ISODate } from '../shared/dates';

export const MAX_LIST_GROW = 300;   // το πολύ τόσες νέες γραμμές για μια λίστα· οι υπόλοιποι δεν γράφονται και η εξαγωγή το λέει
interface Job { id: string; sheet: string; row: number; extra: number; last: MapSlot[]; maxI: number }

/**
 * @param need πόσες γραμμές θέλει κάθε λίστα τη μέρα αυτή (χωρίς αυτό: όσα άτομα έχει)
 * @returns ο χάρτης με τα κελιά των νέων γραμμών (και όσα κατέβηκαν) και ό,τι πρέπει να ξέρει ο χρήστης
 * @throws RowOpError όταν μια λίστα δεν παίρνει τις γραμμές της (η εξαγωγή σταματά και δεν γράφει τίποτα)
 */
export async function growLists(wb: Workbook, s: AppState, d: ISODate, m: CellMap, need: (id: string) => number = id => listRows(s, d, id).length): Promise<{ map: CellMap; warnings: string[] }> {
  const warnings: string[] = []; if (!m.grow?.length) return { map: m, warnings };
  let slots = m.slots; const cells = listCells(slots); const sheetOf = (x: MapSlot) => x.sheet || m.sheet; const jobs: Job[] = [];
  for (const id of m.grow) {
    const have = cells.get(id); if (!have) continue;
    const extra = need(id) - have.size; if (extra <= 0) continue;
    const mine = slots.filter(x => x.t === 'list' && x.state === id) as (MapSlot & { t: 'list' })[]; const maxI = Math.max(...mine.map(x => x.i)); const last = mine.filter(x => x.i === maxI);
    const sheets = new Set(last.map(sheetOf)), rows = new Set(last.map(x => refRC(x.ref).r));
    if (sheets.size !== 1 || rows.size !== 1) { warnings.push('Η λίστα «' + listLabel(id) + '» δεν παίρνει νέες γραμμές: τα κελιά του τελευταίου ατόμου της δεν είναι σε μία γραμμή του φύλλου'); continue; }
    jobs.push({ id, sheet: [...sheets][0], row: [...rows][0], extra: Math.min(extra, MAX_LIST_GROW), last, maxI });
  }
  // από κάτω προς τα πάνω σε κάθε φύλλο: οι γραμμές που μπαίνουν δεν μετακινούν τις λίστες που περιμένουν
  const groups = new Map<string, Job[]>(); for (const j of jobs) { const k = j.sheet + '\n' + j.row; groups.set(k, [...(groups.get(k) || []), j]); }
  for (const g of [...groups.values()].sort((a, b) => b[0].row - a[0].row)) {
    const { sheet, row } = g[0]; const n = Math.max(...g.map(j => j.extra)); const names = g.map(j => '«' + listLabel(j.id) + '»').join(', '); let notes = 0;
    try { const ws = await wb.sheet(sheet); for (let k = 0; k < n; k++) notes += growLines(ws, wb, { t: 'row', r: row + k, n: 1 }, true).length; }
    catch (e) { throw new RowOpError((g.length === 1 ? 'Η λίστα ' + names + ' δεν πήρε' : 'Οι λίστες ' + names + ' δεν πήραν') + ' νέες γραμμές κάτω από τη γραμμή ' + row + ': ' + (e instanceof Error ? e.message : String(e))); }
    const moved = slots.map(x => { if (sheetOf(x) !== sheet) return x; const a = refRC(x.ref); return a.r > row ? { ...x, ref: rcRef(a.r + n, a.c) } : x; });
    const fresh: MapSlot[] = g.flatMap(j => Array.from({ length: j.extra }, (_, k) => j.last.map(x => ({ ...x, ref: rcRef(row + k + 1, refRC(x.ref).c), i: j.maxI + k + 1 }) as MapSlot)).flat());
    slots = [...moved, ...fresh];
    if (notes) warnings.push((g.length === 1 ? 'Η λίστα ' + names + ' πήρε' : 'Οι λίστες ' + names + ' πήραν') + ' ' + (n === 1 ? '1 νέα γραμμή' : n + ' νέες γραμμές') + '. ' + (notes === 1 ? '1 τύπος του φύλλου διαβάζει' : notes + ' τύποι του φύλλου διαβάζουν') + ' την τελευταία γραμμή και έμειν' + (notes === 1 ? 'ε' : 'αν') + ' όπως ήταν: δες το αποτέλεσμα στο Excel');
  }
  return { map: { ...m, slots }, warnings };
}
