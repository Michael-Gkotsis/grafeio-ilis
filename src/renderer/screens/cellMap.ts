// «Χάρτης…» για τα έντυπα υπηρεσιών ΑΛΛΗΣ μονάδας (Michael 4/12, βήμα 2 του «Χάρτη προτύπου»): ο χρήστης βλέπει το φύλλο όπως τυπώνεται, διαλέγει κελιά
// (κλικ, Ctrl+κλικ ή σύρσιμο) και λέει τι γράφει εκεί η εφαρμογή: το άτομο μιας θέσης υπηρεσίας, το άτομο μιας κατάστασης (Νοσοκομείο…), κείμενο με τη μέρα, ή τίποτα.
// Κίτρινα = προτάσεις της εφαρμογής (από την παλιά ανίχνευση): μπαίνουν στον χάρτη μόνο όταν τις δεχτείς. Πράσινα = τα έχεις επιβεβαιώσει.
// Καρτέλα «Έλεγχος»: το έντυπο γεμάτο για μια πραγματική μέρα (ο ίδιος κώδικας με την εξαγωγή) και όσα λείπουν και από τις δύο πλευρές.
// «Αποθήκευση και χρήση» ανοίγει μόνο όταν κάθε θέση της εφαρμογής έχει κελί ή απάντηση «δεν μπαίνει σε αυτό το έντυπο».
// Γραμμές του εντύπου (βήμα 2γ, cellMapRows.ts): «Αντίγραψε» και «Σβήσε» γραμμές για νέα υπηρεσία, νέα λίστα ή υπηρεσία που η μονάδα δεν έχει. Μετά από κάθε
// αλλαγή το main δίνει τη νέα εικόνα και τα κελιά του πρόχειρου ακολουθούν τις γραμμές τους (shiftSlots)· «Κείμενο» › «Άδειο κελί» σβήνει σταθερό κείμενο του εντύπου.
// «Το αρχείο άλλαξε» (βήμα 4α, cellMapMoved.ts): όταν το αρχείο δεν είναι πια αυτό που είχε τον χάρτη, η οθόνη ανοίγει με τον χάρτη στις νέες θέσεις και το λέει.
// Λίστες ονομάτων και άλλα φύλλα (βήμα 5, cellMapLists.ts): «Άτομο λίστας» = εξοδούχοι, παραμένοντες, καταστάσεις, θάλαμοι, με όποιες στήλες έχει το έντυπο· λίστα που
// παίρνει νέες γραμμές (Draft.grow)· «Άλλο φύλλο του αρχείου» = η οθόνη δείχνει άλλο φύλλο και δουλεύει με τα κελιά όπως τα βλέπει αυτό (cellMapEdit.ts viewSlots).
// Αρχείο Εξοδούχων (βήμα 5β, form 'outs'): η ίδια οθόνη χωρίς θέσεις υπηρεσιών και χωρίς φάση· οι προτάσεις είναι οι λίστες που βρίσκει η ανίχνευση (main/cellMapOuts.ts).
// CellMapBody: μόνο εμφάνιση (τεστ χωρίς DOM)· CellMapDialog: φορτώνει το αρχείο, κρατά το πρόχειρο, δοκιμάζει και αποθηκεύει (window.api.mapSave → εντολή setCellMap).
import { useEffect, useMemo, useRef, useState } from 'react';
import { html, Alert, Badge, Button, Dialog, Segmented, Tabs, useToast } from '../ui';
import { Select } from '../select';
import { DateField } from '../common';
import { useStore } from '../store';
import { PAGE_CSS } from '../pageCss';
import { RealPreview } from '../realPreview';
import { addDays, dmy, type ISODate } from '../../shared/dates';
import { stateOn } from '../../shared/rules';
import { upper } from '../../shared/text';
import { listGroups, listLabel } from '../../shared/cellMapLists';
import { MAP_WORDS, SEAT_PARTS, listRank, mapText, mapValues, type MapSlot, type RowOp, type SeatPart } from '../../shared/cellMap';
import { PART_LABEL, backOp, boxRefs, deadSeats, dropSlots, freeSeats, goneSlots, liveGrow, liveSkip, mapCheck, mapServices, putSlots, rowsText, shiftSlots, slotAt, slotLabel, sortRefs, textWithDay, unviewSlots, viewSlots, type Shift, type SvcOpt } from '../../shared/cellMapEdit';
import { RowsBox, RowsNote, opsText, type RowsProps } from './cellMapRows';
import { ListForm, ListsNote, OutsHint, PART_SHORT, SideNote, SideSelect, type ListGroups } from './cellMapLists';
import { MOVED_LATER, MOVED_LATER_DONE, MovedBox, WasSwitch, movedWhy, useMoved, wasMarks, type MovedProps } from './cellMapMoved';
import type { FormKind } from '../../shared/sources';
import type { MapScreen, MapTried } from '../../shared/api';
type P = any;

