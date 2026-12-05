// «Πρόσθεσε στο έντυπο…» στην οθόνη «Χάρτης…» της ΗΚΑΙ (βήμα 4β του «Χάρτη προτύπου», shared/cellMap.ts RowOp «row» / «col»): βαθμός ή κατάσταση που το έντυπο
// της μονάδας δεν έχει. Ο χρήστης πατά την ετικέτα μιας γραμμής ή στήλης που μοιάζει, γράφει τον τίτλο της νέας και η εφαρμογή βάζει τη νέα δίπλα της με την ίδια
// μορφή και τους ίδιους τύπους· τα σύνολα του εντύπου τη μετρούν (main/cellGrow.ts). Αλλάζει μόνο το αρχείο που βγάζει η εφαρμογή· το αρχείο της μονάδας ποτέ.
// Εδώ μόνο εμφάνιση: το παράθυρο (cellMapHk.ts) ζητά τη νέα εικόνα από το main και μετακινεί το πρόχειρο.
//   GrowBox  = κάτω από το πλαίσιο μιας ετικέτας: τίτλος, «Νέα γραμμή κάτω από…», «Νέα στήλη δεξιά από…»
//   GrowNote = στη σύνοψη: τι μπήκε ως τώρα, τύποι που ο χρήστης πρέπει να δει, «Αναίρεση τελευταίας αλλαγής», «Αποθήκευση αντιγράφου ως…»
//   CopyBtn  = «Αποθήκευση αντιγράφου ως…» (και στις «Γραμμές του εντύπου» των Υπηρεσιών, cellMapRows.ts)
import { useState } from 'react';
import { html, Alert, Button } from '../ui';
import { MAX_GROW, MAX_OPS, MAX_PUT_TEXT, type RowOp } from '../../shared/cellMap';
import { opsCols, opsCount, rcRef, refRC } from '../../shared/cellMapEdit';
type P = any;

