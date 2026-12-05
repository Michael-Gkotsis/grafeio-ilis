// «Το αρχείο άλλαξε» στην οθόνη «Χάρτης…» (βήμα 4α του «Χάρτη προτύπου», shared/cellMapMove.ts): το αρχείο της μονάδας δεν είναι πια αυτό που είχε τον χάρτη.
// Η εφαρμογή βρήκε ξανά τα κελιά του χάρτη στο νέο αρχείο (το main, cellMapModel.ts carry) και εδώ ο χρήστης βλέπει τι έγινε: πόσα κελιά έμειναν στη θέση τους,
// πόσα βρέθηκαν σε άλλη θέση («Δείξε τα», «Σωστό»), ποια δεν βρέθηκαν, ποιες γραμμές και στήλες είναι νέες. Ώσπου να πατήσει «Αποθήκευση και χρήση», το έντυπο
// βγαίνει όπως ήταν πριν από την αλλαγή (από το αντίγραφο που κρατά η εφαρμογή).
//   MovedBox  = το πλαίσιο πάνω από τη σύνοψη των δύο οθονών (υπηρεσίες cellMap.ts, ΗΚΑΙ cellMapHk.ts)· μόνο εμφάνιση
//   useMoved  = η κατάστασή του μέσα στο παράθυρο: τι βρέθηκε (μένει και όταν αλλάζουν οι γραμμές του εντύπου), «Σωστό», ποια κελιά δείχνει, ποια εικόνα φαίνεται
//   movedWhy  = γιατί δεν ανοίγει η «Αποθήκευση και χρήση» όσο ο χρήστης δεν έχει δει τα κελιά που άλλαξαν θέση
import { useState } from 'react';
import { html, Alert, Button, Segmented } from '../ui';
import { refRC, rcRef, shiftSlots, sortRefs, type MapMoved } from '../../shared/cellMapEdit';
import type { MapSlot, RowOp } from '../../shared/cellMap';
import type { MapScreen } from '../../shared/api';

export interface MovedProps {
  moved: MapMoved;
  pvWas?: MapScreen['pv'];           // το έντυπο όπως έβγαινε πριν από την αλλαγή (χωρίς αυτό δεν υπάρχει η επιλογή «Όπως ήταν»)
  texts: Record<string, string>;     // τα κείμενα του νέου φύλλου (για το «Δείξε τες» των νέων γραμμών και στηλών)
  sheet: string;                     // το φύλλο που δείχνει η οθόνη
  ok: boolean;                       // ο χρήστης πάτησε «Σωστό» για τα κελιά σε άλλη θέση
  was: boolean;                      // η εικόνα δείχνει το έντυπο όπως ήταν
  look: string[];                    // κελιά που δείχνει η εικόνα με πλαίσιο (δεν είναι επιλογή)
  onOk(): void; onLook(refs: string[]): void; onWas(on: boolean): void;
  onSheet(): void;                   // «Μετάφερε τον χάρτη σε αυτό το φύλλο»
}
export const MOVED_WHY = 'Δες τα κελιά που βρέθηκαν σε άλλη θέση και πάτα «Σωστό»';
export const movedWhy = (m?: MovedProps | null): string => (m && !m.ok && !m.moved.seen && !m.moved.gone && m.moved.moved.length ? MOVED_WHY : '');
// τι λέει η «Αποθήκευση για αργότερα» όταν το αρχείο άλλαξε: το έντυπο δεν σταματά, βγαίνει από το αντίγραφο
export const MOVED_LATER = 'Ο χάρτης μένει μισός. Ώσπου να τον τελειώσεις, το έντυπο βγαίνει όπως ήταν πριν από την αλλαγή του αρχείου.';
export const MOVED_LATER_DONE = 'Αποθηκεύτηκε για αργότερα. Ώσπου να τελειώσει ο χάρτης, το έντυπο βγαίνει όπως ήταν πριν από την αλλαγή του αρχείου.';
// τα πράσινα κελιά της εικόνας «Όπως ήταν»: εκεί έγραφε η εφαρμογή
export const wasMarks = (m: MapMoved): Record<string, 'ok'> => Object.fromEntries(m.was.map((a): [string, 'ok'] => [a, 'ok']));
// τα κελιά με κείμενο στις νέες ή αλλαγμένες γραμμές και στήλες
export function newCells(m: MapMoved, texts: Record<string, string>): string[] {
  const rows = new Set(m.rows), cols = new Set(m.cols);
  return sortRefs(Object.keys(texts).filter(a => { const x = refRC(a); return rows.has(x.r) || cols.has(rcRef(1, x.c).replace(/\d+$/, '')); }));
}
const cellsN = (n: number) => (n === 1 ? '1 κελί' : n + ' κελιά');
const SHOWN = 6;
// «στη γραμμή 7», «στις γραμμές 7, 8»· ως 12, μετά «…»
const lines = (l: (number | string)[], one: string, many: string): string => (l.length ? (l.length === 1 ? one : many) + l.slice(0, 12).join(', ') + (l.length > 12 ? '…' : '') : '');

