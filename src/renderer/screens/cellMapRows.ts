// Οι γραμμές του εντύπου στην οθόνη «Χάρτης…» (βήμα 2γ του «Χάρτη προτύπου», shared/cellMap.ts RowOp): ο χρήστης αντιγράφει γραμμές (νέα υπηρεσία, νέα λίστα
// κατάστασης, περισσότερες γραμμές σε μια λίστα) ή σβήνει γραμμές (υπηρεσία του εντύπου που η μονάδα δεν έχει). Οι αλλαγές γίνονται στο αρχείο που βγάζει η
// εφαρμογή· το αρχείο της μονάδας δεν αλλάζει. Εδώ μόνο εμφάνιση: το παράθυρο (cellMap.ts) ζητά τη νέα εικόνα από το main και μετακινεί τα κελιά του πρόχειρου.
//   RowsBox  = κάτω από το «Τι γράφει εδώ η εφαρμογή;»: «Αντίγραψε», «Σβήσε» και, όταν υπάρχει αντίγραφο, «Βάλ' το κάτω από τη γραμμή…»
//   RowsNote = πόσες γραμμές έφυγαν και μπήκαν ως τώρα, με «Αναίρεση» της τελευταίας αλλαγής και «Αποθήκευση αντιγράφου ως…» (βήμα 4β, cellMapGrow.ts)
import { html, Alert, Button } from '../ui';
import { MAX_OPS, MAX_OP_ROWS, type RowOp } from '../../shared/cellMap';
import { opsCount, rowsText, selRows } from '../../shared/cellMapEdit';
import { CopyBtn } from './cellMapGrow';

export interface RowsProps {
  ops: RowOp[];                               // οι αλλαγές του πρόχειρου ως τώρα
  clip: { r: number; n: number } | null;      // οι γραμμές που περιμένουν να μπουν ως αντίγραφο
  busy: boolean;                              // το main φτιάχνει τη νέα εικόνα
  onClip(x: { r: number; n: number } | null): void; onOp(op: RowOp): void; onUndo(): void;
  onCopy?(): void;                            // «Αποθήκευση αντιγράφου ως…»: το έντυπο με τις αλλαγές γραμμών σε νέο αρχείο
}
const many = (n: number, one: string, more: string) => (n === 1 ? '1 ' + one : n + ' ' + more);
export const opsText = (ops: RowOp[]): string => { const c = opsCount(ops); return [c.del ? 'έφυγαν ' + many(c.del, 'γραμμή', 'γραμμές') : '', c.add ? 'μπήκαν ' + many(c.add, 'γραμμή', 'γραμμές') : ''].filter(Boolean).join(', '); };

// outs: αρχείο Εξοδούχων (δεν έχει υπηρεσίες: άλλο κείμενο βοήθειας)
export function RowsBox({ refs, rows, outs }: { refs: string[]; rows: RowsProps; outs?: boolean }) {
  const cur = selRows(refs); if (!cur) return null;
  const to = cur.r + cur.n - 1; const clip = rows.clip;
  const full = rows.ops.length >= MAX_OPS ? 'Το έντυπο έχει ήδη ' + MAX_OPS + ' αλλαγές γραμμών' : cur.n > MAX_OP_ROWS ? 'Ως ' + MAX_OP_ROWS + ' γραμμές τη φορά' : '';
  const inside = !!clip && to >= clip.r && to < clip.r + clip.n - 1;
  return html`<div className="cmap__rows">
    <h3 className="cmap__h">Γραμμές του εντύπου</h3>
    <p className="tm__help">${outs ? 'Νέα λίστα: αντίγραψε τις γραμμές μιας που μοιάζει και βάλε το αντίγραφο όπου θέλεις. Λίστα που δεν έχεις: σβήσε τις γραμμές της.' : 'Νέα υπηρεσία ή νέα λίστα: αντίγραψε τις γραμμές μιας που μοιάζει και βάλε το αντίγραφο όπου θέλεις. Υπηρεσία που δεν έχεις: σβήσε τις γραμμές της.'} Αλλάζει μόνο το αρχείο που βγάζει η εφαρμογή, όχι το δικό σου.</p>
    <div className="cmap__acts">
      <${Button} size="sm" variant="outline" disabled=${rows.busy || !!full} why=${full || (rows.busy ? 'Αλλάζει το έντυπο…' : undefined)} onClick=${() => rows.onClip(cur)}>Αντίγραψε ${rowsText(cur)}<//>
      <${Button} size="sm" variant="outline" disabled=${rows.busy || !!full} why=${full || (rows.busy ? 'Αλλάζει το έντυπο…' : undefined)} onClick=${() => rows.onOp({ t: 'del', r: cur.r, n: cur.n })}>Σβήσε ${rowsText(cur)}<//>
    </div>
    ${clip && html`<${Alert} tone="warn"><span>Αντίγραφο: ${rowsText(clip, 'η γραμμή ', 'οι γραμμές ')}. Πάτα ένα κελί στη γραμμή κάτω από την οποία θα μπει.</span>
      <${Button} size="sm" disabled=${rows.busy || inside || !!full} why=${inside ? 'Το αντίγραφο δεν μπαίνει ανάμεσα στις γραμμές του' : full || (rows.busy ? 'Αλλάζει το έντυπο…' : undefined)} onClick=${() => rows.onOp({ t: 'copy', r: clip.r, n: clip.n, to })}>Βάλ' το κάτω από τη γραμμή ${to}<//>
      <${Button} size="sm" variant="ghost" onClick=${() => rows.onClip(null)}>Άκυρο<//><//>`}
    ${rows.busy && html`<span className="realpv__busy" role="status">Αλλάζει το έντυπο…</span>`}
  </div>`;
}
export function RowsNote({ rows }: { rows: RowsProps }) {
  if (!rows.ops.length) return null;
  return html`<div className="cmap__rows">
    <h3 className="cmap__h">Γραμμές του εντύπου</h3>
    <p className="cmap__rowsum">Στο αρχείο που βγάζει η εφαρμογή ${opsText(rows.ops)}. Το δικό σου αρχείο δεν αλλάζει.</p>
    <div className="cmap__acts"><${Button} size="sm" variant="outline" disabled=${rows.busy} why="Αλλάζει το έντυπο…" data-tip="Οι γραμμές γυρίζουν όπως ήταν πριν από την τελευταία αλλαγή" onClick=${rows.onUndo}>Αναίρεση τελευταίας αλλαγής γραμμών<//>
      ${rows.onCopy && html`<${CopyBtn} busy=${rows.busy} onCopy=${rows.onCopy}/>`}
      ${rows.busy && html`<span className="realpv__busy" role="status">Αλλάζει το έντυπο…</span>`}</div>
  </div>`;
}
