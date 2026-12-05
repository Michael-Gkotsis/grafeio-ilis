// Η πίσω σελίδα της ΗΚΑΙ στην οθόνη «Χάρτης…» (βήμα 5γ του «Χάρτη προτύπου», shared/cellMapBack.ts). Μόνο εμφάνιση: το πρόχειρο το κρατά το παράθυρο (cellMapHk.ts).
//   BackForm   = «Πίσω σελίδα» στο πλαίσιο ενός κελιού: ποια ενότητα μεταβολών ή ποιο μονό στοιχείο (Λ/Υ, φρουρές, οχήματα…) γράφει εκεί η εφαρμογή
//   BackNote   = στη σύνοψη: οι προτάσεις της εφαρμογής (κίτρινα κελιά, «Δέξου τα»), τι έχει ήδη ο χάρτης, τι δεν έχει κελί και «Δεν τα έχει αυτό το έντυπο»
//   HkSideBody = η οθόνη για ΑΛΛΟ φύλλο του αρχείου (η πίσω όψη σε δικό της φύλλο): η εικόνα του και το πλαίσιο με «Πίσω σελίδα», «Κείμενο», «Τίποτα»·
//                πλήθη ατόμων και επικεφαλίδες μόνο στο φύλλο της μπροστινής σελίδας
import { useState } from 'react';
import { html, Alert, Badge, Button, Segmented } from '../ui';
import { Select } from '../select';
import { dmy, type ISODate } from '../../shared/dates';
import { upper } from '../../shared/text';
import { MAP_WORDS, mapText, type MapSlot } from '../../shared/cellMap';
import { slotAt, sortRefs, textWithDay } from '../../shared/cellMapEdit';
import { BACK_GROUPS, BACK_LABEL, BACK_SHORT, BACK_SKIP, backMissing, backRank, backSlotLabel, backSlots, backSums, isBackSec, type BackItem } from '../../shared/cellMapBack';
import { NO_VALUES, SheetPic, TINT, WORD_LABEL } from './cellMap';
import type { MapScreen } from '../../shared/api';
type P = any;

const cellsN = (n: number) => (n === 1 ? '1 κελί' : n + ' κελιά');
// τι δείχνει ένα κελί της πίσω σελίδας στην εικόνα (λίγα γράμματα· ενότητα με γραμμές: και ποια γραμμή)
export function backValues(slots: MapSlot[]): Record<string, string> {
  const out: Record<string, string> = {}; const rank = backRank(slots);
  for (const x of slots) if (x.t === 'back' && !x.sheet) out[x.ref] = upper(BACK_SHORT[x.item]) + (isBackSec(x.item) && slots.filter(y => y.t === 'back' && y.item === x.item).length > 1 ? ' ' + (rank(x) + 1) : '');
  return out;
}