export interface GrowProps {
  ops: RowOp[];        // οι αλλαγές του πρόχειρου ως τώρα
  notes: string[];     // κελιά με τύπο που ο χρήστης πρέπει να δει (main/cellGrow.ts)
  busy: boolean;       // το main φτιάχνει τη νέα εικόνα
  onGrow(op: RowOp, pick: string): void;   // pick: το κελί του τίτλου της νέας γραμμής / στήλης (η οθόνη το ανοίγει για να πει ο χρήστης τι μετρά)
  onUndo(): void; onCopy(): void; onShow(refs: string[]): void;
}
const many = (n: number, one: string, more: string) => (n === 1 ? '1 ' + one : n + ' ' + more);
const colLetter = (c: number) => rcRef(1, c).replace(/\d+$/, '');
/** «μπήκαν 2 γραμμές και 1 στήλη» / «έφυγε 1 γραμμή, μπήκαν 2 γραμμές» */
export function growText(ops: RowOp[]): string {
  const c = opsCount(ops); const cols = opsCols(ops); const add = [c.add ? many(c.add, 'γραμμή', 'γραμμές') : '', cols ? many(cols, 'στήλη', 'στήλες') : ''].filter(Boolean).join(' και ');
  return [c.del ? (c.del === 1 ? 'έφυγε 1 γραμμή' : 'έφυγαν ' + c.del + ' γραμμές') : '', add ? (c.add + cols === 1 ? 'μπήκε ' : 'μπήκαν ') + add : ''].filter(Boolean).join(', ');
}
/** Η «νέα γραμμή» και η «νέα στήλη» δίπλα στην ετικέτα refCell· span = [γραμμές, στήλες] που πιάνει η ετικέτα όταν είναι ενωμένο κελί. */
export function growOps(refCell: string, span: [number, number] | undefined, title: string): { row: RowOp; col: RowOp; rowPick: string; colPick: string } {
  const a = refRC(refCell); const [h, w] = span || [1, 1]; const rowPick = rcRef(a.r + h, a.c), colPick = rcRef(a.r, a.c + w); const t = title.trim();
  return { row: { t: 'row', r: a.r, n: h, ...(t ? { put: [[rowPick, t]] } : {}) }, col: { t: 'col', c: a.c, n: w, ...(t ? { put: [[colPick, t]] } : {}) }, rowPick, colPick };
}
export function CopyBtn({ busy, onCopy }: { busy: boolean; onCopy(): void }) {
  return html`<${Button} size="sm" variant="outline" disabled=${busy} why="Αλλάζει το έντυπο…" data-tip="Το έντυπό σου με τις αλλαγές αυτές σε νέο αρχείο Excel. Το δικό σου αρχείο δεν αλλάζει." onClick=${onCopy}>Αποθήκευση αντιγράφου ως…<//>`;
}
export function GrowBox({ refCell, span, grow }: { refCell: string; span?: [number, number]; grow: GrowProps }) {
  const [title, setTitle] = useState(''); const a = refRC(refCell); const [h, w] = span || [1, 1]; const x = growOps(refCell, span, title);
  const why = grow.busy ? 'Αλλάζει το έντυπο…' : grow.ops.length >= MAX_OPS ? 'Το έντυπο έχει ήδη ' + MAX_OPS + ' αλλαγές' : !title.trim() ? 'Γράψε πρώτα τον τίτλο' : '';
  const tall = h > MAX_GROW ? 'Η ετικέτα πιάνει πάνω από ' + MAX_GROW + ' γραμμές' : '', wide = w > MAX_GROW ? 'Η ετικέτα πιάνει πάνω από ' + MAX_GROW + ' στήλες' : '';
  return html`<div className="cmap__rows">
    <h3 className="cmap__h">Πρόσθεσε στο έντυπο</h3>
    <p className="tm__help">Βαθμός ή κατάσταση που το έντυπο δεν έχει: η εφαρμογή βάζει μια νέα γραμμή ή στήλη δίπλα σε αυτή την ετικέτα, με την ίδια μορφή. Τα σύνολα του εντύπου τη μετρούν. Αλλάζει μόνο το αρχείο που βγάζει η εφαρμογή, όχι το δικό σου.</p>
    <div className="field"><label className="field__label" htmlFor="hm-grow">Τίτλος της νέας γραμμής ή στήλης</label><input id="hm-grow" className="ui-input" maxLength=${MAX_PUT_TEXT} value=${title} onChange=${(e: P) => setTitle(e.target.value)}/></div>
    <div className="cmap__acts">
      <${Button} size="sm" variant="outline" disabled=${!!(tall || why)} why=${tall || why || undefined} onClick=${() => grow.onGrow(x.row, x.rowPick)}>Νέα γραμμή κάτω από ${h === 1 ? 'τη γραμμή ' + a.r : 'τις γραμμές ' + a.r + '–' + (a.r + h - 1)}<//>
      <${Button} size="sm" variant="outline" disabled=${!!(wide || why)} why=${wide || why || undefined} onClick=${() => grow.onGrow(x.col, x.colPick)}>Νέα στήλη δεξιά από ${w === 1 ? 'τη στήλη ' + colLetter(a.c) : 'τις στήλες ' + colLetter(a.c) + '–' + colLetter(a.c + w - 1)}<//>
    </div>
    ${grow.busy && html`<span className="realpv__busy" role="status">Αλλάζει το έντυπο…</span>`}
  </div>`;
}
export function GrowNote({ grow }: { grow: GrowProps }) {
  if (!grow.ops.length) return null; const n = grow.notes;
  return html`<div className="cmap__rows">
    <h3 className="cmap__h">Αλλαγές στο έντυπο</h3>
    <p className="cmap__rowsum">Στο αρχείο που βγάζει η εφαρμογή ${growText(grow.ops)}. Το δικό σου αρχείο δεν αλλάζει.</p>
    ${n.length > 0 && html`<${Alert} tone="warn"><span>${n.length === 1 ? 'Ο τύπος στο κελί ' + n[0] + ' διαβάζει' : 'Οι τύποι στα κελιά ' + n.slice(0, 8).join(', ') + (n.length > 8 ? '…' : '') + ' διαβάζουν'} γραμμή ή στήλη που πήρε νέα δίπλα της, με τρόπο που η εφαρμογή δεν αλλάζει. Δες στο Excel αν ${n.length === 1 ? 'μετρά' : 'μετρούν'} σωστά τη νέα.</span><${Button} size="sm" variant="outline" onClick=${() => grow.onShow(n)}>Δείξε ${n.length === 1 ? 'το' : 'τα'}<//><//>`}
    <div className="cmap__acts">
      <${Button} size="sm" variant="outline" disabled=${grow.busy} why="Αλλάζει το έντυπο…" data-tip="Το έντυπο γυρίζει όπως ήταν πριν από την τελευταία αλλαγή" onClick=${grow.onUndo}>Αναίρεση τελευταίας αλλαγής<//>
      <${CopyBtn} busy=${grow.busy} onCopy=${grow.onCopy}/>
      ${grow.busy && html`<span className="realpv__busy" role="status">Αλλάζει το έντυπο…</span>`}
    </div>
  </div>`;
}
