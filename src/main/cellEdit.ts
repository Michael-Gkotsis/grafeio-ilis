// Αλλαγές γραμμών ενός εντύπου άλλης μονάδας που έχει χάρτη (shared/cellMap.ts RowOp, βήμα 2γ του «Χάρτη προτύπου»): γραμμές που φεύγουν (υπηρεσία του εντύπου
// που η μονάδα δεν έχει) και αντίγραφα γραμμών (νέα υπηρεσία, νέα λίστα κατάστασης, περισσότερες γραμμές σε μια λίστα). Γίνονται στο βιβλίο που είναι στη μνήμη,
// με τη σειρά που τις έκανε ο χρήστης, ΠΡΙΝ γραφτούν τα κελιά του χάρτη· το αρχείο της μονάδας στον δίσκο δεν αλλάζει ποτέ.
// Το ίδιο τρέχει στην εξαγωγή, στη δοκιμή και στην εικόνα της οθόνης «Χάρτης…», ώστε τα κελιά του χάρτη να δείχνουν πάντα τις ίδιες γραμμές.
// Ό,τι δεν γίνεται με ασφάλεια σταματά με μήνυμα (RowOpError) και τίποτα δεν γράφεται: γραμμή με τύπο δεν σβήνεται, και σε φύλλο με πίνακα ή σχόλια του Excel δεν σβήνεται καμία γραμμή.
import { Workbook, colName, type Sheet } from './xlsx';
import { growLines } from './cellGrow';
import type { RowOp } from '../shared/cellMap';
import { refAfter } from '../shared/cellMapEdit';

export class RowOpError extends Error { constructor(m: string) { super(m); this.name = 'RowOpError'; } }
const rowsOf = (r: number, n: number) => (n === 1 ? 'Η γραμμή ' + r : 'Οι γραμμές ' + r + '–' + (r + n - 1));

