// Λίστες ονομάτων και άλλα φύλλα στην οθόνη «Χάρτης…» (βήμα 5 του «Χάρτη προτύπου», shared/cellMapLists.ts). Μόνο εμφάνιση: το πρόχειρο το κρατά το παράθυρο.
//   ListForm   = «Άτομο λίστας» στο πλαίσιο ενός κελιού: ποια λίστα (εξοδούχοι, παραμένοντες, μια κατάσταση, ένας θάλαμος) και ποια στήλη της γράφει το κελί
//   ListsNote  = στη σύνοψη: οι λίστες του χάρτη (σε όλα τα φύλλα) και τι γίνεται όταν τα άτομα της μέρας είναι περισσότερα από τις γραμμές:
//                το λέει η εξαγωγή, ή μπαίνουν νέες γραμμές στο αρχείο που βγάζει η εφαρμογή (CellMap.grow, main/cellListGrow.ts)
//   SideSelect = «Άλλο φύλλο του αρχείου»: η οθόνη δείχνει άλλο φύλλο του ίδιου αρχείου (π.χ. «ΘΑΛΑΜΟΣ 2») και τα κελιά του μπαίνουν στον ίδιο χάρτη
//   SideNote   = η γραμμή που λέει ποιο φύλλο φαίνεται
import { useState } from 'react';
import { html, Alert, Button } from '../ui';
import { Select } from '../select';
import { LIST_PARTS, type ListPart, type MapSlot } from '../../shared/cellMap';
import { PART_LABEL, listSlots, listSums, sideCount } from '../../shared/cellMapEdit';
import { listLabel, type listGroups } from '../../shared/cellMapLists';
import { STATE_TARGETS } from '../../shared/unitLists';
type P = any;

export type ListGroups = ReturnType<typeof listGroups>;
// η στήλη με λίγα γράμματα, για τα κελιά της εικόνας και τη σύνοψη
export const PART_SHORT: Record<ListPart, string> = { who: 'βαθμός και όνομα', name: 'ονοματεπώνυμο', last: 'επώνυμο', first: 'όνομα', rank: 'βαθμός', aa: 'α/α', spec: 'Ο/Σ', father: 'πατρώνυμο', room: 'θάλαμος', phone: 'τηλέφωνο', asm: 'ΑΣΜ', si: 'Σ.Ι.', sub: 'ίλη / λόχος', from: 'από', to: 'έως', note: 'παρατηρήσεις' };
// «από» και «έως» έχουν μόνο οι καταστάσεις (οι μέρες της κατάστασης)
const partsOf = (state: string): readonly ListPart[] => (state.startsWith('st:') ? LIST_PARTS : LIST_PARTS.filter(p => p !== 'from' && p !== 'to'));

// slots: τα κελιά του πρόχειρου όπως τα βλέπει το φύλλο που φαίνεται· first: τι έχει ήδη το πρώτο κελί της επιλογής
// dflt: η λίστα που προτείνεται όταν ο χάρτης δεν έχει ακόμα καμία (αρχείο Εξοδούχων: οι εξοδούχοι)
export function ListForm({ slots, refs, first, groups, apply, dflt }: { slots: MapSlot[]; refs: string[]; first?: MapSlot; groups: ListGroups; apply(add: MapSlot[]): void; dflt?: string }) {
  // πρώτη επιλογή: η λίστα που έχει ήδη το κελί, αλλιώς η λίστα που έβαλε τελευταία ο χρήστης (συνήθως βάζει την επόμενη στήλη της)
  const last = [...slots].reverse().find(x => x.t === 'list');
  const [state, setState] = useState<string>(first?.t === 'list' ? first.state : last?.t === 'list' ? last.state : dflt || STATE_TARGETS[0].value);
  const [part, setPart] = useState<ListPart>(first?.t === 'list' ? first.part : 'name');
  const gs = groups.filter(g => g.items.length); const known = gs.some(g => g.items.some(t => t.value === state)); const parts = partsOf(state);
  const pick = (v: string) => { setState(v); if (!partsOf(v).includes(part)) setPart('name'); };
  return html`<div className="cmap__form">
    <div className="field"><label className="field__label" htmlFor="cm-st">Λίστα</label>
      <${Select} id="cm-st" className="ui-input" value=${state} onChange=${(e: P) => pick(e.target.value)}>
        ${!known && html`<option value=${state}>${listLabel(state)}</option>`}
        ${gs.map(g => html`<optgroup key=${g.label} label=${g.label}>${g.items.map(t => html`<option key=${t.value} value=${t.value}>${t.label}</option>`)}</optgroup>`)}<//></div>
    <div className="field"><label className="field__label" htmlFor="cm-part2">Τι γράφει από το άτομο</label>
      <${Select} id="cm-part2" className="ui-input" value=${part} onChange=${(e: P) => setPart(e.target.value)}>${parts.map(p => html`<option key=${p} value=${p}>${PART_LABEL[p]}</option>`)}<//></div>
    <p className="tm__help">Όσοι είναι σε αυτή τη λίστα τη μέρα του εντύπου μπαίνουν με τη σειρά, ένας σε κάθε κελί από πάνω προς τα κάτω. Για άλλη στήλη της ίδιας λίστας (βαθμός, θάλαμος, παρατηρήσεις…) διάλεξε τα κελιά της στις ίδιες γραμμές και βάλε τα με τον ίδιο τρόπο.</p>
    <${Button} onClick=${() => apply(listSlots(slots, refs, state, part))}>Βάλε ${refs.length === 1 ? 'στο κελί' : 'στα ' + refs.length + ' κελιά'}<//>
  </div>`;
}