// slots: τα κελιά του χάρτη όπως τα βλέπει το φύλλο που φαίνεται (τα δικά του χωρίς όνομα φύλλου)· first: τι έχει ήδη (ή τι προτείνεται για) το πρώτο κελί της επιλογής
export function BackForm({ slots, refs, first, apply }: { slots: MapSlot[]; refs: string[]; first?: MapSlot; apply(add: MapSlot[]): void }) {
  const miss = backMissing(slots, []);
  const [item, setItem] = useState<BackItem>(first?.t === 'back' ? first.item : (refs.length > 1 ? miss.find(isBackSec) : miss[0]) || 'enroll');
  const sec = isBackSec(item);
  return html`<div className="cmap__form">
    <div className="field"><label className="field__label" htmlFor="cm-back">Τι από την πίσω σελίδα</label>
      <${Select} id="cm-back" className="ui-input" value=${item} onChange=${(e: P) => setItem(e.target.value)}>
        ${BACK_GROUPS.map(g => html`<optgroup key=${g.label} label=${g.label}>${g.items.map(k => html`<option key=${k} value=${k}>${BACK_LABEL[k]}</option>`)}</optgroup>`)}<//></div>
    <p className="tm__help">${sec ? (refs.length === 1 ? 'Ένα κελί: όλες οι μεταβολές της μέρας μπαίνουν σε αυτό, η μία κάτω από την άλλη. Αν το έντυπο έχει γραμμές για την ενότητα, διάλεξε μαζί τα κελιά όλων των γραμμών της (σύρε πάνω τους).'
      : 'Κάθε κελί είναι μία γραμμή του εντύπου, από πάνω προς τα κάτω. Μεταβολή που δεν χωρά στο πλάτος του κελιού συνεχίζει στο επόμενο.')
      : 'Γράφει ό,τι γράφει εκεί το έντυπο της εφαρμογής.' + (refs.length > 1 ? ' Μπαίνει μόνο στο πρώτο κελί της επιλογής.' : '')}</p>
    <${Button} onClick=${() => apply(backSlots(slots, refs, item))}>Βάλε ${refs.length === 1 || !sec ? 'στο κελί' : 'στα ' + refs.length + ' κελιά'}<//>
  </div>`;
}