// Οι γραμμές r…r+n-1 φεύγουν, από κάτω προς τα πάνω. Ενωμένο κελί που ξεκινά μέσα τους και συνεχίζει πιο κάτω κρατά το κείμενό του (πηγαίνει στην επόμενη γραμμή).
function delRows(ws: Sheet, wb: Workbook, op: RowOp & { t: 'del' }): void {
  const last = op.r + op.n - 1;
  if (last > ws.lastRow()) throw new RowOpError(rowsOf(op.r, op.n) + ' δεν υπάρχ' + (op.n === 1 ? 'ει' : 'ουν') + ' στο φύλλο.');
  for (let r = op.r; r <= last; r++) if (ws.rowHasFormula(r)) throw new RowOpError('Η γραμμή ' + r + ' έχει τύπο: η εφαρμογή δεν σβήνει γραμμή με τύπο.');
  for (const m of ws.merges()) {
    if (m.r1 < op.r || m.r1 > last || m.r2 <= last) continue;
    const from = colName(m.c1) + m.r1; const raw = ws.raw(from); if (raw) ws.setRaw(colName(m.c1) + (last + 1), { t: raw.t, inner: raw.inner });
  }
  for (let r = last; r >= op.r; r--) if (!ws.deleteRow(r, wb, true)) throw new RowOpError('Το φύλλο έχει πίνακες ή σχόλια του Excel: η εφαρμογή δεν σβήνει γραμμές του.');
}
// Αντίγραφο των γραμμών r…r+n-1 κάτω από τη γραμμή to: ύψος και μορφή κάθε κελιού, ενώσεις που είναι ολόκληρες μέσα στις γραμμές, κείμενα και αριθμοί.
// Κελί με τύπο αντιγράφεται άδειο (ο τύπος μετρά τη δική του γραμμή). Ένωση που περνά από τη γραμμή to μεγαλώνει (insertRows). Το ίδιο και όταν το αντίγραφο
// μπαίνει ακριβώς κάτω από τις γραμμές του και αυτές είναι το τέλος μιας ένωσης που ξεκινά πιο πάνω (η λέξη μιας λίστας): έτσι η λίστα παίρνει κι άλλες γραμμές.
function copyRows(ws: Sheet, wb: Workbook, op: RowOp & { t: 'copy' }): void {
  const { r, n, to } = op; const last = ws.lastRow();
  if (r + n - 1 > last) throw new RowOpError(rowsOf(r, n) + ' δεν υπάρχ' + (n === 1 ? 'ει' : 'ουν') + ' στο φύλλο.');
  if (to > last) throw new RowOpError('Η γραμμή ' + to + ' δεν υπάρχει στο φύλλο.');
  const inside = ws.merges().filter(m => m.r1 >= r && m.r2 <= r + n - 1);
  const grow = to === r + n - 1 ? ws.merges().filter(m => m.r1 < r && m.r2 === to) : [];
  const cells = [...ws.cells()].filter(c => c.r >= r && c.r < r + n && c.inner && !c.inner.includes('<f')).map(c => ({ r: c.r, c: c.c, t: c.t, inner: c.inner }));
  ws.insertRows(to, n, r, wb);
  const now = (row: number) => (row > to ? row + n : row);          // πού είναι τώρα μια γραμμή που αντιγράφεται
  const dst = (row: number) => to + 1 + (row - r);                 // η νέα της γραμμή
  for (let i = 0; i < n; i++) {
    ws.copyLook(now(r + i), dst(r + i));
    for (const m of ws.merges().filter(x => x.r1 === dst(r + i) && x.r2 === dst(r + i))) ws.removeMerge(m);   // όσες έφερε το insertRows από την πρώτη γραμμή
  }
  for (const m of grow) { ws.removeMerge(m); ws.addMerge(colName(m.c1) + m.r1 + ':' + colName(m.c2) + (m.r2 + n)); }
  for (const m of inside) ws.addMerge(colName(m.c1) + dst(m.r1) + ':' + colName(m.c2) + dst(m.r2));
  for (const c of cells) ws.setRaw(colName(c.c) + dst(c.r), { t: c.t, inner: c.inner });
}
/**
 * Εκτελεί τις αλλαγές γραμμών ενός χάρτη στο φύλλο του, με τη σειρά. «Νέα γραμμή» και «νέα στήλη» της ΗΚΑΙ (βήμα 4β): cellGrow.ts.
 * @returns κελιά με τύπο που ο χρήστης πρέπει να δει (η εφαρμογή δεν τους άλλαξε, ή δεν είναι βέβαιο ότι μετρούν σωστά τη νέα γραμμή / στήλη), όπως είναι μετά από όλες τις αλλαγές
 * @throws RowOpError όταν μια αλλαγή δεν γίνεται με ασφάλεια (το βιβλίο τότε δεν πρέπει να αποθηκευτεί)
 */
export async function applyRowOps(wb: Workbook, sheet: string, ops: RowOp[] | undefined): Promise<string[]> {
  if (!ops?.length) return [];
  let ws: Sheet; try { ws = await wb.sheet(sheet); } catch { throw new RowOpError('Το αρχείο δεν έχει φύλλο «' + sheet + '».'); }
  let notes: string[] = [];
  for (const op of ops) {
    notes = notes.map(ref => refAfter(op, ref)).filter((x): x is string => !!x);
    if (op.t === 'del') delRows(ws, wb, op); else if (op.t === 'copy') copyRows(ws, wb, op);
    else { try { notes.push(...growLines(ws, wb, op)); } catch (e) { throw new RowOpError(e instanceof Error ? e.message : String(e)); } }
  }
  return [...new Set(notes)];
}
// Το αρχείο με τις αλλαγές γραμμών (για την εικόνα και τα κείμενα της οθόνης «Χάρτης…»)· το tpl δεν αλλάζει
export async function rowOpsRun(tpl: Buffer, sheet: string, ops: RowOp[]): Promise<{ buf: Buffer; notes: string[] }> {
  if (!ops.length) return { buf: tpl, notes: [] };
  const wb = await Workbook.open(tpl); const notes = await applyRowOps(wb, sheet, ops); return { buf: await wb.save(), notes };
}
export const rowOpsBuffer = async (tpl: Buffer, sheet: string, ops: RowOp[]): Promise<Buffer> => (await rowOpsRun(tpl, sheet, ops)).buf;
