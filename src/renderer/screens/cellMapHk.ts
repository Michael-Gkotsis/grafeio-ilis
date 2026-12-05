// «Χάρτης…» για το έντυπο ΗΚΑΙ / ΗΚΑΛ ΑΛΛΗΣ μονάδας (Michael 4/12, βήμα 3β του «Χάρτη προτύπου»). Ο χρήστης βλέπει το φύλλο όπως τυπώνεται και
// ΔΕΝ απαντά κελί κελί: πατά μια επικεφαλίδα του πίνακα και λέει τι σημαίνει (ποιους μετρά, τι μετρά, ή «δεν μετριέται»). Τα κελιά όπου μια «ποιους»
// διασταυρώνεται με μια «τι» μπαίνουν μόνα τους στον χάρτη (shared/cellMapHk.ts crossCells). Κελί εκτός πίνακα («ΣΕ ΥΠΗΡΕΣΙΑ: 3», ο τίτλος με τη μέρα) το λέει ένα ένα.
// Μπλε = επικεφαλίδα που απάντησες, πράσινο = κελί του χάρτη (δείχνει τον αριθμό της μέρας), κίτρινο = πρόταση της εφαρμογής, κόκκινο = ετικέτα που θέλει απάντηση.
// «Αποθήκευση και χρήση» ανοίγει όταν καμία ετικέτα δεν θέλει απάντηση και κάθε γραμμή και κατάσταση της ΗΚΑΙ έχει κελί ή «δεν μπαίνει σε αυτό το έντυπο».
// «Το αρχείο άλλαξε» (βήμα 4α, cellMapMoved.ts): όταν το αρχείο δεν είναι πια αυτό που είχε τον χάρτη, η οθόνη ανοίγει με τον χάρτη στις νέες θέσεις και το λέει.
// «Πρόσθεσε στο έντυπο…» (βήμα 4β, cellMapGrow.ts): νέα γραμμή ή στήλη δίπλα σε μια ετικέτα· το παράθυρο ζητά τη νέα εικόνα και το πρόχειρο ακολουθεί (hkShift).
// Πίσω σελίδα (βήμα 5γ, cellMapBack.ts): κελί που παίρνει μια ενότητα μεταβολών ή ένα μονό στοιχείο της πίσω σελίδας («Πίσω σελίδα» στο πλαίσιο του κελιού)·
// «Άλλο φύλλο του αρχείου»: η πίσω όψη σε δικό της φύλλο (τα κελιά του μένουν στο παράθυρο, `side`, και φεύγουν στον ίδιο χάρτη με το όνομα του φύλλου τους).
// HkMapBody: μόνο εμφάνιση (τεστ χωρίς DOM)· HkMapDialog: φορτώνει το αρχείο, κρατά το πρόχειρο, δοκιμάζει και αποθηκεύει (window.api.mapSave → εντολή setCellMap).
import { useEffect, useMemo, useRef, useState } from 'react';
import { html, Alert, Badge, Button, Dialog, Segmented, Tabs, useToast } from '../ui';
import { Select } from '../select';
import { DateField } from '../common';
import { useStore } from '../store';
import { RealPreview } from '../realPreview';
import { addDays, dmy, type ISODate } from '../../shared/dates';
import type { Settings } from '../../shared/domain';
import type { ColRule, RowRule } from '../../shared/hkRules';
import { absKeysOf, hkColLabel, hkRowList, hkRowsOf, kolKeysOf } from '../../shared/ranks';
import { upper } from '../../shared/text';
import { hkRowLabel } from '../../shared/unit';
import { MAP_WORDS, mapText, mapValues, type MapHead, type MapSlot, type RowOp } from '../../shared/cellMap';
import { backOp, dropSlots, putSlots, refAfter, shiftSlots, slotAt, sortRefs, textWithDay, viewSlots, type Shift } from '../../shared/cellMapEdit';
import { BACK_SKIP, backKey, backOff, backOld, backSlotLabel, type BackItem } from '../../shared/cellMapBack';
import { COL_PICKS, HK_DRAFT0, askHeads, colOfPick, colText, coverKeys, crossCells, headGuesser, hkCoverShown, hkDraftOf, hkPropCells, hkPrune, hkShift, hkSlots, hkWhyNot, isLabel, leftGuess, pickOfCol, rowText, shiftHeads, skipLabels, type ColPick, type CrossCell, type HeadAsk, type HkDraft, type HkSheet } from '../../shared/cellMapHk';
import { NO_SEL, NO_VALUES, SheetPic, TINT, WORD_LABEL, noSel, type MapTab } from './cellMap';
import { GrowBox, GrowNote, type GrowProps } from './cellMapGrow';
import { BackForm, BackNote, HkSideBody, backValues, type BackNoteProps } from './cellMapBack';
import { SideSelect } from './cellMapLists';
import { MOVED_LATER, MOVED_LATER_DONE, MovedBox, WasSwitch, movedWhy, useMoved, wasMarks, type MovedProps } from './cellMapMoved';
import type { MapScreen, MapTried } from '../../shared/api';
type P = any;

const sheetOf = (m: MapScreen): HkSheet => ({ texts: m.texts, fx: m.fx, kids: m.kids });
// οι προτάσεις της πίσω σελίδας που έχουν νόημα: όχι σε κελί που έχει ήδη ο χάρτης (slots: όπως τα βλέπει το φύλλο των προτάσεων), όχι για στοιχείο που έχει ήδη κελί
// ή «δεν μπαίνει σε αυτό το έντυπο». Στοιχείο με πρόταση σε δύο φύλλα φαίνεται και στα δύο· όταν ο χρήστης δεχτεί τη μία, η άλλη φεύγει (putBack).
function freshBack(props: MapSlot[], slots: MapSlot[], skip: string[]): MapSlot[] {
  const taken = new Set(slots.filter(x => !x.sheet).map(x => x.ref)); const items = new Set<BackItem>();
  for (const x of slots) if (x.t === 'back') items.add(backKey(x.item));
  return props.filter(x => x.t === 'back' && !taken.has(x.ref) && !items.has(backKey(x.item)) && !skip.includes(BACK_SKIP + backKey(x.item)));
}
const cellsN = (n: number) => (n === 1 ? '1 κελί' : n + ' κελιά');
const quote = (m: MapScreen, ref: string) => '«' + (m.texts[ref] || ref).slice(0, 40) + '»';