// «Το αρχείο τώρα | Όπως ήταν» πάνω από την εικόνα
export function WasSwitch({ mv }: { mv?: MovedProps }) {
  if (!mv || !mv.pvWas) return null;
  return html`<${Segmented} small=${true} label="Ποια μορφή του εντύπου δείχνει η εικόνα" value=${mv.was ? 'was' : 'now'} onChange=${(v: string) => mv.onWas(v === 'was')} items=${[{ value: 'now', label: 'Το αρχείο τώρα' }, { value: 'was', label: 'Όπως ήταν' }]}/>`;
}

export function MovedBox({ mv }: { mv: MovedProps }) {
  const m = mv.moved;
  if (m.gone) return html`<${Alert} tone="warn"><div className="cmap__moved">
    <b>Το αρχείο άλλαξε</b>
    <span>Το φύλλο «${m.gone}», που είχε ο χάρτης, δεν υπάρχει πια στο αρχείο. Αν το έντυπο είναι τώρα στο φύλλο «${mv.sheet}», πάτα το κουμπί και η εφαρμογή θα ψάξει εδώ τα κελιά του χάρτη. Αλλιώς διάλεξε πρώτα το σωστό φύλλο.</span>
    <span>Ώσπου να αποθηκεύσεις τον χάρτη, το έντυπο βγαίνει όπως ήταν πριν από την αλλαγή.</span>
    <div className="cmap__acts"><${Button} size="sm" onClick=${mv.onSheet}>Μετάφερε τον χάρτη σε αυτό το φύλλο<//></div>
  </div><//>`;
  const fresh = newCells(m, mv.texts); const clean = !m.moved.length && !m.lost.length && !m.heads.length && !m.opsLost;
  return html`<${Alert} tone=${m.lost.length || m.heads.length || m.opsLost ? 'warn' : 'info'}><div className="cmap__moved">
    <b>Το αρχείο άλλαξε</b>
    <span>Η εφαρμογή έψαξε τα κελιά του χάρτη στο νέο αρχείο. Ώσπου να πατήσεις «Αποθήκευση και χρήση», το έντυπο βγαίνει όπως ήταν πριν από την αλλαγή.</span>
    <ul className="cmap__movedlist">
      ${m.same > 0 && html`<li><span>${cellsN(m.same)} στην ίδια θέση${clean ? '. Κανένα κελί δεν χάθηκε.' : '.'}</span></li>`}
      ${m.moved.length > 0 && html`<li><span><b>${cellsN(m.moved.length)} σε άλλη θέση.</b> ${mv.ok || m.seen ? 'Τα είδες.' : 'Δες αν είναι στο σωστό σημείο.'}</span>
        <span className="cmap__acts"><${Button} size="sm" variant="outline" onClick=${() => mv.onLook(m.moved)}>Δείξε τα<//>${!mv.ok && !m.seen && html`<${Button} size="sm" onClick=${mv.onOk}>Σωστό<//>`}</span></li>`}
      ${m.lost.length > 0 && html`<li><span><b>${cellsN(m.lost.length)} δεν ${m.lost.length === 1 ? 'βρέθηκε' : 'βρέθηκαν'}:</b> ${m.lost.slice(0, SHOWN).map(x => x.what + ' (ήταν στο ' + x.ref + ')').join(', ')}${m.lost.length > SHOWN ? ' … και ' + (m.lost.length - SHOWN) + ' ακόμα' : ''}. Πες ξανά πού μπαίνουν.</span></li>`}
      ${m.heads.length > 0 && html`<li><span><b>Επικεφαλίδες που δεν βρέθηκαν:</b> ${m.heads.slice(0, SHOWN).map(x => '«' + x + '»').join(', ')}${m.heads.length > SHOWN ? ' … και ' + (m.heads.length - SHOWN) + ' ακόμα' : ''}. Αν άλλαξαν όνομα, πάτα τη νέα ετικέτα και πες τι σημαίνει.</span></li>`}
      ${m.opsLost > 0 && html`<li><span><b>${m.opsLost === 1 ? '1 αλλαγή γραμμών του χάρτη δεν έγινε' : m.opsLost + ' αλλαγές γραμμών του χάρτη δεν έγιναν'}</b> στο νέο αρχείο. Κάνε ${m.opsLost === 1 ? 'την' : 'τες'} ξανά από τις «Γραμμές του εντύπου».</span></li>`}
      ${fresh.length > 0 && html`<li><span>Νέο ή αλλαγμένο κείμενο ${[lines(m.rows, 'στη γραμμή ', 'στις γραμμές '), lines(m.cols, 'στη στήλη ', 'στις στήλες ')].filter(Boolean).join(' και ')}. Αν η εφαρμογή γράφει κάτι εκεί, πες το.</span>
        <span className="cmap__acts"><${Button} size="sm" variant="outline" onClick=${() => mv.onLook(fresh)}>Δείξε τα<//></span></li>`}
    </ul>
    ${mv.pvWas && html`<span className="tm__help">Για να συγκρίνεις, πάτα «Όπως ήταν» πάνω από την εικόνα.</span>`}
  </div><//>`;
}