// grow: οι λίστες που παίρνουν νέες γραμμές· setGrow(λίστα, ναι/όχι)
export function ListsNote({ slots, grow, setGrow }: { slots: MapSlot[]; grow: string[]; setGrow(state: string, on: boolean): void }) {
  const sums = listSums(slots); if (!sums.length) return null;
  return html`<div><h3 className="cmap__h">Λίστες ονομάτων</h3>
    <ul className="cmap__miss">${sums.map(v => html`<li key=${v.state}><span><b>${v.label}</b>: ${v.rows === 1 ? '1 γραμμή' : v.rows + ' γραμμές'}<small className="muted"> ${v.parts.map(p => PART_SHORT[p]).join(', ')}</small></span>
      <${Select} className="ui-input" aria-label=${'Όταν τα άτομα της λίστας «' + v.label + '» είναι περισσότερα από τις γραμμές της'} value=${grow.includes(v.state) ? 'grow' : 'say'} onChange=${(e: P) => setGrow(v.state, e.target.value === 'grow')}>
        <option value="say">Περισσότερα άτομα από γραμμές: πες το μου</option><option value="grow">Περισσότερα άτομα από γραμμές: βάλε νέες γραμμές</option><//></li>`)}</ul>
    ${grow.some(k => sums.some(v => v.state === k)) && html`<p className="tm__help">Νέες γραμμές: όταν τη μέρα του εντύπου τα άτομα είναι περισσότερα, η εφαρμογή βάζει στο αρχείο που βγάζει νέες γραμμές κάτω από την τελευταία γραμμή της λίστας, ίδιες με αυτήν. Το αρχείο σου δεν αλλάζει. Δες το αποτέλεσμα στην καρτέλα «Έλεγχος».</p>`}
  </div>`;
}

// sheets: όλα τα φύλλα του αρχείου· main: το φύλλο του χάρτη· value: το άλλο φύλλο που φαίνεται ('' = το φύλλο του χάρτη)
export function SideSelect({ sheets, main, value, slots, busy, onChange }: { sheets: string[]; main: string; value: string; slots: MapSlot[]; busy?: boolean; onChange(sheet: string): void }) {
  const others = sheets.filter(n => n !== main); if (!others.length) return null; const n = sideCount(slots);
  return html`<div className="field" style=${{ maxWidth: '320px' }}><label className="field__label" htmlFor="cm-side">Άλλο φύλλο του αρχείου</label>
    <${Select} id="cm-side" className="ui-input" value=${value} disabled=${!!busy} onChange=${(e: P) => onChange(e.target.value)}>
      <option value="">Κανένα: δείξε το φύλλο του χάρτη</option>${others.map(x => html`<option key=${x} value=${x}>${x + (n[x] ? ' · ' + (n[x] === 1 ? '1 κελί' : n[x] + ' κελιά') : '')}</option>`)}<//></div>`;
}
// Αρχείο Εξοδούχων: ο χάρτης δεν έχει ακόμα λίστα εξοδούχων ή παραμενόντων (η οθόνη το λέει, δεν το απαιτεί: μια μονάδα μπορεί να μη γράφει παραμένοντες)
export function OutsHint({ slots, others }: { slots: MapSlot[]; others: boolean }) {
  const has = (k: string) => slots.some(x => x.t === 'list' && x.state === k); const miss = [!has('out:OUT') && 'εξοδούχων', !has('out:STAY') && 'παραμενόντων'].filter(Boolean) as string[];
  if (!miss.length) return null;
  return html`<${Alert} tone=${has('out:OUT') ? 'info' : 'warn'}><span>Ο χάρτης δεν έχει λίστα ${miss.join(' ούτε ')}. Διάλεξε τα κελιά της στην εικόνα και πάτα «Άτομο λίστας».${others ? ' Αν είναι σε άλλο φύλλο, διάλεξέ το στο «Άλλο φύλλο του αρχείου».' : ''}</span><//>`;
}
export function SideNote({ sheet, main }: { sheet: string; main: string }) {
  return html`<${Alert} tone="info"><span>Βλέπεις το φύλλο <b>«${sheet}»</b> του ίδιου αρχείου. Τα κελιά που λες εδώ μπαίνουν στον ίδιο χάρτη με το φύλλο «${main}» και γράφονται στην ίδια εξαγωγή. Οι «Γραμμές του εντύπου» αλλάζουν μόνο στο φύλλο «${main}».</span><//>`;
}