// ------------------------------------------------------------------ «ποιους μετρά» και «τι μετρά»
function WhoPick({ st, row, onRow }: { st: Settings; row: RowRule | null; onRow(r: RowRule | null): void }) {
  const all = hkRowList(st.lists); const g = hkRowsOf(st.lists); const keys = row?.keys || [];
  const set = (ks: string[]) => onRow(ks.length ? { keys: all.filter(k => ks.includes(k)) } : null);
  const limit = row && (row.origins || row.ranks || row.who) ? rowText(row, st).replace(/^.*\(/, '').replace(/\)$/, '') : '';
  return html`<div className="cmap__form">
    <div className="cmap__acts"><${Button} size="sm" variant="outline" onClick=${() => set(all)}>Όλοι<//><${Button} size="sm" variant="outline" onClick=${() => set(g.off)}>Αξιωματικοί<//><${Button} size="sm" variant="outline" onClick=${() => set(g.nco)}>Οπλίτες<//><${Button} size="sm" variant="ghost" onClick=${() => set([])}>Κανένας<//></div>
    <div className="cmap__checks" role="group" aria-label="Γραμμές της ΗΚΑΙ που μετρά">${all.map(k => html`<label key=${k} className="ui-checkrow"><input type="checkbox" className="ui-check" checked=${keys.includes(k)} onChange=${(e: P) => set(e.target.checked ? [...keys, k] : keys.filter(x => x !== k))}/><span>${hkRowLabel(k, st)}</span></label>`)}</div>
    ${limit && html`<p className="tm__help">Η εφαρμογή διάβασε περιορισμό: <b>${limit}</b>. <${Button} size="sm" variant="ghost" onClick=${() => onRow({ keys })}>Χωρίς περιορισμό<//></p>`}
  </div>`;
}
function ColPickBox({ st, pick, keys, onPick, onKeys }: { st: Settings; pick: ColPick; keys: string[]; onPick(p: ColPick): void; onKeys(k: string[]): void }) {
  const box = (title: string, ks: string[]) => html`<div><b className="cmap__grp">${title}</b><div className="cmap__checks" role="group" aria-label=${title}>${ks.filter(k => k !== 'bl').map(k => html`<label key=${k} className="ui-checkrow"><input type="checkbox" className="ui-check" checked=${keys.includes(k)} onChange=${(e: P) => onKeys(e.target.checked ? [...keys, k] : keys.filter(x => x !== k))}/><span>${hkColLabel(k, st.lists)}</span></label>`)}</div></div>`;
  return html`<div className="cmap__form">
    <div className="field"><label className="field__label" htmlFor="hm-pick">Τι μετρά</label>
      <${Select} id="hm-pick" className="ui-input" value=${pick} onChange=${(e: P) => onPick(e.target.value)}>${COL_PICKS.map(x => html`<option key=${x.value} value=${x.value}>${x.label}</option>`)}<//></div>
    ${pick === 'states' && html`${box('Κωλυόμενοι', kolKeysOf(st.lists))}${box('Απόντες', absKeysOf(st.lists))}<p className="tm__help">Δύο ή περισσότερες μαζί = το άθροισμά τους (π.χ. «ΑΔΕΙΑ» = κανονικές + ειδικές).</p>`}
  </div>`;
}
const stateKeys = (c: ColRule | null | undefined): string[] => (c && c.t === 'state' ? c.keys : []);

const BackBtn = ({ onBack }: { onBack(): void }) => html`<div><${Button} size="sm" variant="ghost" onClick=${onBack}>‹ Πίσω στη σύνοψη<//></div>`;
// ------------------------------------------------------------------ το πλαίσιο δεξιά για μια ετικέτα του εντύπου
type HeadKind = 'who' | 'col' | 'skip' | 'text' | 'none';
function HeadPanel({ model, st, d, props, ask, refCell, date, setHead, setOwn, onBack, grow }: P) {
  const sh = sheetOf(model); const cur: MapHead | undefined = d.heads.find((h: MapHead) => h.ref === refCell); const prop: MapHead | undefined = props.find((h: MapHead) => h.ref === refCell);
  const own = slotAt(d.own, refCell); const raw: string = model.texts[refCell] || '';
  const g = useMemo(() => cur || prop || headGuesser(st)(raw), [refCell]);   // eslint-disable-line react-hooks/exhaustive-deps
  // χωρίς άλλη ένδειξη: όποια πλευρά του πίνακα θα έδινε κελιά με τις επικεφαλίδες που έχει ήδη απαντήσει (πάνω από βαθμούς = «τι μετρά»)
  const gives0 = (h: MapHead) => crossCells([...d.heads.filter((y: MapHead) => y.ref !== refCell), h], sh).filter(x => x.who === refCell || x.of === refCell).length;
  const side = (): HeadKind => (gives0({ ref: refCell, t: 'col', col: { t: 'force' } }) > gives0({ ref: refCell, t: 'who', row: { keys: hkRowList(st.lists) } }) ? 'col' : 'who');
  const [kind, setKind] = useState<HeadKind>(() => (own?.t === 'text' ? 'text' : cur?.t || prop?.t || ask?.t || (g && 't' in g ? g.t : textWithDay(raw) ? 'text' : side())));
  const [row, setRow] = useState<RowRule | null>(g && g.t === 'who' ? g.row : null);
  const col0 = g && g.t === 'col' ? g.col : null;
  const [pick, setPick] = useState<ColPick>(col0 ? pickOfCol(col0, st) : 'states'); const [keys, setKeys] = useState<string[]>(col0 && pickOfCol(col0, st) === 'states' ? stateKeys(col0) : []);
  const [text, setText] = useState(own?.t === 'text' ? own.text : textWithDay(raw) || raw);
  const col = colOfPick(pick, keys, st);
  const next: MapHead | null = kind === 'who' ? (row ? { ref: refCell, t: 'who', row } : null) : kind === 'col' ? (col ? { ref: refCell, t: 'col', col } : null) : kind === 'skip' ? { ref: refCell, t: 'skip' } : null;
  const gives = next && next.t !== 'skip' ? crossCells([...d.heads.filter((h: MapHead) => h.ref !== refCell), next], sh).filter(x => x.who === refCell || x.of === refCell).length : 0;
  return html`<div className="cmap__panel">
    <${BackBtn} onBack=${onBack}/>
    <h3 className="cmap__h">Ετικέτα ${refCell}: ${quote(model, refCell)}</h3>
    ${cur ? html`<p className="cmap__rowsum"><${Badge} tone="ok">${cur.t === 'who' ? 'Μετρά: ' + rowText(cur.row, st) : cur.t === 'col' ? 'Μετρά: ' + colText(cur.col, st) : 'Δεν μετριέται'}<//></p>`
      : prop ? html`<div className="cmap__acts"><${Badge} tone="warn">Πρόταση: ${prop.t === 'who' ? rowText(prop.row, st) : prop.t === 'col' ? colText(prop.col, st) : ''}<//><${Button} size="sm" onClick=${() => setHead(refCell, prop)}>Σωστό<//><${Button} size="sm" variant="ghost" onClick=${() => setHead(refCell, null)}>Όχι<//></div>`
      : ask ? html`<${Alert} tone="warn"><span>Είναι δίπλα σε επικεφαλίδες που απάντησες και έχει ${cellsN(ask.cells.length)} από κάτω ή δίπλα της. Πες τι μετρά, ή ότι δεν μετριέται.</span><//>` : null}
    <div className="field"><label className="field__label" htmlFor="hm-kind">Τι είναι αυτή η ετικέτα;</label>
      <${Select} id="hm-kind" className="ui-input" value=${kind} onChange=${(e: P) => setKind(e.target.value)}>
        <option value="who">Επικεφαλίδα: ποιους μετρά (βαθμοί)</option><option value="col">Επικεφαλίδα: τι μετρά (κατάσταση, δύναμη)</option><option value="skip">Επικεφαλίδα που δεν μετριέται</option><option value="text">Κείμενο με τη μέρα (τίτλος, ημερομηνία)</option><option value="none">Τίποτα: μένει όπως είναι</option><//></div>
    ${kind === 'who' && html`<${WhoPick} st=${st} row=${row} onRow=${setRow}/>`}
    ${kind === 'col' && html`<${ColPickBox} st=${st} pick=${pick} keys=${keys} onPick=${setPick} onKeys=${setKeys}/>`}
    ${kind === 'skip' && html`<p className="tm__help">Η εφαρμογή δεν γράφει τίποτα κάτω ή δίπλα από αυτή την επικεφαλίδα: τα κελιά της μένουν όπως είναι στο αρχείο (π.χ. σύνολο με τύπο, ή στήλη που συμπληρώνεις με το χέρι).</p>`}
    ${(kind === 'who' || kind === 'col') && html`<p className="tm__help">${!next ? (kind === 'who' ? 'Διάλεξε τουλάχιστον μία γραμμή.' : 'Διάλεξε τουλάχιστον μία κατάσταση.') : gives ? 'Με αυτή την απάντηση γεμίζουν ' + cellsN(gives) + '.' : 'Δεν πιάνει κελί ακόμα: πες και τις επικεφαλίδες της άλλης πλευράς του πίνακα (' + (kind === 'who' ? 'τις καταστάσεις' : 'τους βαθμούς') + '). Αν ο αριθμός είναι σε ένα κελί δίπλα στην ετικέτα (π.χ. «ΤΙΜΩΡΗΜΕΝΟΙ: 3»), πάτα εκείνο το κελί.'}</p>`}
    ${kind === 'text' ? html`<div className="cmap__form">
      <div className="field"><label className="field__label" htmlFor="hm-txt">Κείμενο</label><input id="hm-txt" className="ui-input" value=${text} onChange=${(e: P) => setText(e.target.value)}/></div>
      <div className="cmap__acts">${MAP_WORDS.map(w => html`<${Button} key=${w} size="sm" variant="outline" onClick=${() => setText((text.replace(/\s+$/, '') + ' ' + w).trim())}>+ ${WORD_LABEL[w]}<//>`)}</div>
      <p className="tm__help">Για τις ${dmy(date)} θα γράψει: <b>${upper(mapText(text, date)) || '(κενό)'}</b></p>
      <${Button} disabled=${!text.trim()} why="Γράψε το κείμενο" onClick=${() => setOwn([{ ref: refCell, t: 'text', text: text.trim() }], [])}>Βάλε<//></div>`
      : kind === 'none' ? html`<${Button} variant="outline" disabled=${!cur && !prop && !own} why="Η ετικέτα δεν είναι στον χάρτη" onClick=${() => setOwn([], [refCell])}>Βγάλε από τον χάρτη<//>`
      : html`<${Button} disabled=${!next} why=${kind === 'who' ? 'Διάλεξε γραμμές' : 'Διάλεξε κατάσταση'} onClick=${() => setHead(refCell, next)}>${kind === 'skip' ? 'Δεν μετριέται' : 'Βάλε'}<//>`}
    ${grow && html`<${GrowBox} refCell=${refCell} span=${model.spans?.[refCell]} grow=${grow}/>`}
  </div>`;
}

// ------------------------------------------------------------------ το πλαίσιο δεξιά για κελιά (ένα ένα): πλήθος, κείμενο, τίποτα
type CellKind = 'count' | 'back' | 'text' | 'none';
// bk: η πίσω σελίδα (βήμα 5γ): all = όλα τα κελιά του χάρτη, props = οι προτάσεις αυτού του φύλλου, put = βάζει κελιά της πίσω σελίδας
function CellPanel({ model, st, d, cross, propCells, sel, date, setOwn, back, onBack, bk }: P) {
  const refs: string[] = sortRefs(sel); const slots: MapSlot[] = hkSlots(d, sheetOf(model)); const first = slotAt(slots, refs[0]);
  const bprop: MapSlot | undefined = first ? undefined : slotAt(bk?.props || [], refs[0]);
  const [kind, setKind] = useState<CellKind>(first?.t === 'text' ? 'text' : first?.t === 'back' || bprop ? 'back' : 'count');
  // άδειο κελί δίπλα σε ετικέτα που η εφαρμογή διαβάζει («ΣΕ ΥΠΗΡΕΣΙΑ: 3»): έτοιμη απάντηση, ο χρήστης τη βλέπει πριν πατήσει «Βάλε»
  const lg = useMemo(() => (first || refs.length !== 1 ? null : leftGuess(refs[0], sheetOf(model), st)), [refs[0]]);   // eslint-disable-line react-hooks/exhaustive-deps
  const [row, setRow] = useState<RowRule | null>(first?.t === 'count' ? first.row : lg ? lg.row : null); const c0 = first?.t === 'count' ? first.col : lg ? lg.col : null;
  const [pick, setPick] = useState<ColPick>(c0 ? pickOfCol(c0, st) : 'states'); const [keys, setKeys] = useState<string[]>(c0 && pickOfCol(c0, st) === 'states' ? stateKeys(c0) : []);
  const raw: string = model.texts[refs[0]] || ''; const [text, setText] = useState(first?.t === 'text' ? first.text : textWithDay(raw) || '');
  const col = colOfPick(pick, keys, st); const fx = refs.filter(a => model.fx.includes(a)); const kids = refs.filter(a => (model.kids || []).includes(a));
  const byHead = (a: string): CrossCell | undefined => cross.find((x: CrossCell) => x.ref === a); const off = refs.filter(a => byHead(a) && (d.off.includes(a) || slotAt(d.own, a)));
  const inMap = refs.filter(a => slotAt(slots, a));
  return html`<div className="cmap__panel">
    <${BackBtn} onBack=${onBack}/>
    <h3 className="cmap__h">${refs.length === 1 ? 'Κελί ' + refs[0] : refs.length + ' κελιά: ' + refs.slice(0, 6).join(', ') + (refs.length > 6 ? '…' : '')}</h3>
    <ul className="cmap__now">${refs.slice(0, 8).map(a => { const x = slotAt(slots, a); const h = byHead(a); const y = propCells.find((c: CrossCell) => c.ref === a); const bp = slotAt(bk?.props || [], a);
      return html`<li key=${a}><b>${a}</b> ${x ? html`<${Badge} tone="ok">${x.t === 'count' ? rowText(x.row, st) + ' · ' + colText(x.col, st) : x.t === 'text' ? 'Κείμενο: ' + x.text : x.t === 'back' ? backSlotLabel(x, bk?.all) : ''}<//>${h && !slotAt(d.own, a) ? html`<small className="muted"> από ${quote(model, h.who)} και ${quote(model, h.of)}</small>` : null}`
        : y ? html`<${Badge} tone="warn">Πρόταση: ${rowText(y.row, st) + ' · ' + colText(y.col, st)}<//>` : bp?.t === 'back' ? html`<${Badge} tone="warn">Πρόταση: ${backSlotLabel(bp, bk.props)}<//>` : model.texts[a] ? html`<span className="muted">τώρα γράφει: «${model.texts[a].slice(0, 40)}»</span>` : html`<span className="muted">άδειο</span>`}</li>`; })}${refs.length > 8 ? html`<li className="muted">… και ${refs.length - 8} ακόμα</li>` : null}</ul>
    ${fx.length > 0 && html`<${Alert} tone="warn"><span>${fx.length === 1 ? 'Το κελί ' + fx[0] + ' έχει τύπο' : 'Τα κελιά ' + fx.join(', ') + ' έχουν τύπο'}: η εφαρμογή δεν γράφει ποτέ πάνω σε τύπο.</span><//>`}
    ${kids.length > 0 && html`<${Alert} tone="warn"><span>${kids.length === 1 ? 'Το κελί ' + kids[0] + ' είναι' : 'Τα κελιά ' + kids.join(', ') + ' είναι'} μέσα σε ενωμένο κελί: διάλεξε το πρώτο κελί της ένωσης.</span><//>`}
    ${off.length > 0 && html`<div className="cmap__acts"><span className="tm__help">Οι επικεφαλίδες δίνουν άλλη απάντηση για ${cellsN(off.length)}.</span><${Button} size="sm" variant="outline" onClick=${() => back(off)}>Όπως οι επικεφαλίδες<//></div>`}
    <p className="cmap__q">Τι γράφει εδώ η εφαρμογή;</p>
    <${Segmented} small=${true} label="Τι γράφει εδώ η εφαρμογή" value=${kind} onChange=${(v: CellKind) => setKind(v)} items=${[{ value: 'count', label: 'Αριθμό ατόμων' }, ...(bk ? [{ value: 'back', label: 'Πίσω σελίδα' }] : []), { value: 'text', label: 'Κείμενο' }, { value: 'none', label: 'Τίποτα' }]}/>
    ${kind === 'back' && bk && html`<${BackForm} slots=${bk.all} refs=${refs} first=${first || bprop} apply=${bk.put}/>`}
    ${kind === 'count' && html`<div className="cmap__form">${lg ? html`<${Alert} tone="info"><span>Η εφαρμογή διάβασε την ετικέτα ${quote(model, lg.ref)} αριστερά του κελιού. Δες αν η απάντηση από κάτω είναι σωστή.</span><//>` : html`<p className="tm__help">Για κελί έξω από πίνακα (π.χ. «ΣΕ ΥΠΗΡΕΣΙΑ: 3»). Μέσα σε πίνακα είναι πιο γρήγορο να πατήσεις τις επικεφαλίδες του.</p>`}
      <b className="cmap__grp">Ποιους μετρά</b><${WhoPick} st=${st} row=${row} onRow=${setRow}/>
      <${ColPickBox} st=${st} pick=${pick} keys=${keys} onPick=${setPick} onKeys=${setKeys}/>
      <${Button} disabled=${!row || !col} why=${!row ? 'Διάλεξε ποιους μετρά' : 'Διάλεξε τι μετρά'} onClick=${() => setOwn(refs.map(a => ({ ref: a, t: 'count', row, col })), [])}>Βάλε ${refs.length === 1 ? 'στο κελί' : 'στα ' + refs.length + ' κελιά'}<//></div>`}
    ${kind === 'text' && html`<div className="cmap__form">
      <div className="field"><label className="field__label" htmlFor="hm-ctxt">Κείμενο${refs.length > 1 ? ' (το ίδιο σε κάθε κελί)' : ''}</label><input id="hm-ctxt" className="ui-input" value=${text} onChange=${(e: P) => setText(e.target.value)}/></div>
      <div className="cmap__acts">${MAP_WORDS.map(w => html`<${Button} key=${w} size="sm" variant="outline" onClick=${() => setText((text.replace(/\s+$/, '') + ' ' + w).trim())}>+ ${WORD_LABEL[w]}<//>`)}</div>
      <p className="tm__help">Για τις ${dmy(date)} θα γράψει: <b>${upper(mapText(text, date)) || '(κενό)'}</b></p>
      <${Button} disabled=${!text.trim()} why="Γράψε το κείμενο" onClick=${() => setOwn(refs.map(a => ({ ref: a, t: 'text', text: text.trim() })), [])}>Βάλε<//></div>`}
    ${kind === 'none' && html`<div className="cmap__form"><p className="tm__help">Η εφαρμογή δεν γράφει τίποτα σε αυτά τα κελιά: μένουν όπως είναι στο αρχείο.</p>
      <${Button} variant="outline" disabled=${!inMap.length} why="Τα κελιά δεν είναι στον χάρτη" onClick=${() => setOwn([], refs)}>Βγάλε από τον χάρτη<//></div>`}
  </div>`;
}

// ------------------------------------------------------------------ χωρίς επιλογή: τι έχει ο χάρτης ως τώρα και τι λείπει
function Summary({ model, st, d, props, propCells, ask, cover, started, why, acceptAll, onPick, setSkip, setZero, moved, grow, bk }: P) {
  // πριν από το πρώτο κελί λείπουν όλα: δεν τα δείχνει ως «λείπουν»
  const left = started ? [...cover.rows, ...cover.cols] : []; const skipN = d.skip.length; const skipped = skipLabels(d.skip, st);
  return html`<div className="cmap__panel">
    ${moved && html`<${MovedBox} mv=${moved}/>`}
    <p className="tm__help">Πάτα μια επικεφαλίδα του πίνακα (π.χ. «Λοχίες» ή «ΚΑΝΟΝΙΚΕΣ») και πες τι σημαίνει. Τα κελιά όπου οι βαθμοί συναντούν τις καταστάσεις γεμίζουν μόνα τους. Το αρχείο σου δεν αλλάζει.</p>
    ${props.length > 0 && html`<${Alert} tone="warn"><span>Η εφαρμογή διαβάζει <b>${props.length === 1 ? '1 επικεφαλίδα' : props.length + ' επικεφαλίδες'}</b> (κίτρινες)${propCells.length ? ' που δίνουν ' + cellsN(propCells.length) : ''}. Δες αν λένε το σωστό.</span><${Button} size="sm" onClick=${acceptAll}>Δέξου ${props.length === 1 ? 'την' : 'τις ' + props.length}<//><//>`}
    ${!started && html`<${Alert} tone="info"><span>Η εφαρμογή δεν διάβασε καμία επικεφαλίδα με βεβαιότητα. Ξεκίνα από μια γραμμή βαθμού και μια στήλη κατάστασης: μετά η εφαρμογή σου δείχνει με κόκκινο τις υπόλοιπες. Αν το έντυπο δεν έχει πίνακα (π.χ. «ΣΕ ΥΠΗΡΕΣΙΑ: 3»), πάτα το κελί του αριθμού και πες τι μετρά.</span><//>`}
    ${ask.length > 0 && html`<div><h3 className="cmap__h">Ετικέτες που θέλουν απάντηση</h3><ul className="cmap__miss">${ask.slice(0, 12).map((a: HeadAsk) => html`<li key=${a.ref}><span><b>${quote(model, a.ref)}</b> <small className="muted">${a.ref} · ${cellsN(a.cells.length)}</small></span><${Button} size="sm" variant="outline" onClick=${() => onPick(a.ref)}>Απάντησε<//></li>`)}${ask.length > 12 ? html`<li className="muted">… και ${ask.length - 12} ακόμα</li>` : null}</ul></div>`}
    ${left.length > 0 && html`<div><h3 className="cmap__h">Η ΗΚΑΙ έχει, το έντυπο όχι</h3>
      ${cover.rows.length > 0 && html`<p className="cmap__rowsum"><b>Γραμμές χωρίς κελί:</b> ${cover.rows.map((x: P) => x.label).join(', ')}</p>`}
      ${cover.cols.length > 0 && html`<p className="cmap__rowsum"><b>Καταστάσεις χωρίς κελί:</b> ${cover.cols.map((x: P) => x.label).join(', ')}</p>`}
      <p className="tm__help">Αν το έντυπο τις έχει, πάτα την επικεφαλίδα τους. Αν όχι, πες ότι δεν μπαίνουν${grow ? ', ή πρόσθεσέ τες: πάτα την ετικέτα δίπλα στην οποία θα μπει η νέα γραμμή ή στήλη και δες «Πρόσθεσε στο έντυπο»' : ''}. Όταν κάποιος είναι εκεί μια μέρα, η εξαγωγή θα το γράψει στις προειδοποιήσεις.</p>
      <${Button} size="sm" variant="outline" onClick=${() => setSkip(coverKeys(cover))}>Δεν μπαίνουν σε αυτό το έντυπο<//></div>`}
    ${skipN > 0 && html`<div className="cmap__acts"><span className="tm__help">${skipN === 1 ? 'Δεν μπαίνει' : 'Δεν μπαίνουν'} σε αυτό το έντυπο: ${skipped.slice(0, 10).join(', ')}${skipN > 10 ? ' και ' + (skipN - 10) + ' ακόμα' : ''}.</span><${Button} size="sm" variant="ghost" onClick=${() => setSkip(null)}>Ρώτα με ξανά<//></div>`}
    <label className="ui-checkrow"><input type="checkbox" className="ui-check" checked=${d.zero} onChange=${(e: P) => setZero(e.target.checked)}/><span>Όταν δεν υπάρχει κανείς, γράφει 0 (αλλιώς το κελί μένει άδειο)</span></label>
    ${bk && html`<${BackNote} ...${bk.note}/>`}
    ${grow && html`<${GrowNote} grow=${grow}/>`}
    ${!why && html`<${Alert} tone="ok"><span>Κάθε γραμμή και κατάσταση έχει κελί ή απάντηση. Δες την καρτέλα «Έλεγχος».</span><//>`}
  </div>`;
}

// ------------------------------------------------------------------ το σώμα της οθόνης (μόνο εμφάνιση)
export interface HkBodyProps {
  model: MapScreen; st: Settings; d: HkDraft; props: MapHead[]; tab: MapTab; sel: string[]; zoom: 'fit' | 'full'; date: ISODate; values: Record<string, string>; trial: MapTried | null; trialErr: string; busy: boolean;
  onTab(t: MapTab): void; onSel(refs: string[], add: boolean): void; onZoom(z: 'fit' | 'full'): void; onDate(d: ISODate): void;
  setHead(ref: string, h: MapHead | null): void; setOwn(add: MapSlot[], drop: string[]): void; back(refs: string[]): void; acceptAll(): void; setSkip(keys: string[] | null): void; setZero(on: boolean): void;   // setSkip: τα κλειδιά που «δεν μπαίνουν» (null = ρώτα ξανά)
  moved?: MovedProps;   // «Το αρχείο άλλαξε» (cellMapMoved.ts)
  grow?: GrowProps;     // «Πρόσθεσε στο έντυπο…» (cellMapGrow.ts)
  bk?: HkBack;          // η πίσω σελίδα (cellMapBack.ts)
  side?: unknown;       // η οθόνη ενός άλλου φύλλου του αρχείου (HkSideBody): μπαίνει στη θέση της καρτέλας «Τι μπαίνει πού»
}
// all: όλα τα κελιά του χάρτη, σε όλα τα φύλλα· props: οι προτάσεις της πίσω σελίδας για το φύλλο που φαίνεται· put: βάζει κελιά της πίσω σελίδας
export interface HkBack { all: MapSlot[]; props: MapSlot[]; put(add: MapSlot[]): void; note: BackNoteProps }
export function HkMapBody(p: HkBodyProps) {
  const { model, st, d, props, tab, moved: mv } = p; const sh = sheetOf(model); const was = !!mv && mv.was && !!mv.pvWas;
  const slots = hkSlots(d, sh); const cross = crossCells(d.heads, sh); const propCells = hkPropCells(d, props, sh); const ask = askHeads(d.heads, sh); const cover = hkCoverShown(d, props, sh, st); const why = hkWhyNot(d, sh, st, p.trial?.refused);
  const marks: Record<string, 'ok' | 'prop' | 'bad' | 'head'> = {};
  for (const x of p.bk?.props || []) marks[x.ref] = 'prop'; for (const x of propCells) marks[x.ref] = 'prop'; for (const h of props) marks[h.ref] = 'prop'; for (const x of slots) marks[x.ref] = 'ok'; for (const a of ask) marks[a.ref] = 'bad'; for (const h of d.heads) marks[h.ref] = 'head';
  const one = p.sel.length === 1 ? p.sel[0] : ''; const isHead = !!one && (isLabel(model.texts[one]) || d.heads.some(h => h.ref === one)) && !slotAt(slots.filter(x => x.t === 'count'), one);
  const started = propCells.length > 0 || slots.some(x => x.t === 'count'); const left = started ? cover.rows.length + cover.cols.length : 0;
  return html`<div className="tm cmap">
    <div className="tm__sum">${mv && html`<${Badge} tone="warn">Το αρχείο άλλαξε<//>`}<${Badge} tone="ok">${p.bk ? p.bk.all.length : slots.length} κελιά στον χάρτη<//><${Badge}>${d.heads.length} επικεφαλίδες<//>${props.length > 0 && html`<${Badge} tone="warn">${props.length} προτάσεις για έλεγχο<//>`}${ask.length > 0 && html`<${Badge} tone="bad">${ask.length === 1 ? '1 ετικέτα θέλει απάντηση' : ask.length + ' ετικέτες θέλουν απάντηση'}<//>`}${left > 0 && html`<${Badge} tone="bad">${left} γραμμές ή καταστάσεις χωρίς κελί<//>`}</div>
    <${Tabs} value=${tab} onChange=${p.onTab} items=${[{ value: 'map', label: '1. Τι μπαίνει πού' }, { value: 'check', label: '2. Έλεγχος με πραγματική μέρα' }]}/>
    ${tab === 'map' && p.side}
    ${tab === 'map' && !p.side && html`<div className="cmap__cols">
      <div className="cmap__left">
        <div className="cmap__bar"><span className="tm__help">Τα πράσινα κελιά δείχνουν τους αριθμούς της ${dmy(p.date)}.</span>
          <${Segmented} small=${true} label="Μέγεθος εικόνας" value=${p.zoom} onChange=${p.onZoom} items=${[{ value: 'fit', label: 'Όλη η σελίδα' }, { value: 'full', label: 'Μεγάλο' }]}/><${WasSwitch} mv=${mv}/></div>
        ${was ? html`<${SheetPic} key="was" pv=${mv!.pvWas} marks=${wasMarks(mv!.moved)} values=${NO_VALUES} sel=${NO_SEL} onSel=${noSel} zoom=${p.zoom}/>`
          : html`<${SheetPic} key="now" pv=${model.pv} marks=${marks} values=${p.values} sel=${!p.sel.length && mv ? mv.look : p.sel} onSel=${p.onSel} zoom=${p.zoom}/>`}
        ${was ? html`<p className="cmap__legend"><span className="cmap__sw" style=${{ background: TINT.ok }}></span> Εδώ έγραφε η εφαρμογή πριν από την αλλαγή του αρχείου. Η εικόνα αυτή δεν αλλάζει.</p>` : html`<p className="cmap__legend"><span className="cmap__sw" style=${{ background: TINT.head }}></span> Επικεφαλίδα που απάντησες <span className="cmap__sw" style=${{ background: TINT.ok }}></span> Κελί του χάρτη <span className="cmap__sw" style=${{ background: TINT.prop }}></span> Πρόταση της εφαρμογής <span className="cmap__sw" style=${{ background: TINT.bad }}></span> Θέλει απάντηση <span className="cmap__sw"></span> Δεν αλλάζει</p>`}
      </div>
      ${isHead ? html`<${HeadPanel} key=${one} model=${model} st=${st} d=${d} props=${props} ask=${ask.find(a => a.ref === one)} refCell=${one} date=${p.date} setHead=${p.setHead} setOwn=${p.setOwn} onBack=${() => p.onSel([], false)} grow=${p.grow}/>`
        : p.sel.length ? html`<${CellPanel} key=${sortRefs(p.sel)[0]} model=${model} st=${st} d=${d} cross=${cross} propCells=${propCells} sel=${p.sel} date=${p.date} setOwn=${p.setOwn} back=${p.back} onBack=${() => p.onSel([], false)} bk=${p.bk}/>`
        : html`<${Summary} model=${model} st=${st} d=${d} props=${props} propCells=${propCells} ask=${ask} cover=${cover} started=${started} why=${why} acceptAll=${p.acceptAll} onPick=${(ref: string) => p.onSel([ref], false)} setSkip=${p.setSkip} setZero=${p.setZero} moved=${mv} grow=${p.grow} bk=${p.bk}/>`}
    </div>`}
    ${tab === 'check' && html`<div className="cmap__cols">
      <div className="cmap__left">
        <div className="cmap__bar"><label className="field__label" htmlFor="hm-date">Δοκιμή με τη μέρα</label><${DateField} id="hm-date" className="ui-input" value=${p.date} onChange=${(e: P) => e.target.value && p.onDate(e.target.value)}/>
          <${Button} size="sm" variant="outline" onClick=${() => p.onDate(addDays(p.date, -1))}>‹ Προηγούμενη<//><${Button} size="sm" variant="outline" onClick=${() => p.onDate(addDays(p.date, 1))}>Επόμενη ›<//>${p.busy && html`<span className="realpv__busy" role="status">Γεμίζει…</span>`}</div>
        ${p.trialErr ? html`<${Alert} tone="bad"><span>${p.trialErr}</span><//>` : p.trial ? html`<${RealPreview} key=${p.date + ':' + p.trial.written} req=${{ kind: 'hkai', date: p.date }} initial=${p.trial.pv}/>` : html`<p className="note">Γεμίζει το έντυπο για τις ${dmy(p.date)}…</p>`}
      </div>
      <div className="cmap__panel">
        <p className="tm__help">Έτσι θα βγει το αρχείο. Τίποτα δεν έχει αποθηκευτεί ακόμα και το αρχείο σου δεν αλλάζει. Οι τύποι του εντύπου (σύνολα) υπολογίζονται όταν το ανοίξεις στο Excel.</p>
        ${p.trial && html`<${Alert} tone=${p.trial.refused.length ? 'warn' : 'ok'}><span><b>${p.trial.written} κελιά γράφτηκαν.</b> Κανένα άλλο κελί δεν άλλαξε.</span><//>`}
        ${p.trial && p.trial.refused.length > 0 && html`<${Alert} tone="bad"><div><b>Κελιά που δεν γράφονται</b><ul className="tm__issues">${p.trial.refused.map((x, i) => html`<li key=${i}>${x.ref}: ${x.why}</li>`)}</ul><small>Βγάλ' τα από τον χάρτη ή διάλεξε άλλο κελί.</small></div><//>`}
        ${props.length > 0 && html`<${Alert} tone="warn"><span>${props.length} προτάσεις δεν τις έχεις δεχτεί: τα κελιά τους δεν γράφονται.</span><${Button} size="sm" variant="outline" onClick=${() => p.onTab('map')}>Δες τες<//><//>`}
        ${p.trial && p.trial.warnings.length > 0 && html`<${Alert} tone="warn"><div><b>Για τις ${dmy(p.date)}</b><ul className="tm__issues">${p.trial.warnings.slice(0, 12).map((w, i) => html`<li key=${i}>${w}</li>`)}${p.trial.warnings.length > 12 ? html`<li>… και ${p.trial.warnings.length - 12} ακόμα</li>` : null}</ul></div><//>`}
        ${why ? html`<${Alert} tone="warn"><span>Η «Αποθήκευση και χρήση» δεν ανοίγει ακόμα. ${why}.</span><${Button} size="sm" variant="outline" onClick=${() => p.onTab('map')}>Πήγαινε<//><//>` : p.trial && html`<${Alert} tone="ok"><span>Ο χάρτης είναι πλήρης. Πάτα «Αποθήκευση και χρήση».</span><//>`}
      </div>
    </div>`}
  </div>`;
}

// ------------------------------------------------------------------ το παράθυρο
export function HkMapDialog({ file, onClose, onSaved }: { file?: string; onClose(): void; onSaved?(): void }) {
  const { state, today, refresh } = useStore(); const toast = useToast(); const st = state.settings;
  const [model, setModel] = useState<MapScreen | null>(null); const [err, setErr] = useState('');
  const [d, setD] = useState<HkDraft>(HK_DRAFT0); const [props, setProps] = useState<MapHead[]>([]); const [dirty, setDirty] = useState(false);
  const [tab, setTab] = useState<MapTab>('map'); const [sel, setSel] = useState<string[]>([]); const [zoom, setZoom] = useState<'fit' | 'full'>('fit');
  const [date, setDate] = useState<ISODate>(today); const [trial, setTrial] = useState<MapTried | null>(null); const [trialErr, setTrialErr] = useState(''); const [busy, setBusy] = useState(false); const seq = useRef(0);
  const mvd = useMoved();   // «Το αρχείο άλλαξε»
  const [ops, setOps] = useState<RowOp[]>([]); const [growBusy, setGrowBusy] = useState(false);   // «Πρόσθεσε στο έντυπο…»
  // πίσω σελίδα (βήμα 5γ): side = τα κελιά των άλλων φύλλων (με το όνομα του φύλλου τους)· bprops = οι προτάσεις (του φύλλου του χάρτη χωρίς όνομα φύλλου)·
  // view = το άλλο φύλλο που φαίνεται ('' = το φύλλο του χάρτη)· sideM = η εικόνα και τα κείμενά του
  const [side, setSide] = useState<MapSlot[]>([]); const [bprops, setBprops] = useState<MapSlot[]>([]); const [view, setView] = useState(''); const [sideM, setSideM] = useState<MapScreen | null>(null); const [sideBusy, setSideBusy] = useState(false); const sideSeen = useRef(new Set<string>());
  const load = (sheet?: string, moveTo?: boolean) => {
    setModel(null); setErr(''); setView(''); setSideM(null); sideSeen.current = new Set();
    window.api.mapModel('hkai', { file, ...(sheet ? { sheet } : {}), ...(moveTo ? { moveTo } : {}) }).then(m => {
      if (!m.ok) { setErr(m.error); return; }
      const d0 = hkDraftOf(m.saved && m.saved.sheet === m.sheet ? m.saved : null, sheetOf(m)); const done = new Set(d0.heads.map(h => h.ref));
      const side0 = (m.saved && m.saved.sheet === m.sheet ? m.saved.slots : []).filter(x => x.sheet);
      setSide(side0); setBprops(freshBack(m.props.filter(x => !x.sheet), [...hkSlots(d0, sheetOf(m)), ...side0], d0.skip));
      setModel(m); setD(d0); setOps(m.ops || []); setProps((m.heads || []).filter(h => !done.has(h.ref))); setSel([]); setTrial(null); setDirty(!!m.moved && !m.moved.seen && !m.moved.gone); setTab('map'); mvd.reset(m);
    }, e => setErr('Δεν διαβάστηκε το αρχείο: ' + (e?.message || e)));
  };
  useEffect(() => { load(); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const sh = useMemo(() => (model ? sheetOf(model) : { texts: {}, fx: [] }), [model]);
  const edit = (f: (x: HkDraft) => HkDraft) => { setDirty(true); setTrial(null); setD(x => hkPrune(f(x), sh, st)); };
  // μια ετικέτα γίνεται επικεφαλίδα (ή παύει να είναι, h: null)· κελί «ένα ένα» στο ίδιο κελί φεύγει
  const setHead = (ref: string, h: MapHead | null) => { setBprops(l => l.filter(y => y.sheet || y.ref !== ref)); edit(x => ({ ...x, heads: [...x.heads.filter(y => y.ref !== ref), ...(h ? [h] : [])], own: dropSlots(x.own, [ref]) })); setProps(l => l.filter(y => y.ref !== ref)); setSel([]); };
  // κελιά «ένα ένα»: add μπαίνουν (και παύουν να είναι επικεφαλίδες ή βγαλμένα), drop βγαίνουν από τον χάρτη (και οι διασταυρώσεις τους, και η επικεφαλίδα αν ήταν)
  const setOwn = (add: MapSlot[], drop: string[]) => {
    const refs = [...add.map(x => x.ref), ...drop];
    edit(x => ({ ...x, heads: x.heads.filter(h => !refs.includes(h.ref)), own: putSlots(dropSlots(x.own, drop), add), off: [...new Set([...x.off.filter(a => !add.some(y => y.ref === a)), ...drop])] }));
    setProps(l => l.filter(y => !refs.includes(y.ref))); setBprops(l => l.filter(y => y.sheet || !refs.includes(y.ref))); setSel([]);
  };
  const back = (refs: string[]) => { edit(x => ({ ...x, own: dropSlots(x.own, refs), off: x.off.filter(a => !refs.includes(a)) })); setSel([]); };
  const acceptAll = () => { edit(x => ({ ...x, heads: [...x.heads, ...props.filter(h => !x.heads.some(y => y.ref === h.ref))] })); setProps([]); };
  const setSkip = (keys: string[] | null) => edit(x => ({ ...x, skip: keys ? [...new Set([...x.skip, ...keys])] : [] }));
  // ---- πίσω σελίδα και άλλα φύλλα
  const main = model?.sheet || ''; const allSlots = useMemo(() => [...hkSlots(d, sh), ...side], [d, sh, side]);
  // βάζει κελιά στο φύλλο που φαίνεται (add: χωρίς όνομα φύλλου). Μονό στοιχείο που είχε άλλο κελί: το παλιό φεύγει. Το στοιχείο παύει να είναι «δεν μπαίνει» και οι άλλες προτάσεις του φεύγουν.
  const putBack = (add: MapSlot[]) => {
    const stored = view ? add.map(x => ({ ...x, sheet: view })) : add; const old = backOld(allSlots, stored); const mainOld = old.filter(x => !x.sheet).map(x => x.ref);
    const keys = new Set(add.filter(x => x.t === 'back').map(x => backKey((x as MapSlot & { t: 'back' }).item)));
    if (!view) setOwn(add, []);
    edit(x => ({ ...x, own: dropSlots(x.own, mainOld), skip: x.skip.filter(k => !(k.startsWith(BACK_SKIP) && keys.has(k.slice(BACK_SKIP.length) as BackItem))) }));
    setSide(l => [...l.filter(y => !old.some(o => o.sheet === y.sheet && o.ref === y.ref) && !(view && y.sheet === view && add.some(a => a.ref === y.ref))), ...(view ? stored : [])]);
    setBprops(l => l.filter(y => !(y.t === 'back' && keys.has(backKey(y.item))) && !((y.sheet || '') === view && add.some(a => a.ref === y.ref)))); setSel([]);
  };
  const dropSide = (refs: string[]) => { edit(x => x); setSide(l => l.filter(y => !(y.sheet === view && refs.includes(y.ref)))); setSel([]); };
  const viewProps = viewSlots(bprops, main, view || main).filter(x => !x.sheet);   // οι προτάσεις του φύλλου που φαίνεται, χωρίς όνομα φύλλου
  const acceptBack = () => putBack(viewProps);
  const showSide = (name: string) => {
    setSel([]); setTrial(null); if (!name || !model) { setView(''); setSideM(null); return; }
    setSideBusy(true);
    window.api.mapModel('hkai', { file, sheet: name, side: true }).then(m => {
      setSideBusy(false); if (!m.ok) { toast({ tone: 'bad', title: 'Δεν έγινε.', text: m.error }); return; }
      setSideM(m); setView(name);
      if (!sideSeen.current.has(name)) { sideSeen.current.add(name); setBprops(l => [...l, ...freshBack(m.props.filter(x => !x.sheet), viewSlots(allSlots, main, name), d.skip).map(x => ({ ...x, sheet: name }))]); }
    }, e => { setSideBusy(false); toast({ tone: 'bad', title: 'Δεν έγινε.', text: String(e?.message || e) }); });
  };
  const note: BackNoteProps = { all: allSlots, props: viewProps, waiting: [...bprops.filter((x): x is MapSlot & { t: 'back' } => x.t === 'back').map(x => backKey(x.item)), ...backOff(st)], skip: d.skip, others: !!model && model.sheets.length > 1, onAccept: acceptBack, onSkip: keys => setSkip(keys) };
  const bk: HkBack = { all: allSlots, props: view ? [] : viewProps, put: putBack, note };
  const setZero = (on: boolean) => edit(x => ({ ...x, zero: on }));
  // νέα γραμμή ή στήλη (ή η αναίρεσή της): το main δίνει την εικόνα και τα κείμενα του εντύπου μετά την αλλαγή· μόνο τότε αλλάζει το πρόχειρο (αν δεν γίνεται, μένει όπως ήταν)
  const reGrow = (next: RowOp[], shift: Shift, fresh: boolean, text: string, pick?: string) => {
    if (!model || growBusy) return; setGrowBusy(true);
    window.api.mapModel('hkai', { file, sheet: model.sheet, ops: next }).then(m => {
      setGrowBusy(false);
      if (!m.ok) { toast({ tone: 'bad', title: 'Δεν έγινε.', text: m.error }); return; }
      const now = sheetOf(m);
      // προτάσεις: οι παλιές ακολουθούν τις γραμμές τους· ό,τι διαβάζει η εφαρμογή στη νέα γραμμή ή στήλη (ο τίτλος της) είναι νέα πρόταση
      const add = fresh ? (m.heads || []).filter(h => refAfter(backOp(next[next.length - 1]), h.ref) == null) : [];
      setModel(m); setOps(next); setDirty(true); setTrial(null); setD(x => hkPrune(hkShift(x, shift), now, st)); setProps(l => [...shiftHeads(l, shift), ...add]); setBprops(l => shiftSlots(l, shift));
      mvd.shift(shift); setSel(pick ? [pick] : []); toast({ text });
    }, e => { setGrowBusy(false); toast({ tone: 'bad', title: 'Δεν έγινε.', text: String(e?.message || e) }); });
  };
  const growOp = (op: RowOp, pick: string) => reGrow([...ops, op], op, true, (op.t === 'col' ? 'Μπήκε νέα στήλη' : 'Μπήκε νέα γραμμή') + '. Πες τι μετρά η ετικέτα της.', pick);
  const undoGrow = () => { const op = ops[ops.length - 1]; if (op) reGrow(ops.slice(0, -1), backOp(op), false, 'Το έντυπο γύρισε όπως ήταν πριν από την τελευταία αλλαγή.'); };
  const copyOut = () => {
    if (!model) return;
    window.api.mapCopy('hkai', { ...(file ? { file } : {}), sheet: model.sheet, ops }).then(r => { if (!r) return; if (!r.ok) toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error }); else toast({ text: 'Αποθηκεύτηκε αντίγραφο με τις αλλαγές: ' + r.file }); }, e => toast({ tone: 'bad', title: 'Δεν έγινε.', text: String(e?.message || e) }));
  };
  const onSel = (refs: string[], add: boolean) => { mvd.clearLook(); setSel(cur => (add ? (refs.length === 1 && cur.includes(refs[0]) ? cur.filter(a => a !== refs[0]) : [...new Set([...cur, ...refs])]) : refs)); };
  const moved = model ? mvd.props(model, () => setSel([]), () => load(model.sheet, true)) : undefined;
  // τι δείχνουν τα κελιά του χάρτη και των προτάσεων στην εικόνα: ο αριθμός της μέρας (ή το κείμενο)
  const values = useMemo(() => {
    const out: Record<string, string> = {}; if (!model) return out;
    const all: MapSlot[] = [...hkPropCells(d, props, sh).map((x): MapSlot => ({ ref: x.ref, t: 'count', row: x.row, col: x.col })), ...hkSlots(d, sh)];
    for (const v of mapValues(state, date, { id: '', kind: 'hkai', name: '', sheet: model.sheet, hash: model.hash, done: true, slots: all })) out[v.ref] = v.value == null ? '' : upper(String(v.value));
    return { ...out, ...backValues(bprops), ...backValues(allSlots) };
  }, [model, d, props, date, state, sh, bprops, allSlots]);
  const grow: GrowProps = { ops, notes: model?.opNotes || [], busy: growBusy, onGrow: growOp, onUndo: undoGrow, onCopy: copyOut, onShow: refs => setSel(refs) };
  const req = () => ({ ...(file ? { file } : {}), sheet: model!.sheet, phase: model!.phase, slots: allSlots, skip: d.skip, heads: d.heads, ...(ops.length ? { ops } : {}) });
  const runTry = (day: ISODate) => {
    if (!model) return; const n = ++seq.current; setBusy(true); setTrialErr('');
    window.api.mapTry('hkai', { ...req(), date: day, ...(view ? { view } : {}) }).then(r => { if (n !== seq.current) return; setBusy(false); if (!r.ok) { setTrial(null); setTrialErr(r.error); } else setTrial(r); }, e => { if (n === seq.current) { setBusy(false); setTrialErr(String(e?.message || e)); } });
  };
  const goTab = (t: MapTab) => { setTab(t); setSel([]); if (t === 'check' && !trial) runTry(date); };
  const onDate = (day: ISODate) => { setDate(day); if (tab === 'check') runTry(day); };
  const save = async (done: boolean) => {
    if (!model) return; const r = await window.api.mapSave('hkai', { ...req(), done });
    if (!r.ok) { toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error }); return; }
    await refresh(); setDirty(false); toast({ text: done ? 'Αποθηκεύτηκε. Το έντυπο γεμίζει πια με τον χάρτη: γράφονται μόνο τα κελιά του.' : mvd.on ? MOVED_LATER_DONE : 'Αποθηκεύτηκε για αργότερα. Μέχρι να τελειώσει ο χάρτης, το έντυπο αυτό δεν βγαίνει.' }); onSaved?.(); onClose();
  };
  const slotsN = model ? allSlots.length : 0; const why = model ? movedWhy(moved) || hkWhyNot(d, sh, st, trial?.refused) : 'Διαβάζεται το αρχείο';
  return html`<${Dialog} size="xl" title="Χάρτης προτύπου: ΗΚΑΙ" description=${model ? model.name + ' · φύλλο «' + model.sheet + '»' : ''} onClose=${onClose} dirty=${dirty}
    footer=${html`<span className="tm__foot">Η εφαρμογή γράφει μόνο στα κελιά του χάρτη. Τα κείμενα και οι τύποι του αρχείου σου δεν αλλάζουν ποτέ.</span>
      <${Button} variant="outline" disabled=${!model || !slotsN} why="Ο χάρτης δεν έχει κανένα κελί" data-tip=${mvd.on ? MOVED_LATER : 'Ο χάρτης μένει μισός. Μέχρι να τον τελειώσεις, το έντυπο αυτό δεν βγαίνει.'} onClick=${() => save(false)}>Αποθήκευση για αργότερα<//>
      <${Button} disabled=${!!why} why=${why || undefined} onClick=${() => save(true)}>Αποθήκευση και χρήση<//>`}>
    ${model && model.sheets.length > 1 && html`<div className="field-row"><div className="field" style=${{ maxWidth: '280px' }}><label className="field__label" htmlFor="hm-sh">Φύλλο της μπροστινής σελίδας</label>
      <${Select} id="hm-sh" className="ui-input" value=${model.sheet} onChange=${(e: P) => load(e.target.value)}>${model.sheets.map(n => html`<option key=${n} value=${n}>${n}</option>`)}<//></div>
      <${SideSelect} sheets=${model.sheets} main=${model.sheet} value=${view} slots=${side} busy=${sideBusy} onChange=${showSide}/></div>`}
    ${err ? html`<${Alert} tone="bad"><span>${err}</span><//>` : !model ? html`<p className="note">Διαβάζεται το αρχείο…</p>`
      : html`<${HkMapBody} model=${model} st=${st} d=${d} props=${props} tab=${tab} sel=${sel} zoom=${zoom} date=${date} values=${values} trial=${trial} trialErr=${trialErr} busy=${busy}
          onTab=${goTab} onSel=${onSel} onZoom=${setZoom} onDate=${onDate} setHead=${setHead} setOwn=${setOwn} back=${back} acceptAll=${acceptAll} setSkip=${setSkip} setZero=${setZero} moved=${moved} grow=${grow} bk=${bk}
          side=${view && sideM ? html`<${HkSideBody} model=${sideM} main=${model.sheet} slots=${viewSlots(allSlots, model.sheet, view)} props=${viewProps} note=${note} sel=${sel} zoom=${zoom} date=${date} onSel=${onSel} onZoom=${setZoom} put=${putBack} drop=${dropSide}/>` : null}/>`}
  <//>`;
}