// all: όλα τα κελιά του χάρτη (σε όλα τα φύλλα)· props: οι προτάσεις του φύλλου που φαίνεται· waiting: στοιχεία με πρόταση σε οποιοδήποτε φύλλο και όσα η μονάδα έχει κλείσει στις ρυθμίσεις της ΗΚΑΙ (δεν μετρούν ως «χωρίς κελί»)
export interface BackNoteProps { all: MapSlot[]; props: MapSlot[]; waiting: BackItem[]; skip: string[]; others: boolean; onAccept(): void; onSkip(keys: string[]): void }
export function BackNote({ all, props, waiting, skip, others, onAccept, onSkip }: BackNoteProps) {
  const sums = backSums(all); const miss = backMissing(all, skip).filter(k => !waiting.includes(k));
  return html`<div><h3 className="cmap__h">Πίσω σελίδα</h3>
    ${props.length > 0 && html`<${Alert} tone="warn"><span>Η εφαρμογή διαβάζει <b>${cellsN(props.length)}</b> της πίσω σελίδας (κίτρινα). Δες αν λένε το σωστό.</span><${Button} size="sm" onClick=${onAccept}>Δέξου ${props.length === 1 ? 'το' : 'τα ' + props.length}<//><//>`}
    ${sums.length > 0 && html`<ul className="cmap__miss">${sums.map(v => html`<li key=${v.item}><span><b>${v.label}</b>: ${cellsN(v.cells)}</span></li>`)}</ul>`}
    ${miss.length > 0 && html`<p className="cmap__rowsum"><b>Χωρίς κελί:</b> ${miss.map(k => BACK_SHORT[k]).join(', ')}</p>
      <p className="tm__help">Για να γράφονται, πάτα το κελί τους στην εικόνα (για ενότητα με γραμμές: σύρε πάνω σε όλα τα κελιά της) και διάλεξε «Πίσω σελίδα».${others ? ' Αν είναι σε άλλο φύλλο, διάλεξέ το στο «Άλλο φύλλο του αρχείου».' : ''} Όσα δεν έχουν κελί και η μέρα έχει κάτι για αυτά, η εξαγωγή τα λέει στις προειδοποιήσεις.</p>
      <${Button} size="sm" variant="outline" onClick=${() => onSkip(miss.map(k => BACK_SKIP + k))}>Δεν τα έχει αυτό το έντυπο<//>`}
  </div>`;
}

// ------------------------------------------------------------------ άλλο φύλλο του αρχείου
type SideKind = 'back' | 'text' | 'none';
function SidePanel({ model, slots, props, sel, date, put, drop, onBack }: P) {
  const refs: string[] = sortRefs(sel); const mine: MapSlot[] = slots.filter((x: MapSlot) => !x.sheet); const first = slotAt(mine, refs[0]) || slotAt(props, refs[0]);
  const [kind, setKind] = useState<SideKind>(first?.t === 'text' ? 'text' : 'back');
  const raw: string = model.texts[refs[0]] || ''; const [text, setText] = useState(first?.t === 'text' ? first.text : textWithDay(raw) || raw);
  const fx = refs.filter(a => model.fx.includes(a)); const kids = refs.filter(a => (model.kids || []).includes(a)); const inMap = refs.filter(a => slotAt(mine, a));
  return html`<div className="cmap__panel">
    <div><${Button} size="sm" variant="ghost" onClick=${onBack}>‹ Πίσω στη σύνοψη<//></div>
    <h3 className="cmap__h">${refs.length === 1 ? 'Κελί ' + refs[0] : refs.length + ' κελιά: ' + refs.slice(0, 6).join(', ') + (refs.length > 6 ? '…' : '')}</h3>
    <ul className="cmap__now">${refs.slice(0, 8).map(a => { const x = slotAt(mine, a); const y = slotAt(props, a);
      return html`<li key=${a}><b>${a}</b> ${x ? html`<${Badge} tone="ok">${x.t === 'back' ? backSlotLabel(x, slots) : x.t === 'text' ? 'Κείμενο: ' + x.text : ''}<//>` : y?.t === 'back' ? html`<${Badge} tone="warn">Πρόταση: ${backSlotLabel(y, props)}<//>`
        : model.texts[a] ? html`<span className="muted">τώρα γράφει: «${model.texts[a].slice(0, 40)}»</span>` : html`<span className="muted">άδειο</span>`}</li>`; })}${refs.length > 8 ? html`<li className="muted">… και ${refs.length - 8} ακόμα</li>` : null}</ul>
    ${fx.length > 0 && html`<${Alert} tone="warn"><span>${fx.length === 1 ? 'Το κελί ' + fx[0] + ' έχει τύπο' : 'Τα κελιά ' + fx.join(', ') + ' έχουν τύπο'}: η εφαρμογή δεν γράφει ποτέ πάνω σε τύπο.</span><//>`}
    ${kids.length > 0 && html`<${Alert} tone="warn"><span>${kids.length === 1 ? 'Το κελί ' + kids[0] + ' είναι' : 'Τα κελιά ' + kids.join(', ') + ' είναι'} μέσα σε ενωμένο κελί: διάλεξε το πρώτο κελί της ένωσης.</span><//>`}
    <p className="cmap__q">Τι γράφει εδώ η εφαρμογή;</p>
    <${Segmented} small=${true} label="Τι γράφει εδώ η εφαρμογή" value=${kind} onChange=${(v: SideKind) => setKind(v)} items=${[{ value: 'back', label: 'Πίσω σελίδα' }, { value: 'text', label: 'Κείμενο' }, { value: 'none', label: 'Τίποτα' }]}/>
    ${kind === 'back' && html`<${BackForm} slots=${slots} refs=${refs} first=${first} apply=${put}/>`}
    ${kind === 'text' && html`<div className="cmap__form">
      <div className="field"><label className="field__label" htmlFor="hm-stxt">Κείμενο${refs.length > 1 ? ' (το ίδιο σε κάθε κελί)' : ''}</label><input id="hm-stxt" className="ui-input" value=${text} onChange=${(e: P) => setText(e.target.value)}/></div>
      <div className="cmap__acts">${MAP_WORDS.map(w => html`<${Button} key=${w} size="sm" variant="outline" onClick=${() => setText((text.replace(/\s+$/, '') + ' ' + w).trim())}>+ ${WORD_LABEL[w]}<//>`)}</div>
      <p className="tm__help">Για τις ${dmy(date)} θα γράψει: <b>${upper(mapText(text, date)) || '(κενό)'}</b></p>
      <${Button} disabled=${!text.trim()} why="Γράψε το κείμενο" onClick=${() => put(refs.map(a => ({ ref: a, t: 'text', text: text.trim() })))}>Βάλε<//></div>`}
    ${kind === 'none' && html`<div className="cmap__form"><p className="tm__help">Η εφαρμογή δεν γράφει τίποτα σε αυτά τα κελιά: μένουν όπως είναι στο αρχείο.</p>
      <${Button} variant="outline" disabled=${!inMap.length} why="Τα κελιά δεν είναι στον χάρτη" onClick=${() => drop(refs)}>Βγάλε από τον χάρτη<//></div>`}
  </div>`;
}

// model: το άλλο φύλλο όπως είναι· main: το φύλλο της μπροστινής σελίδας· slots: όλα τα κελιά του χάρτη όπως τα βλέπει αυτό το φύλλο· props: οι προτάσεις του (χωρίς όνομα φύλλου)
export interface HkSideProps {
  model: MapScreen; main: string; slots: MapSlot[]; props: MapSlot[]; note: BackNoteProps; sel: string[]; zoom: 'fit' | 'full'; date: ISODate;
  onSel(refs: string[], add: boolean): void; onZoom(z: 'fit' | 'full'): void; put(add: MapSlot[]): void; drop(refs: string[]): void;
}
export function HkSideBody(p: HkSideProps) {
  const { model, slots, props } = p; const mine = slots.filter(x => !x.sheet);
  const marks: Record<string, 'ok' | 'prop'> = {}; for (const x of props) marks[x.ref] = 'prop'; for (const x of mine) marks[x.ref] = 'ok';
  const values: Record<string, string> = { ...backValues(props), ...backValues(slots) }; for (const x of mine) if (x.t === 'text') values[x.ref] = upper(mapText(x.text, p.date));
  return html`<div className="cmap__cols">
    <div className="cmap__left">
      <div className="cmap__bar"><span className="tm__help">Τα πράσινα κελιά δείχνουν τι γράφει εκεί η εφαρμογή.</span>
        <${Segmented} small=${true} label="Μέγεθος εικόνας" value=${p.zoom} onChange=${p.onZoom} items=${[{ value: 'fit', label: 'Όλη η σελίδα' }, { value: 'full', label: 'Μεγάλο' }]}/></div>
      <${SheetPic} key=${'side:' + model.sheet} pv=${model.pv} marks=${marks} values=${Object.keys(values).length ? values : NO_VALUES} sel=${p.sel} onSel=${p.onSel} zoom=${p.zoom}/>
      <p className="cmap__legend"><span className="cmap__sw" style=${{ background: TINT.ok }}></span> Κελί του χάρτη <span className="cmap__sw" style=${{ background: TINT.prop }}></span> Πρόταση της εφαρμογής <span className="cmap__sw"></span> Δεν αλλάζει</p>
    </div>
    ${p.sel.length ? html`<${SidePanel} key=${sortRefs(p.sel)[0]} model=${model} slots=${slots} props=${props} sel=${p.sel} date=${p.date} put=${p.put} drop=${p.drop} onBack=${() => p.onSel([], false)}/>`
      : html`<div className="cmap__panel"><${Alert} tone="info"><span>Βλέπεις το φύλλο <b>«${model.sheet}»</b> του ίδιου αρχείου. Τα κελιά που λες εδώ μπαίνουν στον ίδιο χάρτη με το φύλλο «${p.main}» και γράφονται στην ίδια εξαγωγή.</span><//>
        <p className="tm__help">Πάτα ένα κελί στην εικόνα (ή σύρε πάνω σε πολλά, ή Ctrl+κλικ) και πες τι γράφει εκεί η εφαρμογή. Τα πλήθη ατόμων και οι επικεφαλίδες του πίνακα λέγονται στο φύλλο «${p.main}». Το αρχείο σου δεν αλλάζει.</p>
        <${BackNote} ...${p.note}/></div>`}
  </div>`;
}