export type MapTab = 'map' | 'check';
export type Show = 'seats' | 'day';
export interface Draft { slots: MapSlot[]; props: MapSlot[]; skip: string[]; ops?: RowOp[]; grow?: string[] }   // ops: οι αλλαγές γραμμών ως τώρα (τα κελιά μετρούν μετά από αυτές)· grow: λίστες που παίρνουν νέες γραμμές
export const WORD_LABEL: Record<string, string> = { '{date}': 'Ημερομηνία 16/11/2026', '{dateLong}': 'Ημερομηνία 16 ΝΟΕΜΒΡΙΟΥ 2026', '{weekday}': 'Ημέρα (ΔΕΥΤΕΡΑ)' };
// χρώματα πάνω στο χαρτί (πάντα άσπρο, και στο σκούρο θέμα): πράσινο = στον χάρτη, κίτρινο = πρόταση, κόκκινο = δεν γράφτηκε, πλαίσιο = επιλεγμένο
export const TINT = { ok: 'rgba(46,160,67,.26)', prop: 'rgba(240,180,0,.38)', bad: 'rgba(255,64,110,.34)', head: 'rgba(56,132,255,.28)' };   // head: επικεφαλίδα που απάντησε ο χρήστης (χάρτης ΗΚΑΙ, cellMapHk.ts)
const PIC_CSS = 'td[data-a]{cursor:cell}td[data-v]>.x{display:none}td[data-v]::after{content:attr(data-v);display:block;font-size:.86em;line-height:1.15;text-align:center;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}';
const tint = (refs: string[], c: string) => (refs.length ? refs.map(a => 'td[data-a="' + a + '"]').join(',') + '{background-image:linear-gradient(' + c + ',' + c + ')}' : '');
const short = (x: MapSlot, svcs: SvcOpt[], date: ISODate, rank: (x: { state: string; i: number }) => number): string => {
  if (x.t === 'text') return upper(mapText(x.text, date));
  if (x.t === 'count' || x.t === 'back') return '';
  const tail = x.part === 'who' || x.part === 'name' ? '' : ' (' + PART_SHORT[x.part] + ')';
  if (x.t === 'list') return listLabel(x.state).replace(/ \(.*$/, '') + ' ' + (rank(x) + 1) + tail;
  for (const v of svcs) { const p = v.seats.find(y => y.k === x.k); if (p) return p.label + tail; }
  return '(' + x.k + ')';
};

// ------------------------------------------------------------------ η εικόνα του φύλλου: οι σελίδες όπως τυπώνονται, με κελιά που πατιούνται
// marks: κελί → χρώμα· values: κελί → τι δείχνει στη θέση του κειμένου του· sel: επιλεγμένα· onSel(refs, add): add = προστίθενται στην επιλογή (Ctrl/Shift)
export function SheetPic({ pv, marks, values, sel, onSel, zoom }: { pv: MapScreen['pv']; marks: Record<string, 'ok' | 'prop' | 'bad' | 'head'>; values: Record<string, string>; sel: string[]; onSel(refs: string[], add: boolean): void; zoom: 'fit' | 'full' }) {
  const host = useRef<HTMLDivElement>(null); const root = useRef<ShadowRoot | null>(null); const drag = useRef<{ from: string; add: boolean } | null>(null);
  const onSelRef = useRef(onSel); onSelRef.current = onSel;
  const page = pv.sheets[0]; const [pg, setPg] = useState(1); const pages = (page?.html.match(/<div class="pg[ "]/g) || []).length;
  useEffect(() => {
    const el = host.current; if (!el) return; if (!root.current) root.current = el.attachShadow({ mode: 'open' });
    const r = root.current; r.innerHTML = '<style>' + PAGE_CSS + pv.css + PIC_CSS + '</style><style id="tint"></style><div class="wrap">' + (page?.html || '') + '</div>';
    r.querySelectorAll('.pg').forEach((p, k, all) => { (p as HTMLElement).hidden = all.length > 1 && k !== pg - 1; });
    const cellOf = (e: Event) => ((e.target as Element | null)?.closest?.('td[data-a]') as HTMLElement | null)?.getAttribute('data-a') || null;
    const has = (a: string) => !!r.querySelector('td[data-a="' + a + '"]');
    const down = (e: Event) => { const a = cellOf(e); if (!a) return; const m = e as MouseEvent; e.preventDefault(); drag.current = { from: a, add: m.ctrlKey || m.metaKey || m.shiftKey }; onSelRef.current([a], drag.current.add); };
    const over = (e: Event) => { const d = drag.current; const a = cellOf(e); if (!d || !a) return; onSelRef.current(boxRefs(d.from, a, has), d.add); };
    const up = () => { drag.current = null; };
    r.addEventListener('mousedown', down); r.addEventListener('mouseover', over); window.addEventListener('mouseup', up);
    return () => { r.removeEventListener('mousedown', down); r.removeEventListener('mouseover', over); window.removeEventListener('mouseup', up); };
  }, [pv, pg]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const r = root.current, el = host.current; if (!r || !el) return;
    const w = r.querySelector('.wrap') as HTMLElement | null, p = r.querySelector('.pg:not([hidden])') as HTMLElement | null;
    if (w) (w.style as unknown as { zoom: string }).zoom = p && zoom === 'fit' ? String(Math.min(1, (el.clientWidth - 4) / p.offsetWidth)) : '1';
  }, [pv, pg, zoom]);
  useEffect(() => {
    const r = root.current; if (!r) return; const by = (c: string) => Object.keys(marks).filter(a => marks[a] === c);
    const st = r.getElementById('tint'); if (st) st.textContent = tint(by('ok'), TINT.ok) + tint(by('prop'), TINT.prop) + tint(by('bad'), TINT.bad) + tint(by('head'), TINT.head) + (sel.length ? sel.map(a => 'td[data-a="' + a + '"]').join(',') + '{outline:3px solid #111;outline-offset:-3px}' : '');
    r.querySelectorAll('td[data-a]').forEach(td => { const v = values[td.getAttribute('data-a') || '']; if (v == null) td.removeAttribute('data-v'); else td.setAttribute('data-v', v); });
  }, [pv, pg, marks, values, sel]);
  return html`<div className="cmap__pic">
    ${pages > 1 && html`<div className="rep-pvbar"><span className="rep-pvbar__pg"><${Button} size="icon" variant="ghost" aria-label="Προηγούμενη σελίδα" disabled=${pg <= 1} onClick=${() => setPg(pg - 1)}>‹<//><span role="status">${'Σελίδα ' + pg + ' από ' + pages}</span><${Button} size="icon" variant="ghost" aria-label="Επόμενη σελίδα" disabled=${pg >= pages} onClick=${() => setPg(pg + 1)}>›<//></span></div>`}
    <div className="rep-pv cmap__paper"><div ref=${host} className="rep-pv__page"></div></div>
  </div>`;
}

// ------------------------------------------------------------------ το πλαίσιο δεξιά: τι μπαίνει στα επιλεγμένα κελιά
type Kind = 'svc' | 'state' | 'text' | 'none';
function SelPanel({ model, svcs, d, sel, date, apply, accept, reject, rows, lists }: P) {
  const outs = model.kind === 'outs';   // αρχείο Εξοδούχων: χωρίς θέσεις υπηρεσιών
  const refs: string[] = sortRefs(sel); const first = slotAt(d.slots, refs[0]) || slotAt(d.props, refs[0]);
  const [kind, setKind] = useState<Kind>(first ? (first.t === 'seat' ? 'svc' : first.t === 'list' ? 'state' : first.t === 'text' ? 'text' : 'svc') : outs ? 'state' : 'svc');
  const svcOf = (k: string) => svcs.find((v: SvcOpt) => v.seats.some(x => x.k === k))?.value;
  // πρώτη επιλογή: η υπηρεσία που έχει ήδη το κελί, αλλιώς η πρώτη που έχει ακόμα θέσεις χωρίς κελί
  const [svc, setSvc] = useState<string>((first?.t === 'seat' && svcOf(first.k)) || mapCheck(svcs, d.slots, d.skip).noCell[0]?.value || svcs[0]?.value || '');
  const [part, setPart] = useState<SeatPart>(first?.t === 'seat' ? first.part : 'name');
  const cur = svcs.find((v: SvcOpt) => v.value === svc) as SvcOpt | undefined;
  // οι θέσεις που προτείνονται για τα κελιά: όσες έχουν ήδη τα κελιά, αλλιώς οι επόμενες ελεύθερες της υπηρεσίας
  const auto = useMemo(() => { if (!cur) return []; const own = refs.map(a => slotAt(d.slots, a)).map(x => (x?.t === 'seat' && cur.seats.some(y => y.k === x.k) && x.part === part ? x.k : '')); if (own.every(Boolean)) return own; return freeSeats(cur, d.slots, part, refs).slice(0, refs.length); }, [svc, part, refs.join(), d.slots]);   // eslint-disable-line react-hooks/exhaustive-deps
  const [picks, setPicks] = useState<Record<string, string>>({}); useEffect(() => setPicks({}), [svc, part, refs.join()]);   // eslint-disable-line react-hooks/exhaustive-deps
  const seatOf = (ref: string, i: number) => (ref in picks ? picks[ref] : auto[i] || '');
  const raw = model.texts[refs[0]] || ''; const [text, setText] = useState(first?.t === 'text' ? first.text : textWithDay(raw) || raw);
  useEffect(() => { const x = slotAt(d.slots, refs[0]) || slotAt(d.props, refs[0]); setText(x?.t === 'text' ? x.text : textWithDay(model.texts[refs[0]] || '') || model.texts[refs[0]] || ''); }, [refs[0]]);   // eslint-disable-line react-hooks/exhaustive-deps
  const fx = refs.filter(a => model.fx.includes(a)); const inMap = refs.filter(a => slotAt(d.slots, a)); const prop = refs.filter(a => !slotAt(d.slots, a) && slotAt(d.props, a));
  const seatsPicked = refs.map((a, i) => ({ ref: a, k: seatOf(a, i) })).filter(x => x.k);
  const dup = new Set(seatsPicked.map(x => x.k)).size < seatsPicked.length;
  return html`<div className="cmap__panel">
    <h3 className="cmap__h">${refs.length === 1 ? 'Κελί ' + refs[0] : refs.length + ' κελιά: ' + refs.slice(0, 6).join(', ') + (refs.length > 6 ? '…' : '')}</h3>
    <ul className="cmap__now">${refs.slice(0, 8).map(a => { const x = slotAt(d.slots, a); const y = slotAt(d.props, a);
      return html`<li key=${a}><b>${a}</b> ${x ? html`<${Badge} tone="ok">${slotLabel(x, svcs, d.slots)}<//>` : y ? html`<${Badge} tone="warn">Πρόταση: ${slotLabel(y, svcs, d.props)}<//>` : model.texts[a] ? html`<span className="muted">κείμενο του εντύπου: «${model.texts[a].slice(0, 40)}»</span>` : html`<span className="muted">άδειο</span>`}</li>`; })}${refs.length > 8 ? html`<li className="muted">… και ${refs.length - 8} ακόμα</li>` : null}</ul>
    ${fx.length > 0 && html`<${Alert} tone="warn"><span>${fx.length === 1 ? 'Το κελί ' + fx[0] + ' έχει τύπο' : 'Τα κελιά ' + fx.join(', ') + ' έχουν τύπο'}: η εφαρμογή δεν γράφει ποτέ πάνω σε τύπο.</span><//>`}
    ${prop.length > 0 && html`<div className="cmap__acts"><${Button} size="sm" onClick=${() => accept(prop)}>Σωστό: δέξου ${prop.length === 1 ? 'την πρόταση' : 'τις ' + prop.length + ' προτάσεις'}<//><${Button} size="sm" variant="ghost" onClick=${() => reject(prop)}>Όχι<//></div>`}
    <p className="cmap__q">Τι γράφει εδώ η εφαρμογή;</p>
    <${Segmented} small=${true} label="Τι γράφει εδώ η εφαρμογή" value=${kind} onChange=${(v: Kind) => setKind(v)} items=${[...(outs ? [] : [{ value: 'svc', label: 'Άτομο υπηρεσίας' }]), { value: 'state', label: 'Άτομο λίστας' }, { value: 'text', label: 'Κείμενο' }, { value: 'none', label: 'Τίποτα' }]}/>
    ${kind === 'svc' && (svcs.length === 0 ? html`<${Alert} tone="warn"><span>Το έντυπο δεν έχει ενεργές υπηρεσίες. Φτιάξε τες στις Ρυθμίσεις › Υπηρεσίες.</span><//>` : html`<div className="cmap__form">
      <div className="field"><label className="field__label" htmlFor="cm-svc">Υπηρεσία της εφαρμογής</label>
        <${Select} id="cm-svc" className="ui-input" value=${svc} onChange=${(e: P) => setSvc(e.target.value)}>${svcs.map((v: SvcOpt) => html`<option key=${v.value} value=${v.value}>${v.label + ' (' + v.seats.length + (v.seats.length === 1 ? ' θέση)' : ' θέσεις)')}</option>`)}<//></div>
      <div className="field"><label className="field__label" htmlFor="cm-part">Τι γράφει από το άτομο</label>
        <${Select} id="cm-part" className="ui-input" value=${part} onChange=${(e: P) => setPart(e.target.value)}>${SEAT_PARTS.map(p => html`<option key=${p} value=${p}>${PART_LABEL[p]}</option>`)}<//></div>
      <div className="cmap__seats">${refs.map((a, i) => html`<label key=${a} className="cmap__seat"><span>${a}</span>
        <${Select} className="ui-input" aria-label=${'Θέση για το κελί ' + a} value=${seatOf(a, i)} onChange=${(e: P) => setPicks({ ...picks, [a]: e.target.value })}><option value="">Καμία θέση</option>${(cur?.seats || []).map(x => html`<option key=${x.k} value=${x.k}>${x.label}</option>`)}<//></label>`)}</div>
      <${Button} disabled=${!seatsPicked.length || dup} why=${dup ? 'Η ίδια θέση είναι σε δύο κελιά' : !seatsPicked.length ? 'Διάλεξε θέση' : undefined} onClick=${() => apply(seatsPicked.map(x => ({ ref: x.ref, t: 'seat', k: x.k, part })))}>Βάλε ${seatsPicked.length === 1 ? 'στο κελί' : 'στα ' + seatsPicked.length + ' κελιά'}<//></div>`)}
    ${kind === 'state' && html`<${ListForm} slots=${d.slots} refs=${refs} first=${first} groups=${lists || NO_ROOMS} apply=${apply} dflt=${outs ? 'out:OUT' : undefined}/>`}
    ${kind === 'text' && html`<div className="cmap__form">
      <div className="field"><label className="field__label" htmlFor="cm-txt">Κείμενο${refs.length > 1 ? ' (το ίδιο σε κάθε κελί)' : ''}</label>
        <input id="cm-txt" className="ui-input" value=${text} onChange=${(e: P) => setText(e.target.value)}/></div>
      <div className="cmap__acts">${MAP_WORDS.map(w => html`<${Button} key=${w} size="sm" variant="outline" onClick=${() => setText((text.replace(/\s+$/, '') + ' ' + w).trim())}>+ ${WORD_LABEL[w]}<//>`)}</div>
      <p className="tm__help">Για τις ${dmy(date)} θα γράψει: <b>${upper(mapText(text, date)) || '(κενό)'}</b></p>
      <div className="cmap__acts"><${Button} disabled=${!text.trim()} why="Γράψε το κείμενο" onClick=${() => apply(refs.map(a => ({ ref: a, t: 'text', text: text.trim() })))}>Βάλε<//>
        <${Button} variant="outline" data-tip="Η εφαρμογή σβήνει ό,τι γράφει το αρχείο σε αυτό το κελί (π.χ. σταθερό όνομα ή ώρες που δεν ισχύουν)" onClick=${() => apply(refs.map(a => ({ ref: a, t: 'text', text: '' })))}>Άδειο κελί<//></div></div>`}
    ${kind === 'none' && html`<div className="cmap__form"><p className="tm__help">Η εφαρμογή δεν γράφει τίποτα σε αυτά τα κελιά: μένουν όπως είναι στο αρχείο.</p>
      <${Button} variant="outline" disabled=${!inMap.length && !prop.length} why="Τα κελιά δεν είναι στον χάρτη" onClick=${() => apply([], refs)}>Βγάλε από τον χάρτη<//></div>`}
    ${rows && html`<${RowsBox} refs=${refs} rows=${rows} outs=${outs}/>`}
  </div>`;
}
// χωρίς επιλογή: τι έχει ο χάρτης ως τώρα και τι λείπει
function Summary({ svcs, d, chk, acceptAll, setSkip, pickSvc, rows, moved, side, setGrow, outs, others }: P) {
  const props = d.props.filter((x: MapSlot) => !x.sheet);   // οι προτάσεις του φύλλου που φαίνεται
  return html`<div className="cmap__panel">
    ${moved && html`<${MovedBox} mv=${moved}/>`}
    ${side && html`<${SideNote} sheet=${side.sheet} main=${side.main}/>`}
    <p className="tm__help">Πάτα ένα κελί στην εικόνα (ή σύρε πάνω σε πολλά, ή Ctrl+κλικ) και πες τι γράφει εκεί η εφαρμογή. Το αρχείο σου δεν αλλάζει.</p>
    ${rows && !outs && html`<p className="tm__help">Νέα υπηρεσία, νέα λίστα ή υπηρεσία του εντύπου που δεν έχεις: διάλεξε κελιά στις γραμμές της και δες «Γραμμές του εντύπου», κάτω από τις επιλογές.</p>`}
    ${props.length > 0 && html`<${Alert} tone="warn"><span><b>${props.length} ${props.length === 1 ? 'πρόταση' : 'προτάσεις'}</b> της εφαρμογής (κίτρινα κελιά). Δες αν κάθε κελί λέει ${outs ? 'τη σωστή λίστα και στήλη' : 'τη σωστή θέση'}.</span><${Button} size="sm" onClick=${acceptAll}>Δέξου ${props.length === 1 ? 'την' : 'τις ' + props.length}<//><//>`}
    ${outs && html`<${OutsHint} slots=${d.slots} others=${!!others}/>`}
    ${chk.noCell.length > 0 && html`<div><h3 className="cmap__h">Η εφαρμογή έχει, το έντυπο όχι</h3><ul className="cmap__miss">${chk.noCell.map((v: P) => html`<li key=${v.value}><span><b>${v.label}</b>: ${v.seats.length === 1 ? '1 θέση' : v.seats.length + ' θέσεις'} χωρίς κελί<small className="muted"> ${v.seats.slice(0, 4).map((x: P) => x.label).join(', ')}${v.seats.length > 4 ? '…' : ''}</small></span>
      <span className="cmap__acts"><${Button} size="sm" variant="outline" onClick=${() => pickSvc(v.value)}>Θα δείξω κελιά<//><${Button} size="sm" variant="ghost" onClick=${() => setSkip(v.seats.map((x: P) => x.k), true)}>Δεν μπαίνει σε αυτό το έντυπο<//></span></li>`)}</ul></div>`}
    ${d.skip.length > 0 && html`<div><h3 className="cmap__h">Δεν μπαίνουν σε αυτό το έντυπο</h3><ul className="cmap__miss">${svcs.filter((v: SvcOpt) => v.seats.some(x => d.skip.includes(x.k))).map((v: SvcOpt) => { const ks = v.seats.filter(x => d.skip.includes(x.k));
      return html`<li key=${v.value}><span><b>${v.label}</b>: ${ks.map(x => x.label).join(', ')}</span><${Button} size="sm" variant="ghost" onClick=${() => setSkip(ks.map(x => x.k), false)}>Μπαίνει<//></li>`; })}</ul></div>`}
    ${!outs && !chk.noCell.length && d.slots.length > 0 && html`<${Alert} tone="ok"><span>Κάθε θέση της εφαρμογής έχει κελί ή απάντηση. Δες την καρτέλα «Έλεγχος».</span><//>`}
    ${setGrow && html`<${ListsNote} slots=${d.slots} grow=${liveGrow(d.grow, d.slots)} setGrow=${setGrow}/>`}
    ${rows && html`<${RowsNote} rows=${rows}/>`}
  </div>`;
}

// ------------------------------------------------------------------ το σώμα της οθόνης (μόνο εμφάνιση)
// η εικόνα «Όπως ήταν» δεν έχει τιμές ούτε επιλογή (σταθερά αντικείμενα: η εικόνα δεν ξαναβάφεται σε κάθε σχεδίαση)
export const NO_VALUES: Record<string, string> = {}; export const NO_SEL: string[] = []; export const noSel = () => {};
const NO_ROOMS: ListGroups = listGroups({ rooms: { n: 0 } } as Parameters<typeof listGroups>[0]);   // χωρίς ρυθμίσεις (τεστ): οι λίστες χωρίς θαλάμους
export interface BodyProps {
  model: MapScreen; svcs: SvcOpt[]; d: Draft; tab: MapTab; sel: string[]; show: Show; zoom: 'fit' | 'full'; date: ISODate; values: Record<string, string>; trial: MapTried | null; trialErr: string; busy: boolean;
  onTab(t: MapTab): void; onSel(refs: string[], add: boolean): void; onShow(s: Show): void; onZoom(z: 'fit' | 'full'): void; onDate(d: ISODate): void;
  apply(add: MapSlot[], drop?: string[]): void; accept(refs: string[]): void; reject(refs: string[]): void; acceptAll(): void; setSkip(ks: string[], on: boolean): void; pickSvc(value: string): void;
  rows?: RowsProps;   // οι γραμμές του εντύπου (χωρίς αυτό η οθόνη δεν δείχνει τα κουμπιά τους)
  moved?: MovedProps;   // «Το αρχείο άλλαξε» (cellMapMoved.ts)
  lists?: ListGroups;   // οι λίστες ονομάτων που προσφέρει το «Άτομο λίστας» (με τους θαλάμους των Ρυθμίσεων)
  setGrow?(state: string, on: boolean): void;   // λίστα που παίρνει νέες γραμμές (χωρίς αυτό η σύνοψη δεν δείχνει τις λίστες)
  side?: { sheet: string; main: string };   // η οθόνη δείχνει άλλο φύλλο του αρχείου: d = τα κελιά όπως τα βλέπει αυτό
}
export function CellMapBody(p: BodyProps) {
  const { model, svcs, d, tab, moved: mv } = p; const outs = model.kind === 'outs'; const nProps = d.props.filter(x => !x.sheet).length; const chk = mapCheck(svcs, d.slots, d.skip); const dead = deadSeats(svcs, d.slots); const was = !!mv && mv.was && !!mv.pvWas;
  const marks: Record<string, 'ok' | 'prop' | 'bad'> = {}; for (const x of d.props) if (!x.sheet) marks[x.ref] = 'prop'; for (const x of d.slots) if (!x.sheet) marks[x.ref] = 'ok'; for (const x of dead) if (!x.sheet) marks[x.ref] = 'bad';
  return html`<div className="tm cmap">
    <div className="tm__sum">${mv && html`<${Badge} tone="warn">Το αρχείο άλλαξε<//>`}<${Badge} tone="ok">${d.slots.length} κελιά στον χάρτη<//>${nProps > 0 && html`<${Badge} tone="warn">${nProps === 1 ? '1 πρόταση' : nProps + ' προτάσεις'} για έλεγχο<//>`}${chk.noCell.length > 0 && html`<${Badge} tone="bad">${chk.noCell.reduce((a, v) => a + v.seats.length, 0)} θέσεις χωρίς κελί<//>`}${dead.length > 0 && html`<${Badge} tone="bad">${dead.length} κελιά με θέση που δεν υπάρχει πια<//>`}</div>
    <${Tabs} value=${tab} onChange=${p.onTab} items=${[{ value: 'map', label: '1. Τι μπαίνει πού' }, { value: 'check', label: '2. Έλεγχος με πραγματική μέρα' }]}/>
    ${tab === 'map' && html`<div className="cmap__cols">
      <div className="cmap__left">
        <div className="cmap__bar"><${Segmented} small=${true} label="Τι δείχνουν τα κελιά του χάρτη" value=${p.show} onChange=${p.onShow} items=${[{ value: 'seats', label: outs ? 'Λίστες' : 'Θέσεις' }, { value: 'day', label: 'Ονόματα της ' + dmy(p.date) }]}/>
          <${Segmented} small=${true} label="Μέγεθος εικόνας" value=${p.zoom} onChange=${p.onZoom} items=${[{ value: 'fit', label: 'Όλη η σελίδα' }, { value: 'full', label: 'Μεγάλο' }]}/><${WasSwitch} mv=${mv}/></div>
        ${was ? html`<${SheetPic} key="was" pv=${mv!.pvWas} marks=${wasMarks(mv!.moved)} values=${NO_VALUES} sel=${NO_SEL} onSel=${noSel} zoom=${p.zoom}/>`
          : html`<${SheetPic} key="now" pv=${model.pv} marks=${marks} values=${p.values} sel=${!p.sel.length && mv ? mv.look : p.sel} onSel=${p.onSel} zoom=${p.zoom}/>`}
        ${was ? html`<p className="cmap__legend"><span className="cmap__sw" style=${{ background: TINT.ok }}></span> Εδώ έγραφε η εφαρμογή πριν από την αλλαγή του αρχείου. Η εικόνα αυτή δεν αλλάζει.</p>` : html`<p className="cmap__legend"><span className="cmap__sw" style=${{ background: TINT.ok }}></span> Στον χάρτη <span className="cmap__sw" style=${{ background: TINT.prop }}></span> Πρόταση της εφαρμογής <span className="cmap__sw" style=${{ background: TINT.bad }}></span> Θέλει απάντηση <span className="cmap__sw"></span> Δεν αλλάζει</p>`}
      </div>
      ${p.sel.length ? html`<${SelPanel} key=${sortRefs(p.sel)[0]} model=${model} svcs=${svcs} d=${d} sel=${p.sel} date=${p.date} apply=${p.apply} accept=${p.accept} reject=${p.reject} rows=${p.rows} lists=${p.lists}/>` : html`<${Summary} svcs=${svcs} d=${d} chk=${chk} acceptAll=${p.acceptAll} setSkip=${p.setSkip} pickSvc=${p.pickSvc} rows=${p.rows} moved=${mv} side=${p.side} setGrow=${p.setGrow} outs=${outs} others=${model.sheets.length > 1}/>`}
    </div>`}
    ${tab === 'check' && html`<div className="cmap__cols">
      <div className="cmap__left">
        <div className="cmap__bar"><label className="field__label" htmlFor="cm-date">Δοκιμή με τη μέρα</label><${DateField} id="cm-date" className="ui-input" value=${p.date} onChange=${(e: P) => e.target.value && p.onDate(e.target.value)}/>
          <${Button} size="sm" variant="outline" onClick=${() => p.onDate(addDays(p.date, -1))}>‹ Προηγούμενη<//><${Button} size="sm" variant="outline" onClick=${() => p.onDate(addDays(p.date, 1))}>Επόμενη ›<//>${p.busy && html`<span className="realpv__busy" role="status">Γεμίζει…</span>`}</div>
        ${p.trialErr ? html`<${Alert} tone="bad"><span>${p.trialErr}</span><//>` : p.trial ? html`<${RealPreview} key=${p.date + ':' + p.trial.written} req=${{ kind: 'froura', date: p.date }} initial=${p.trial.pv}/>` : html`<p className="note">Γεμίζει το έντυπο για τις ${dmy(p.date)}…</p>`}
      </div>
      <div className="cmap__panel">
        <p className="tm__help">Έτσι θα βγει το αρχείο. Τίποτα δεν έχει αποθηκευτεί ακόμα και το αρχείο σου δεν αλλάζει.</p>
        ${p.trial && html`<${Alert} tone=${p.trial.refused.length ? 'warn' : 'ok'}><span><b>${p.trial.written} κελιά γράφτηκαν.</b> ${d.ops?.length ? 'Γραμμές του εντύπου: ' + opsText(d.ops) + ', όπως ζήτησες. ' : ''}Κανένα άλλο κελί δεν άλλαξε.</span><//>`}
        ${p.trial && p.trial.refused.length > 0 && html`<${Alert} tone="bad"><div><b>Κελιά που δεν γράφονται</b><ul className="tm__issues">${p.trial.refused.map((x, i) => html`<li key=${i}>${x.ref}: ${x.why}</li>`)}</ul><small>Βγάλ' τα από τον χάρτη ή διάλεξε άλλο κελί.</small></div><//>`}
        ${chk.noCell.length > 0 && html`<div><h3 className="cmap__h">Η εφαρμογή έχει, το έντυπο όχι</h3><ul className="cmap__miss">${chk.noCell.map(v => html`<li key=${v.value}><span><b>${v.label}</b>: ${v.seats.length === 1 ? '1 θέση' : v.seats.length + ' θέσεις'} χωρίς κελί</span>
          <span className="cmap__acts"><${Button} size="sm" variant="outline" onClick=${() => p.pickSvc(v.value)}>Θα δείξω κελιά<//><${Button} size="sm" variant="ghost" onClick=${() => p.setSkip(v.seats.map(x => x.k), true)}>Δεν μπαίνει σε αυτό το έντυπο<//></span></li>`)}</ul></div>`}
        ${d.props.length > 0 && html`<${Alert} tone="warn"><span>${d.props.length === 1 ? '1 πρόταση δεν την έχεις δεχτεί: δεν γράφεται.' : d.props.length + ' προτάσεις δεν τις έχεις δεχτεί: δεν γράφονται.'}</span><${Button} size="sm" variant="outline" onClick=${() => p.onTab('map')}>Δες τες<//><//>`}
        ${p.trial && p.trial.warnings.length > 0 && html`<${Alert} tone="warn"><div><b>Για τις ${dmy(p.date)}</b><ul className="tm__issues">${p.trial.warnings.slice(0, 12).map((w, i) => html`<li key=${i}>${w}</li>`)}${p.trial.warnings.length > 12 ? html`<li>… και ${p.trial.warnings.length - 12} ακόμα</li>` : null}</ul></div><//>`}
        ${p.trial && !p.trial.refused.length && !chk.noCell.length && !dead.length && d.slots.length > 0 && html`<${Alert} tone="ok"><span>Ο χάρτης είναι πλήρης. Πάτα «Αποθήκευση και χρήση».</span><//>`}
      </div>
    </div>`}
  </div>`;
}
// γιατί δεν ανοίγει ακόμα η «Αποθήκευση και χρήση» ('' = ανοίγει)
export function whyNotReady(svcs: SvcOpt[], d: Draft, trial: MapTried | null, outs = false): string {
  if (!d.slots.length) return 'Ο χάρτης δεν έχει κανένα κελί';
  if (outs && !d.slots.some(x => x.t === 'list')) return 'Ο χάρτης δεν έχει καμία λίστα ονομάτων';
  const dead = deadSeats(svcs, d.slots); if (dead.length) return 'Κελιά με θέση που δεν υπάρχει πια: ' + dead.map(x => x.ref).join(', ');
  const chk = mapCheck(svcs, d.slots, d.skip); if (chk.noCell.length) return 'Θέσεις χωρίς κελί: ' + chk.noCell.map(v => v.label).join(', ');
  if (trial && trial.refused.length) return 'Κελιά που δεν γράφονται: ' + trial.refused.map(x => x.ref).join(', ');
  return '';
}

// ------------------------------------------------------------------ το παράθυρο
export function CellMapDialog({ form, file, onClose, onSaved }: { form: FormKind; file?: string; onClose(): void; onSaved?(): void }) {
  const { state, today, refresh } = useStore(); const toast = useToast();
  const [model, setModel] = useState<MapScreen | null>(null); const [err, setErr] = useState('');
  const [d, setD] = useState<Draft>({ slots: [], props: [], skip: [] }); const [dirty, setDirty] = useState(false);
  const [tab, setTab] = useState<MapTab>('map'); const [sel, setSel] = useState<string[]>([]); const [show, setShow] = useState<Show>('seats'); const [zoom, setZoom] = useState<'fit' | 'full'>('fit');
  const [date, setDate] = useState<ISODate>(today); const [trial, setTrial] = useState<MapTried | null>(null); const [trialErr, setTrialErr] = useState(''); const [busy, setBusy] = useState(false); const seq = useRef(0);
  // γραμμές του εντύπου: το αντίγραφο που περιμένει, αν το main φτιάχνει τη νέα εικόνα, και τα κελιά που έφυγαν με κάθε «Σβήσε» αυτής της φοράς (γυρίζουν με την «Αναίρεση»)
  const [clip, setClip] = useState<{ r: number; n: number } | null>(null); const [rowBusy, setRowBusy] = useState(false); const gone = useRef<Record<number, { slots: MapSlot[]; props: MapSlot[] }>>({});
  const mvd = useMoved();   // «Το αρχείο άλλαξε»
  // άλλο φύλλο του αρχείου (βήμα 5): το μοντέλο του φύλλου που φαίνεται· null = φαίνεται το φύλλο του χάρτη
  const [side, setSide] = useState<MapScreen | null>(null); const [sideBusy, setSideBusy] = useState(false); const sideSeen = useRef(new Set<string>());   // sideSeen: φύλλα που έδωσαν ήδη τις προτάσεις τους
  const load = (o: { sheet?: string; phase?: string; moveTo?: boolean }) => {
    setModel(null); setErr(''); setSide(null); sideSeen.current = new Set();
    window.api.mapModel(form, { file, ...o }).then(m => {
      if (!m.ok) { setErr(m.error); return; }
      const slots = m.saved && m.saved.sheet === m.sheet ? m.saved.slots : []; const have = new Set(slots.filter(x => !x.sheet).map(x => x.ref));   // κελί άλλου φύλλου με το ίδιο όνομα (A5) δεν κρύβει πρόταση αυτού του φύλλου
      setModel(m); setD({ slots, props: m.props.filter(x => !x.sheet && !have.has(x.ref)), skip: m.saved?.skip || [], ops: m.ops || [], grow: (m.saved && m.saved.sheet === m.sheet && m.saved.grow) || [] }); setSel([]); setTrial(null); setDirty(!!m.moved && !m.moved.seen && !m.moved.gone); setTab('map'); setClip(null); gone.current = {}; mvd.reset(m);
    }, e => setErr('Δεν διαβάστηκε το αρχείο: ' + (e?.message || e)));
  };
  useEffect(() => { load({}); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const outs = form === 'outs';
  const svcs = useMemo(() => (model && !outs ? mapServices(state, model.phase) : []), [state, model?.phase]);   // eslint-disable-line react-hooks/exhaustive-deps
  const lists = useMemo(() => listGroups(state.settings), [state.settings]);
  // τα κελιά όπως τα βλέπει το φύλλο που φαίνεται: κάθε πράξη του πρόχειρου γίνεται πάνω σε αυτά και γυρίζει όπως αποθηκεύονται
  const main = model?.sheet || '', view = side?.sheet || main;
  const seen = (x: Draft): Draft => (view === main ? x : { ...x, slots: viewSlots(x.slots, main, view), props: viewSlots(x.props, main, view) });
  const vd = useMemo(() => seen(d), [d, view, main]);   // eslint-disable-line react-hooks/exhaustive-deps
  const edit = (f: (x: Draft) => Draft) => { setDirty(true); setTrial(null); setD(x => { if (view === main) return f(x); const y = f(seen(x)); return { ...y, slots: unviewSlots(y.slots, main, view), props: unviewSlots(y.props, main, view) }; }); };
  const goSide = (name: string) => {
    if (!model || sideBusy) return; setSel([]); setTrial(null); setTab('map'); if (!name) { setSide(null); return; }
    setSideBusy(true);
    window.api.mapModel(form, { file, sheet: name, phase: model.phase, side: true }).then(m => { setSideBusy(false); if (!m.ok) toast({ tone: 'bad', title: 'Δεν έγινε.', text: m.error }); else showSide(m, name); }, e => { setSideBusy(false); toast({ tone: 'bad', title: 'Δεν έγινε.', text: String(e?.message || e) }); });
  };
  // την πρώτη φορά που ανοίγει ένα άλλο φύλλο, οι προτάσεις του (λίστα εξοδούχων, παραμενόντων ή θαλάμου που βρήκε η ανίχνευση) μπαίνουν στο πρόχειρο με το όνομά του
  const showSide = (m: MapScreen, name: string) => {
    if (!sideSeen.current.has(name)) { sideSeen.current.add(name); setD(x => { const have = new Set([...x.slots, ...x.props].filter(y => y.sheet === name).map(y => y.ref)); return { ...x, props: [...x.props, ...m.props.filter(y => !have.has(y.ref)).map(y => ({ ...y, sheet: name }))] }; }); }
    setSide(m);
  };
  const setGrow = (k: string, on: boolean) => edit(x => ({ ...x, grow: on ? [...new Set([...(x.grow || []), k])] : (x.grow || []).filter(v => v !== k) }));
  // κελιά που μπαίνουν στον χάρτη: η θέση τους φεύγει από το «Δεν μπαίνουν σε αυτό το έντυπο»
  const put = (x: Draft, slots: MapSlot[], props: MapSlot[]): Draft => ({ ...x, slots, props, skip: liveSkip(x.skip, slots) });
  const apply = (add: MapSlot[], drop: string[] = []) => { const refs = [...add.map(x => x.ref), ...drop]; edit(x => put(x, putSlots(dropSlots(x.slots, drop), add), dropSlots(x.props, refs))); setSel([]); };
  const accept = (refs: string[]) => { edit(x => put(x, putSlots(x.slots, x.props.filter(y => !y.sheet && refs.includes(y.ref))), dropSlots(x.props, refs))); setSel([]); };
  const reject = (refs: string[]) => { edit(x => ({ ...x, props: dropSlots(x.props, refs) })); setSel([]); };
  const acceptAll = () => edit(x => put(x, putSlots(x.slots, x.props.filter(y => !y.sheet)), x.props.filter(y => y.sheet)));   // μόνο του φύλλου που φαίνεται
  const setSkip = (ks: string[], on: boolean) => edit(x => ({ ...x, skip: on ? [...new Set([...x.skip, ...ks])] : x.skip.filter(k => !ks.includes(k)) }));
  // αλλαγή γραμμών: το main δίνει την εικόνα και τα κείμενα του εντύπου με τις νέες γραμμές· μόνο τότε αλλάζει το πρόχειρο (αν δεν γίνεται, μένει όπως ήταν)
  const reRows = (ops: RowOp[], next: (x: Draft) => Draft, text: string, op: Shift) => {
    if (!model || rowBusy) return; setRowBusy(true);
    window.api.mapModel(form, { file, sheet: model.sheet, phase: model.phase, ops }).then(m => {
      setRowBusy(false);
      if (!m.ok) { toast({ tone: 'bad', title: 'Δεν έγινε.', text: m.error }); return; }
      setModel(m); edit(x => ({ ...next(x), ops })); setSel([]); setClip(null); mvd.shift(op); toast({ text });
    }, e => { setRowBusy(false); toast({ tone: 'bad', title: 'Δεν έγινε.', text: String(e?.message || e) }); });
  };
  const rowOp = (op: RowOp) => {
    if (op.t !== 'del' && op.t !== 'copy') return;   // νέα γραμμή / στήλη με τύπους: μόνο στην οθόνη της ΗΚΑΙ (cellMapGrow.ts)
    const ops = [...(d.ops || []), op]; gone.current[ops.length] = { slots: goneSlots(d.slots, op), props: goneSlots(d.props, op) };
    const lost = gone.current[ops.length].slots.length;
    reRows(ops, x => ({ ...x, slots: shiftSlots(x.slots, op), props: shiftSlots(x.props, op) }),
      op.t === 'del' ? (op.n === 1 ? 'Έφυγε η γραμμή ' + op.r : 'Έφυγαν οι γραμμές ' + op.r + '–' + (op.r + op.n - 1)) + (lost ? ' και ' + (lost === 1 ? '1 κελί' : lost + ' κελιά') + ' του χάρτη' : '') + '.'
        : 'Μπήκε αντίγραφο κάτω από τη γραμμή ' + op.to + ': ' + rowsText({ r: op.to + 1, n: op.n }, 'η γραμμή ', 'οι γραμμές ') + '. Πες τι γράφει η εφαρμογή στα κελιά του.', op);
  };
  const undoRows = () => {
    const all = d.ops || []; const op = all[all.length - 1]; if (!op) return; const back = gone.current[all.length] || { slots: [], props: [] };
    reRows(all.slice(0, -1), x => ({ ...x, slots: putSlots(shiftSlots(x.slots, backOp(op)), back.slots), props: putSlots(shiftSlots(x.props, backOp(op)), back.props) }), 'Οι γραμμές γύρισαν όπως ήταν πριν από την τελευταία αλλαγή.', backOp(op));
  };
  const copyOut = () => {
    if (!model) return;
    window.api.mapCopy(form, { ...(file ? { file } : {}), sheet: model.sheet, ops: d.ops || [] }).then(r => { if (!r) return; if (!r.ok) toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error }); else toast({ text: 'Αποθηκεύτηκε αντίγραφο με τις αλλαγές: ' + r.file }); }, e => toast({ tone: 'bad', title: 'Δεν έγινε.', text: String(e?.message || e) }));
  };
  const rows: RowsProps = { ops: d.ops || [], clip, busy: rowBusy, onClip: setClip, onOp: rowOp, onUndo: undoRows, onCopy: copyOut };
  const onSel = (refs: string[], add: boolean) => { mvd.clearLook(); setSel(cur => (add ? (refs.length === 1 && cur.includes(refs[0]) ? cur.filter(a => a !== refs[0]) : [...new Set([...cur, ...refs])]) : refs)); };
  const moved = model ? mvd.props(model, () => setSel([]), () => load({ sheet: model.sheet, phase: model.phase, moveTo: true })) : undefined;
  // τι δείχνουν τα κελιά του χάρτη και των προτάσεων στην εικόνα: η θέση τους, ή το άτομο της μέρας
  const values = useMemo(() => {
    const out: Record<string, string> = {}; if (!model) return out; const all = [...vd.props, ...vd.slots].filter(x => !x.sheet);
    if (show === 'seats') { const rs = listRank(vd.slots), rp = listRank(vd.props); for (const x of all) out[x.ref] = short(x, svcs, date, vd.slots.includes(x) ? rs : rp); return out; }
    // με όλα τα κελιά του χάρτη: μια λίστα που συνεχίζει σε άλλο φύλλο δείχνει εδώ τα σωστά άτομα· φαίνονται μόνο τα κελιά αυτού του φύλλου
    const vs = mapValues(outs ? state : stateOn(state, model.phase, date), date, { id: '', kind: 'services', phase: model.phase, name: '', sheet: view, hash: model.hash, done: true, slots: [...vd.props, ...vd.slots] });
    for (const v of vs) if (v.sheet === view) out[v.ref] = v.value == null ? '' : upper(String(v.value));
    return out;
  }, [model, vd, view, show, date, state, svcs, outs]);
  const grow = liveGrow(d.grow, d.slots);
  const req = () => ({ ...(file ? { file } : {}), sheet: model!.sheet, phase: model!.phase, slots: d.slots, skip: d.skip, ...(d.ops?.length ? { ops: d.ops } : {}), ...(grow.length ? { grow } : {}) });
  const runTry = (day: ISODate) => {
    if (!model) return; const n = ++seq.current; setBusy(true); setTrialErr('');
    window.api.mapTry(form, { ...req(), date: day, ...(view !== main ? { view } : {}) }).then(r => { if (n !== seq.current) return; setBusy(false); if (!r.ok) { setTrial(null); setTrialErr(r.error); } else setTrial(r); }, e => { if (n === seq.current) { setBusy(false); setTrialErr(String(e?.message || e)); } });
  };
  const goTab = (t: MapTab) => { setTab(t); setSel([]); if (t === 'check' && !trial) runTry(date); };
  const onDate = (day: ISODate) => { setDate(day); if (tab === 'check') runTry(day); };
  const pickSvc = (value: string) => { setTab('map'); setSel([]); toast({ text: 'Διάλεξε στην εικόνα τα κελιά για «' + (svcs.find(v => v.value === value)?.label || '') + '» και πάτα «Άτομο υπηρεσίας».' }); };
  const save = async (done: boolean) => {
    if (!model) return; const r = await window.api.mapSave(form, { ...req(), done });
    if (!r.ok) { toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error }); return; }
    await refresh(); setDirty(false); toast({ text: done ? 'Αποθηκεύτηκε. Το έντυπο γεμίζει πια με τον χάρτη: γράφονται μόνο τα κελιά του.' : mvd.on ? MOVED_LATER_DONE : 'Αποθηκεύτηκε για αργότερα. Μέχρι να τελειώσει ο χάρτης, το έντυπο αυτό δεν βγαίνει.' }); onSaved?.(); onClose();
  };
  const why = model ? movedWhy(moved) || whyNotReady(svcs, d, trial, outs) : 'Διαβάζεται το αρχείο';
  return html`<${Dialog} size="xl" title=${outs ? 'Χάρτης προτύπου: Εξοδούχοι' : 'Χάρτης προτύπου: Υπηρεσίες'} description=${model ? model.name + ' · φύλλο «' + view + '»' : ''} onClose=${onClose} dirty=${dirty}
    footer=${html`<span className="tm__foot">Η εφαρμογή γράφει μόνο στα κελιά του χάρτη. Τα κείμενα και οι τύποι του αρχείου σου δεν αλλάζουν ποτέ.</span>
      <${Button} variant="outline" disabled=${!model || !d.slots.length} why="Ο χάρτης δεν έχει κανένα κελί" data-tip=${mvd.on ? MOVED_LATER : 'Ο χάρτης μένει μισός. Μέχρι να τον τελειώσεις, το έντυπο αυτό δεν βγαίνει.'} onClick=${() => save(false)}>Αποθήκευση για αργότερα<//>
      <${Button} disabled=${!!why} why=${why || undefined} onClick=${() => save(true)}>Αποθήκευση και χρήση<//>`}>
    ${model && (model.sheets.length > 1 || model.phases.length > 1) && html`<div className="field-row">
      ${model.sheets.length > 1 && html`<div className="field" style=${{ maxWidth: '280px' }}><label className="field__label" htmlFor="cm-sh">Φύλλο του χάρτη</label>
        <${Select} id="cm-sh" className="ui-input" value=${model.sheet} onChange=${(e: P) => load({ sheet: e.target.value, phase: model.phase })}>${model.sheets.map(n => html`<option key=${n} value=${n}>${n}</option>`)}<//></div>`}
      ${model.phases.length > 1 && html`<div className="field" style=${{ maxWidth: '280px' }}><label className="field__label" htmlFor="cm-ph">Έντυπο υπηρεσιών</label>
        <${Select} id="cm-ph" className="ui-input" value=${model.phase} onChange=${(e: P) => load({ sheet: model.sheet, phase: e.target.value })}>${model.phases.map(x => html`<option key=${x.id} value=${x.id}>${x.name}</option>`)}<//></div>`}
      <${SideSelect} sheets=${model.sheets} main=${model.sheet} value=${side ? side.sheet : ''} slots=${d.slots} busy=${sideBusy || rowBusy} onChange=${goSide}/>
    </div>`}
    ${err ? html`<${Alert} tone="bad"><span>${err}</span><//>` : !model ? html`<p className="note">Διαβάζεται το αρχείο…</p>`
      : html`<${CellMapBody} key=${view} model=${side || model} svcs=${svcs} d=${vd} lists=${lists} setGrow=${setGrow} side=${side ? { sheet: view, main } : undefined} tab=${tab} sel=${sel} show=${show} zoom=${zoom} date=${date} values=${values} trial=${trial} trialErr=${trialErr} busy=${busy}
          onTab=${goTab} onSel=${onSel} onShow=${setShow} onZoom=${setZoom} onDate=${onDate} apply=${apply} accept=${accept} reject=${reject} acceptAll=${acceptAll} setSkip=${setSkip} pickSvc=${pickSvc} rows=${side ? undefined : rows} moved=${side ? undefined : moved}/>`}
  <//>`;
}