// Η κατάσταση του «Το αρχείο άλλαξε» μέσα στο παράθυρο. reset: με κάθε φόρτωμα του αρχείου· shift: τα κελιά που δείχνει ακολουθούν μια αλλαγή γραμμών του πρόχειρου.
export function useMoved() {
  const [mv, setMv] = useState<{ moved: MapMoved; pvWas?: MapScreen['pv'] } | null>(null);
  const [ok, setOk] = useState(false); const [was, setWas] = useState(false); const [look, setLook] = useState<string[]>([]);
  const reset = (m: MapScreen) => { setMv(m.moved ? { moved: m.moved, pvWas: m.pvWas } : null); setOk(false); setWas(false); setLook([]); };
  const shift = (op: RowOp) => {
    setLook([]);
    setMv(x => x && { ...x, moved: { ...x.moved, moved: shiftSlots(x.moved.moved.map((ref): MapSlot => ({ ref, t: 'text', text: '' })), op).map(y => y.ref), rows: [], cols: [] } });
  };
  // props: τι παίρνει το σώμα της οθόνης· onPick = πριν δείξει κελιά ή αλλάξει εικόνα (η οθόνη αδειάζει την επιλογή της)
  const props = (model: MapScreen, onPick: () => void, onSheet: () => void): MovedProps | undefined => (mv ? {
    ...mv, texts: model.texts, sheet: model.sheet, ok, was, look,
    onOk: () => { setOk(true); setLook([]); },
    onLook: refs => { onPick(); setWas(false); setLook(refs); },
    onWas: on => { onPick(); setLook([]); setWas(on); },
    onSheet,
  } : undefined);
  return { on: !!mv, reset, shift, props, clearLook: () => setLook([]) };
}
