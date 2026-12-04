// components/common: επιλογή ατόμου, κατάσταση, ημερομηνίες, προεπισκόπηση Excel, κουμπί εξαγωγής
import { HK } from '../shared/unit';
import { createContext, Fragment, memo, useCallback, useContext, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { html, cx, Alert, Badge, Button, Dialog, DialogLeave, Icon, Kbd, Segmented, Strip, warnN } from './ui';
import { requestLeave } from './pending';
import { Combo, Select, useFloat, type ComboOpt } from './select';
import { createPortal } from 'react-dom';
import { usePrefs } from './prefs';
import { RkName, rkOn } from './rankName';
import { useStore, useNav, searchPeople } from './store';
import { useToast } from './ui';
import { statusesNow, isHol, holName, DEFAULT_HK_TIME } from '../shared/rules';
import { outTimesTxt, weekRow } from '../shared/returns';
import { useNowMin } from './clock';
import { TYPES, TYPE_KEYS, SHIFT_EVERY, MAX_SHIFT_OWN, dutyStartOf, effects, hoursTxt, phaseBase, plainName, shiftList, shiftReport, shiftSlots, shortName, unitOf, type Person, type Rules, type Settings, type ShiftDef, type ShiftOwn, type Status } from '../shared/domain';
import { cadreStatusOn } from '../shared/cadre';
import { itemKey, listOf, MED_LIKE, badgeLbl, badgeStatuses, rankTxt, statusLbl, type UserLists } from '../shared/ranks';
import { addDays, daysBetween, dayName, dm, dmy, dow, nowHM, parseDmy, today as todayFn, MONTHS, type ISODate } from '../shared/dates';
import { lowerOrd } from '../shared/text';
import { normTime } from '../shared/hours';
import type { ExportKind, TplStop } from '../shared/api';
import { useMapOpen } from './mapOpen';
import { sigFormOf, sigsSaved, sigsText, type Sig } from '../shared/sigs';
import { SigsDialog } from './sigs';
import { useHeadPick } from './headPick';
import { LayoutDialog } from './layout';
import { dropSigMoves, type Layout, type LayoutForm } from '../shared/layout';
import type { Check } from '../shared/preflight';
import type { Line } from '../shared/hkaiText';
export { USB_DAYS, usbDue, usbAge } from '../shared/reminders';
type P = any;

// lists: για τα δικά σου ιατρικά (δείχνουν το όνομά τους)
export const StatusBadge = memo(function StatusBadge({ statuses, pid, date, lists }: { statuses: Status[]; pid: number; date: ISODate; lists?: UserLists }) {
  // σήμερα: όποιος γύρισε ως τώρα είναι παρών
  const now = useNowMin(); const ss = statusesNow(badgeStatuses(statuses, lists), pid, date, todayFn(), now);
  if (!ss.length) return html`<${Badge} tone="ok">Παρών<//>`;
  const s = ss[0], t = TYPES[s.type];
  const until = s.open ? ' χωρίς λήξη' : s.from === s.to ? (s.to === date ? '' : ' ' + dm(s.to)) : ' έως ' + dm(s.to);
  return html`<span className="badges"><${Badge} tone=${t.tone} data-tip=${t.long}>${badgeLbl(s, lists) + until}<//>${ss.length > 1 && html`<${Badge} tone="outline" data-tip=${'Επίσης: ' + ss.slice(1).map(x => (MED_LIKE.includes(x.type) && statusLbl(x, lists) !== TYPES[x.type].label ? statusLbl(x, lists) : TYPES[x.type].long) + (x.open ? ' χωρίς λήξη' : ' έως ' + dm(x.to))).join(' · ')}>+${ss.length - 1}<//>`}</span>`;
});

// κατάσταση στελέχους τη μέρα, στη λίστα επιλογής (η ίδια που φαίνεται στα Στελέχη)
const cadreBadge = (s: P, cid: string, d: ISODate) => { const st = cadreStatusOn(s, cid, d); return st ? html`<${Badge} tone=${st.group === 'kol' ? 'info' : st.group === 'apo' ? 'warn' : 'outline'}>${st.label}<//>` : html`<${Badge} tone="ok">Παρών<//>`; };
/* PersonPicker: αναζήτηση χωρίς τόνους/με λατινικά, κατάσταση, λόγος μη διαθεσιμότητας, ένα ή πολλά */
// hint: μια μικρή σημείωση δίπλα στον βαθμό (π.χ. «2 από 4 τον μήνα» για ΕΠΟΠ/ΟΒΑ στις Υπηρεσίες)
// people: άλλη λίστα από τους στρατιώτες (στις Υπηρεσίες και τα στελέχη ΕΠΟΠ/ΟΒΑ με υπηρεσίες)
export function PersonPicker({ id, multiple, value, onChange, date, unavailable, placeholder, autoFocus, onBlocked, hint, people }: P) {
  const { state, today } = useStore();
  const [q, setQ] = useState(''); const [open, setOpen] = useState(false); const [sel, setSel] = useState(0);
  const dq = useDeferredValue(q);
  const chosen: number[] = multiple ? (value || []) : [];
  const all: Person[] = people || state.people;
  const pm = useMemo(() => new Map(all.map(p => [p.id, p])), [all]);
  // όλοι όσοι ταιριάζουν, όχι μόνο οι πρώτοι 8 (Michael, 17/10: «να τους βγάζεις όλους στο search»)· η λίστα κυλά
  // τα στελέχη (αν η λίστα έχει) στο τέλος, σε δική τους ομάδα
  const items = useMemo(() => { const l = searchPeople(all, dq).filter(p => !chosen.includes(p.id)).map(p => ({ p, na: unavailable ? unavailable(p) : null })); return l.some(x => x.p.cid) ? [...l.filter(x => !x.p.cid), ...l.filter(x => x.p.cid)] : l; }, [dq, chosen.join(','), unavailable, all]);
  useEffect(() => { const i = items.findIndex(x => !x.na); setSel(i < 0 ? 0 : i); }, [items]);
  const box = useRef<HTMLInputElement>(null); const pos = useFloat(box, open, 420); const list = useRef<HTMLUListElement>(null);
  // με τα βελάκια η επιλογή μένει μέσα στη λίστα που κυλά
  useEffect(() => { (list.current?.children[sel] as HTMLElement | undefined)?.scrollIntoView?.({ block: 'nearest' }); }, [sel]);
  const pick = (i: number) => { const x = items[i]; if (!x) return; if (x.na) { if (onBlocked) { setOpen(false); setQ(''); onBlocked(x.p, x.na); } return; } if (multiple) { onChange([...chosen, x.p.id]); setQ(''); } else { setOpen(false); setQ(''); onChange(x.p.id); } };
  return html`<div className="picker">
    ${multiple && chosen.length > 0 && html`<div className="picker__chips">${chosen.map(pid => html`<span key=${pid} className="picker__chip">${shortName(pm.get(pid)!)}<button type="button" aria-label=${'Αφαίρεση ' + shortName(pm.get(pid)!)} onClick=${() => onChange(chosen.filter(x => x !== pid))}>✕</button></span>`)}</div>`}
    <input ref=${box} id=${id} className="ui-input" autoComplete="off" role="combobox" aria-expanded=${open} data-autofocus=${autoFocus ? '' : undefined}
      placeholder=${placeholder || (multiple && chosen.length ? 'Πρόσθεσε κι άλλον…' : 'Επώνυμο, όνομα ή ΑΣΜ…')} value=${q}
      onChange=${(e: any) => { setQ(e.target.value); setOpen(true); }} onFocus=${() => setOpen(true)} onBlur=${() => setTimeout(() => setOpen(false), 150)}
      onKeyDown=${(e: any) => { if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setSel(s => Math.min(items.length - 1, s + 1)); } else if (e.key === 'ArrowUp') { e.preventDefault(); setSel(s => Math.max(0, s - 1)); } else if (e.key === 'Enter') { e.preventDefault(); pick(sel); } else if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false); } else if (e.key === 'Backspace' && !q && multiple && chosen.length) { onChange(chosen.slice(0, -1)); } }}/>
    ${open && pos && createPortal(html`<ul ref=${list} className="picker__list picker__list--float" role="listbox" style=${pos}>
      ${items.length === 0 ? html`<li className="picker__hd">Κανείς δεν ταιριάζει. Δοκίμασε μόνο τα πρώτα γράμματα του επωνύμου.</li>` :
      items.map((x, i) => html`${x.p.cid && !items[i - 1]?.p.cid && html`<li key=${'g' + x.p.id} className="picker__hd" role="presentation">Στελέχη</li>`}<li key=${x.p.id} role="option" aria-selected=${i === sel} className=${cx('picker__opt', x.na && 'picker__opt--na')} onMouseDown=${(e: any) => { e.preventDefault(); pick(i); }} onMouseEnter=${() => setSel(i)}>
        <div><b><${RkName} p=${x.p} fn=${plainName} keep=${true}/></b><small>${x.p.cid ? 'Στέλεχος' + (rkOn() ? '' : ' · ' + rankTxt(x.p)) : 'του ' + (x.p.father || '—') + ' · ' + (rkOn() ? '' : rankTxt(x.p) + ' · ') + unitOf(x.p, state.settings)}${x.p.room != null ? ' · Θ' + x.p.room : ''}${hint && hint(x.p) ? ' · ' + hint(x.p) : ''}</small></div>
        ${x.na ? html`<${Badge}>${x.na}<//>` : x.p.cid ? cadreBadge(state, x.p.cid, date || today) : html`<${StatusBadge} statuses=${state.statuses} pid=${x.p.id} date=${date || today} lists=${state.settings.lists}/>`}</li>`)}
    </ul>`, document.body)}
  </div>`;
}
// Λίστα επιλογής που δέχεται και τιμή γραμμένη με το χέρι («Άλλο…»): βαθμός, Ο/Σ
const OTHER = '\u0001other';
// otherLabel/otherHelp: π.χ. «Νέος βαθμός…» και ότι μένει στη λίστα για την επόμενη φορά
export function ChoiceField({ id, label, value, options, onChange, placeholder, autoFocus, otherLabel, otherHelp }: P) {
  const known = !value || options.includes(value);
  const [typing, setTyping] = useState(!known);
  return html`<div className="field"><label className="field__label" htmlFor=${id}>${label}</label>
    <${Select} id=${id} className="ui-input" value=${typing ? OTHER : value || ''} data-autofocus=${autoFocus ? '' : undefined}
      onChange=${(e: any) => { const v = e.target.value; setTyping(v === OTHER); onChange(v === OTHER ? (known ? '' : value) : v); }}>
      <option value="">—</option>${options.map((o: string) => html`<option key=${o} value=${o}>${o}</option>`)}<option value=${OTHER} data-keep>${otherLabel || 'Άλλο (γράψε το)…'}</option>
    <//>
    ${typing && html`<input className="ui-input" style=${{ marginTop: '6px' }} aria-label=${label + ' με το χέρι'} placeholder=${placeholder || ''} value=${value || ''} autoFocus onChange=${(e: any) => onChange(e.target.value)}/>`}
    ${typing && otherHelp && html`<span className="field__help">${otherHelp}</span>`}
  </div>`;
}
// Λόχος / Ίλη (λειτουργία μονάδας): dropdown από τη λίστα των Ρυθμίσεων, κενό επιτρέπεται· χωρίς λίστα, σύνδεσμος για να τη φτιάξεις
export function SubField({ id, value, onChange, label = 'Λόχος / Ίλη' }: P) {
  const { state } = useStore(); const nav = useNav();
  const names = listOf(state.settings.lists, 'subUnits');
  const opts = value && !names.some(n => itemKey(n) === itemKey(value)) ? [...names, value] : names;
  return html`<div className="field"><label className="field__label" htmlFor=${id}>${label}</label>
    ${opts.length ? html`<${Select} id=${id} className="ui-input" value=${value || ''} onChange=${(e: any) => onChange(e.target.value)}><option value="">—</option>${opts.map((o: string) => html`<option key=${o} value=${o}>${o}</option>`)}<//>`
      : html`<span className="field__help">Η λίστα είναι κενή. <${Button} variant="link" onClick=${() => nav.go('templates', { tab: 'lists', list: 'subUnits' })}>Φτιάξ' την στις Ρυθμίσεις › Λίστες<//></span>`}</div>`;
}
// open: χωρίς λήξη (μόνο το «από»)
export function DateRangeField({ from, to, onChange, open }: P) {
  const { today } = useStore();
  const n = daysBetween(from, to);
  if (open) return html`<div className="field"><div className="field-row">
    <div className="field"><label className="field__label" htmlFor="dr-from">Από *</label><${DateField} id="dr-from" className="ui-input" value=${from} onChange=${(e: any) => { const f = e.target.value; if (f) onChange(f, to < f ? f : to); }}/><span className="field__help">${dayName(from, today)}</span></div>
    <div className="field"><span className="field__label">Έως</span><span className="ui-input ui-input--static">Χωρίς λήξη</span></div>
  </div></div>`;
  return html`<div className="field"><div className="field-row">
    <div className="field"><label className="field__label" htmlFor="dr-from">Από *</label><${DateField} id="dr-from" className="ui-input" value=${from} onChange=${(e: any) => { const f = e.target.value; if (f) onChange(f, to < f ? f : to); }}/><span className="field__help">${dayName(from, today)}</span></div>
    <div className="field"><label className="field__label" htmlFor="dr-to">Έως *</label><${DateField} id="dr-to" className="ui-input" min=${from} value=${to} onChange=${(e: any) => { const t = e.target.value; if (t) onChange(from, t < from ? from : t); }}/><span className="field__help">${dayName(to, today)}</span></div>
  </div><span className="field__help">Διάρκεια: ${n} ${n === 1 ? 'ημέρα' : 'ημέρες'} (μετρούν και οι δύο ημερομηνίες)</span></div>`;
}
// Ώρα ΩΩ:ΛΛ με λίστα (Michael, 21/10: «να έχουν values στη λίστα»): πρώτα οι ώρες που μετρούν στην εφαρμογή (αλλαγή υπηρεσίας,
// έξοδος, ΗΚΑΙ) και ό,τι δίνει το πεδίο (quick, now: «τώρα»), μετά όλες ανά μισή ώρα. Γράφεται και με το χέρι: «14», «1400», «14.00»
// γίνονται «14:00» μόλις φύγεις από το πεδίο. Γράφοντας «14» η λίστα δείχνει 14:00 και 14:30.
const HALF_HOURS = Array.from({ length: 48 }, (_, i) => String(i >> 1).padStart(2, '0') + (i % 2 ? ':30' : ':00'));
export type TimeQuick = [string, string][];   // [ώρα, τι είναι]
export function useTimeOptions(quick?: TimeQuick, now?: boolean): ComboOpt[] {
  const { state } = useStore(); const r = state.rules;
  const base: TimeQuick = [[dutyStartOf(state.settings), 'αλλαγή υπηρεσίας'], ...[1, 2, 3, 4, 5, 6, 0].map(w => [weekRow(r, w).out, 'ώρα εξόδου'] as [string, string]), [r.hkTime || DEFAULT_HK_TIME, 'ώρα ' + HK()]];
  const top = [...(now ? [[nowHM(), 'τώρα'] as [string, string]] : []), ...(quick || []), ...base].filter(([t], i, a) => a.findIndex(x => x[0] === t) === i);
  return [...top.map(([t, l]) => ({ value: t, label: t + ' · ' + l, group: 'Συνηθισμένες' })), ...HALF_HOURS.map(t => ({ value: t, group: 'Όλες οι ώρες' }))];
}
export function TimeField({ id, label, value, onChange, help, quick, now }: P) {
  const bad = normTime(value) == null; const opts = useTimeOptions(quick, now);
  return html`<div className="field"><label className="field__label" htmlFor=${id}>${label}</label>
    <${Combo} id=${id} className="ui-input" inputMode="numeric" options=${opts} placeholder="π.χ. 14:00" value=${value} aria-invalid=${bad || undefined}
      onChange=${(e: any) => onChange(e.target.value)} onBlur=${() => { const t = normTime(value); if (t != null && t !== value) onChange(t); }}/>
    <span className="field__help">${bad ? 'Γράψε την ώρα, π.χ. 14:00' : help}</span></div>`;
}
// Προαναχώρηση (Michael, 28/11): φεύγει πριν από την πρώτη μέρα της άδειας. Μόνο άδεια και τιμητική στρατιώτη.
// first: η επίσημη πρώτη μέρα («Από»)· on/date/time: το τικ, η μέρα και η ώρα προαναχώρησης· onChange παίρνει { pre, preDate, preTime }.
// Ίδια πεδία στη Δήλωση (και Διόρθωση), στις Ώρες και κατεύθυνση και στην Αίτηση.
export function PreField({ id, first, to, on, date, time, onChange }: P) {
  const { state } = useStore();
  const hk = state.rules.hkTime || DEFAULT_HK_TIME, t = normTime(time);
  const n = daysBetween(first, to), ok = !!date && date < first;
  const when = ok ? dow(date) + ' ' + dm(date) : '';
  return html`<div className="field prefield">
    <label className="rule"><input type="checkbox" className="ui-check" checked=${on} onChange=${(e: any) => onChange({ pre: e.target.checked, ...(e.target.checked && !(date && date < first) ? { preDate: addDays(first, -1) } : {}) })}/><span><b>Προαναχώρηση</b><small>Φεύγει πριν από την πρώτη μέρα της άδειας.</small></span></label>
    ${on && html`<${Fragment}><div className="field-row">
      <div className="field"><label className="field__label" htmlFor=${id + '-d'}>Ημερομηνία προαναχώρησης</label><${DateField} id=${id + '-d'} className="ui-input" max=${addDays(first, -1)} value=${date} onChange=${(e: any) => e.target.value && onChange({ preDate: e.target.value })}/>
        <span className="field__help">${date && date >= first ? 'Πρέπει να είναι πριν από ' + dow(first) + ' ' + dm(first) : date && daysBetween(date, first) - 1 > 3 ? 'Ως 3 μέρες πριν από την άδεια' : 'Πριν από ' + dow(first) + ' ' + dm(first)}</span></div>
      <${TimeField} id=${id + '-t'} label="Ώρα προαναχώρησης" value=${time} onChange=${(v: string) => onChange({ preTime: v })} help="Προαιρετικό · κενό = όλη τη μέρα"/></div>
    ${ok && html`<span className="field__help">Οι ημέρες άδειας μετρούν από <b>${dow(first)} ${dm(first)}</b> (${n} ${n === 1 ? 'ημέρα' : 'ημέρες'}). ${t
      ? html`<${Fragment}>Τη <b>${when}</b> από τις ${t} λείπει: δεν μπαίνει σε υπηρεσία που τελειώνει μετά τις ${t} και δεν βγαίνει έξοδο. Στην ${HK()} της ${when} μετρά ${t > hk ? html`<${Fragment}><b>παρών</b> (φεύγει μετά τις ${hk})<//>` : html`<${Fragment}><b>απών</b> (φεύγει ως τις ${hk})<//>`}.<//>`
      : html`<${Fragment}>Τη <b>${when}</b> λείπει όλη τη μέρα: δεν μπαίνει σε υπηρεσία και δεν βγαίνει έξοδο.<//>`}</span>`}<//>`}
  </div>`;
}
// Επικάλυψη αδειών (Michael, 28/11): ποια φαίνεται στα πλέγματα. opts: [{ key, title, sub }], value: το key που διαλέχτηκε.
// Στη Δήλωση, στη Διόρθωση και στο «Εγκρίθηκε» της αίτησης (και στην οθόνη Άδειες με την «Άλλαξε…»).
export function OverlapPick({ range, opts, value, onChange, note = true }: P) {
  return html`<div className="field overlap-pick"><span className="field__label">Στις μέρες ${range}, ποια άδεια φαίνεται στα πλέγματα;</span>
    ${opts.map((o: P) => html`<label key=${o.key} className=${cx('rule', value === o.key && 'is-on')}><input type="radio" className="ui-check" name="ovpick" checked=${value === o.key} onChange=${() => onChange(o.key)}/><span><b>${o.title}</b><small>${o.sub}</small></span></label>`)}
    ${note && html`<span className="field__help">Και με τις δύο επιλογές δεν μπαίνει σε υπηρεσία ή έξοδο σε καμία από τις μέρες. Αλλάζεις την επιλογή αργότερα από τις Άδειες.</span>`}</div>`;
}
// Ώρες μιας θέσης «ΑΠΟ-ΕΩΣ» (π.χ. 08:00-20:00): οι συνηθισμένες σε λίστα, γράφονται και με το χέρι
const HOUR_RANGES = ['06:00-08:00', '06:00-14:00', '07:30-08:00', '08:00-14:00', '08:00-16:00', '08:00-20:00', '14:00-20:00', '14:00-22:00', '16:00-24:00', '20:00-08:00', '22:00-06:00'];
export const RangeField = (props: P) => html`<${Combo} className="ui-input" options=${HOUR_RANGES} ...${props}/>`;

// Ημερομηνία ηη/μμ/εεεε (απόφαση 12/10) με λίστα: σήμερα, αύριο, μεθαύριο και οι γύρω μέρες με το όνομά τους και τις αργίες,
// και «Ημερολόγιο…» για μέρα πιο μακριά. Γράφεται και με το χέρι: «21/10», «21.10.26», «21-10-2026».
// Το onChange παίρνει { target: { value: 'εεεε-μμ-ηη' } } όπως το πεδίο ημερομηνίας του browser, μόνο με σωστή μέρα (και μέσα σε min/max).
const pad2 = (n: number) => String(n).padStart(2, '0');
const CAL = '\u0001cal';
const fake = (value: string) => ({ target: { value }, currentTarget: { value } });
export function DateField({ value, onChange, min, max, className, clearable, ...rest }: P) {
  const { state, today } = useStore();
  const shown = value ? dmy(value) : '';
  const [text, setText] = useState(shown);
  useEffect(() => setText(shown), [shown]);
  const cal = useRef<HTMLInputElement>(null);
  const ok = (d: ISODate | null): d is ISODate => !!d && (!min || d >= min) && (!max || d <= max);
  const anchor = value || today;
  const opts = useMemo(() => {
    const lbl = (d: ISODate, rel?: string) => { const h = holName(state.settings, d); return dow(d) + ' ' + dmy(d) + (rel ? ' · ' + rel : d === today ? ' · σήμερα' : '') + (h && h !== 'ΣΚ' ? ' · ' + h : ''); };
    // «Έως» (με min): και πόσες μέρες κρατά, μετρώντας και τις δύο
    const quick: [ISODate, string][] = [[today, 'σήμερα'], [addDays(today, 1), 'αύριο'], [addDays(today, 2), 'μεθαύριο'], [addDays(today, -1), 'χθες'],
      ...(min ? [5, 7, 10, 14].map(n => [addDays(min, n - 1), n + ' μέρες'] as [ISODate, string]) : [])];
    const days = Array.from({ length: 38 }, (_, i) => addDays(anchor, i - 7));
    return [...quick.filter(([d]) => ok(d)).map(([d, rel]) => ({ value: dmy(d), label: lbl(d, rel), group: 'Γρήγορα' })),
      ...days.filter(ok).map(d => ({ value: dmy(d), label: lbl(d), group: 'Μέρες' })), { value: CAL, label: 'Άλλη μέρα από το ημερολόγιο…', group: ' ' }];
  }, [anchor, today, min, max, state.settings]);
  // clearable (προαιρετικές ημερομηνίες): κενό πεδίο = σβήνει την ημερομηνία (onChange με ''), αλλιώς γυρίζει στην παλιά
  const commit = (t: string) => { if (clearable && !t.trim()) { setText(''); if (value) onChange?.(fake('')); return; } const d = parseDmy(t, anchor); if (ok(d)) { setText(dmy(d)); if (d !== value) onChange?.(fake(d)); } else setText(shown); };
  const change = (e: P) => {
    const t: string = e.target.value;
    if (t === CAL) { try { cal.current?.showPicker(); } catch { cal.current?.focus(); } return; }
    setText(t);
    // με χρονιά ή από τη λίστα: αμέσως· αλλιώς όταν φύγεις από το πεδίο ή πατήσεις Enter
    const d = parseDmy(t, anchor); if (ok(d) && /\d{4}\s*$/.test(t) && d !== value) onChange?.(fake(d));
  };
  return html`<${Fragment}>
    <${Combo} ...${rest} className=${className || 'ui-input'} inputMode="numeric" placeholder="ηη/μμ/εεεε" options=${opts} value=${text} aria-invalid=${(text && !ok(parseDmy(text, anchor))) || undefined}
      onChange=${change} onBlur=${() => commit(text)} onKeyDown=${(e: P) => { if (e.key === 'Enter') commit(text); }}/>
    <input ref=${cal} type="date" className="datefld__cal" tabIndex=${-1} aria-hidden="true" value=${value || ''} min=${min} max=${max} onChange=${(e: P) => e.target.value && ok(e.target.value) && onChange?.(fake(e.target.value))}/><//>`;
}
// Μήνας (εεεε-μμ): οι 12 πριν και οι 3 μετά από τον τωρινό, ο πιο πρόσφατος πάνω
export function MonthField({ value, onChange, ...rest }: P) {
  const { today } = useStore();
  const ms = Array.from({ length: 16 }, (_, i) => { const d = new Date(+today.slice(0, 4), +today.slice(5, 7) - 1 + 3 - i, 1); return d.getFullYear() + '-' + pad2(d.getMonth() + 1); });
  if (value && !ms.includes(value)) ms.push(value);
  return html`<${Select} className="ui-input" value=${value} onChange=${onChange} ...${rest}>${ms.map(m => html`<option key=${m} value=${m}>${MONTHS[+m.slice(5) - 1]} ${m.slice(0, 4)}</option>`)}<//>`;
}
// Τι κάνουν οι ώρες (Michael, 13/10 και 18/10): υπηρεσίες, έξοδος την ημέρα της επιστροφής, ΗΚΑΙ
// Ώρες μιας υπηρεσίας (Michael, 20/10: «μια υπηρεσία μπορεί να μην έχει ωράρια»): όλη μέρα, ίδιες ώρες για κάθε θέση, ή
// βάρδιες που αλλάζουν κάθε τόσο. rot: υπηρεσία του εντύπου με νούμερα (θαλαμοφύλακες…), μόνο βάρδιες. labels: τα νούμερα.
export type HoursMode = 'day' | 'fixed' | 'shift';
const everyTxt = (m: number) => (m % 60 ? (m - 30) / 60 + '½ ώρα' : m === 60 ? '1 ώρα' : m / 60 + ' ώρες');
// Η φόρμα των βαρδιών: every/from/to όπως πριν· own = «Δικές μου βάρδιες» (list: ώρες γραμμένες όπως τις έγραψε, n = νούμερο από 0)
export type ShiftForm = { every: number; from?: string; to?: string; own?: boolean; list?: ShiftOwn[] };
export const shiftForm = (b?: { shift?: ShiftDef | null } | null): ShiftForm => ({ every: b?.shift?.every || 120, from: b?.shift?.from || '', to: b?.shift?.to || '', own: !!b?.shift?.list?.length, list: b?.shift?.list || [] });
export const shiftOf = (sh: ShiftForm): ShiftDef => ({ every: sh.every, ...(normTime(sh.from) ? { from: normTime(sh.from)! } : {}), ...(normTime(sh.to) ? { to: normTime(sh.to)! } : {}),
  ...(sh.own ? { list: (sh.list || []).map(x => ({ from: normTime(x.from) || '', to: normTime(x.to) || '', n: x.n })) } : {}) });
// Γιατί δεν αποθηκεύονται οι βάρδιες (κενό = εντάξει): άκυρη ώρα, ίδιες ώρες Από και Ως, άδεια λίστα. Επικαλύψεις και κενά μόνο προειδοποιούν.
export const shiftWhy = (sh: ShiftForm) => {
  if (!sh.own) return normTime(sh.from) == null || normTime(sh.to) == null ? 'Οι βάρδιες δεν είναι σωστές' : '';
  const l = sh.list || []; if (!l.length) return 'Γράψε τουλάχιστον μία βάρδια';
  for (let i = 0; i < l.length; i++) {
    const a = normTime(l[i].from), b = normTime(l[i].to);
    if (!a || !b) return 'Στη βάρδια ' + (i + 1) + ' γράψε σωστά Από και Ως (π.χ. 14:00)';
    if (a === b) return 'Στη βάρδια ' + (i + 1) + ' οι ώρες Από και Ως είναι ίδιες';
  }
  return '';
};
export const shiftBad = (sh: ShiftForm) => !!shiftWhy(sh);
const addH = (t: string, h: number) => { const m = normTime(t); return m ? String(((+m.slice(0, 2) + h) % 24)).padStart(2, '0') + m.slice(2) : ''; };
const plural = (n: number, one: string, many: string) => n + ' ' + (n === 1 ? one : many);
// «Δικές μου βάρδιες» (Michael, 24/10): λίστα με νούμερο, Από, Ως· προεπισκόπηση ανά νούμερο και προειδοποιήσεις (δεν εμποδίζουν)
function OwnShifts({ id, sh, setSh, labels, start }: P) {
  const opts = useTimeOptions(); const list: ShiftOwn[] = sh.list || [];
  const last = labels.length - 1; const nOf = (x: ShiftOwn) => Math.min(Math.max(0, x.n | 0), last);
  const set = (i: number, patch: Partial<ShiftOwn>) => setSh({ ...sh, list: list.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  const clean = list.map(x => ({ from: normTime(x.from) || '', to: normTime(x.to) || '', n: nOf(x) }));
  const rep = shiftReport(start, clean, labels.length);
  const slots = shiftSlots(start, { every: sh.every, list: clean }, labels.length);
  const txt = (x: ShiftOwn) => labels[x.n] + ' ' + x.from + '-' + x.to;
  const warn = [
    ...rep.overlaps.slice(0, 3).map(o => 'Οι βάρδιες «' + txt(clean[o.a]) + '» και «' + txt(clean[o.b]) + '» πέφτουν μαζί ' + o.from + '-' + o.to + '.'),
    ...(rep.overlaps.length > 3 ? ['Και άλλες ' + (rep.overlaps.length - 3) + ' επικαλύψεις.'] : []),
    ...rep.gaps.slice(0, 3).map(g => 'Κενό ' + g.from + '-' + g.to + ': δεν φυλάει κανείς.'),
    ...(rep.gaps.length > 3 ? ['Και άλλα ' + (rep.gaps.length - 3) + ' κενά.'] : []),
    ...(rep.empty.length && list.length ? ['Χωρίς καμία βάρδια: ' + rep.empty.map(n => labels[n]).join(', ') + '.'] : [])
  ];
  const add = () => { const l = list[list.length - 1]; const from = (l && normTime(l.to)) || start; setSh({ ...sh, list: [...list, { from, to: addH(from, 2), n: l ? (nOf(l) + 1) % labels.length : 0 }] }); };
  const norm = (i: number, k: 'from' | 'to') => { const t = normTime(list[i][k]); if (t != null && t !== list[i][k]) set(i, { [k]: t }); };
  return html`<${Fragment}>
    <div className="shiftown" role="group" aria-label="Δικές μου βάρδιες">
      ${list.length > 0 && html`<div className="shiftown__row shiftown__head"><span>Νούμερο</span><span>Από</span><span>Ως</span><span/></div>`}
      ${list.map((x, i) => { const bad = (k: 'from' | 'to') => normTime(x[k]) == null || (k === 'to' && !!x.to && normTime(x.to) === normTime(x.from)) || undefined;
        return html`<div key=${i} className="shiftown__row">
          <${Select} className="ui-input" aria-label=${'Βάρδια ' + (i + 1) + ': νούμερο'} value=${nOf(x)} onChange=${(e: any) => set(i, { n: +e.target.value })}>${labels.map((l: string, j: number) => html`<option key=${j} value=${j}>${l}</option>`)}<//>
          <${Combo} className="ui-input" inputMode="numeric" options=${opts} placeholder="14:00" aria-label=${'Βάρδια ' + (i + 1) + ': από'} value=${x.from} aria-invalid=${bad('from')} onChange=${(e: any) => set(i, { from: e.target.value })} onBlur=${() => norm(i, 'from')}/>
          <${Combo} className="ui-input" inputMode="numeric" options=${opts} placeholder="16:00" aria-label=${'Βάρδια ' + (i + 1) + ': ως'} value=${x.to} aria-invalid=${bad('to')} onChange=${(e: any) => set(i, { to: e.target.value })} onBlur=${() => norm(i, 'to')}/>
          <${Button} variant="outline" className="shiftown__x" aria-label=${'Αφαίρεση βάρδιας ' + (i + 1)} data-tip="Αφαίρεση" onClick=${() => setSh({ ...sh, list: list.filter((_, j) => j !== i) })}>✕<//></div>`; })}
      <div className="toolbar"><${Button} variant="outline" size="sm" disabled=${list.length >= MAX_SHIFT_OWN} data-tip=${list.length >= MAX_SHIFT_OWN ? 'Ως ' + MAX_SHIFT_OWN + ' βάρδιες' : undefined} onClick=${add}>+ Βάρδια<//>
        <${Button} variant="outline" size="sm" data-tip="Αντικαθιστά τη λίστα με τις βάρδιες του «Κάθε τόσες ώρες» που έχεις τώρα στα πεδία" onClick=${() => setSh({ ...sh, list: shiftList(start, shiftOf({ ...sh, own: false }), labels.length) })}>Ξεκίνα από «κάθε ${everyTxt(sh.every).replace('½ ώρα', ',5 ώρες')}»<//></div></div>
    ${list.length > 0 && html`<div className="shiftprev">${slots.map((t: string[], i: number) => html`<div key=${i}><b>${labels[i]}</b><span>${t.map((x, j) => html`<span key=${j} className="nw mono">${x}</span>`)}</span><small>${t.length ? plural(rep.per[i].count, 'βάρδια', 'βάρδιες') + ' · ' + hoursTxt(rep.per[i].min) : 'καμία βάρδια'}</small></div>`)}</div>`}
    ${warn.length > 0 && html`<${Alert} tone="warn"><span>${warn.join(' ')} (Δεν εμποδίζει την αποθήκευση.)</span><//>`}
    <span className="field__help">Γράψε τις βάρδιες όπως τις θέλεις (π.χ. τη νύχτα 3 ώρες, τη μέρα 2) και διάλεξε ποιο νούμερο κάνει την καθεμία. Το νούμερο μετρά και στους κανόνες: ο κανόνας «3ο/4ο νούμερο» και το «Αυστηρά Άοπλοι» κοιτούν το νούμερο που διάλεξες. Γράφονται στις Θέσεις και στη ΦΡΟΥΡΑ με τη σειρά της ώρας από τις ${start}.</span><//>`;
}
export function HoursField({ id, mode, setMode, sh, setSh, labels, rot, start, fixed }: P) {
  const slots = mode === 'shift' && !sh.own && !shiftBad(sh) ? shiftSlots(start, shiftOf(sh), labels.length) : [];
  // πρώτη φορά στις δικές μου βάρδιες: ξεκινά από τις βάρδιες του «κάθε τόσες ώρες», να μη γράφεις από το μηδέν
  const pick = (own: boolean) => setSh({ ...sh, own, ...(own && !(sh.list || []).length ? { list: shiftList(start, shiftOf({ ...sh, own: false }), labels.length) } : {}) });
  return html`<div className="field"><span className="field__label">Ώρες</span>
    ${!rot && html`<${Segmented} small=${true} value=${mode} onChange=${setMode} items=${[{ value: 'day', label: 'Όλη μέρα' }, { value: 'fixed', label: 'Ίδιες ώρες' }, { value: 'shift', label: 'Βάρδιες' }]}/>`}
    ${mode === 'day' && html`<span className="field__help">Χωρίς ώρες στις Θέσεις και στο έντυπο, όπως η μαγειρεία.</span>`}
    ${mode === 'fixed' && fixed}
    ${mode === 'shift' && html`<${Segmented} small=${true} value=${sh.own ? 'own' : 'every'} onChange=${(v: string) => pick(v === 'own')} items=${[{ value: 'every', label: 'Κάθε τόσες ώρες' }, { value: 'own', label: 'Δικές μου βάρδιες' }]}/>`}
    ${mode === 'shift' && sh.own && html`<${OwnShifts} id=${id} sh=${sh} setSh=${setSh} labels=${labels} start=${start}/>`}
    ${mode === 'shift' && !sh.own && html`<${Fragment}><div className="field-row" style=${{ alignItems: 'flex-start' }}>
      <div className="field"><label className="field__label" htmlFor=${id + '-ev'}>Αλλάζει κάθε</label><${Select} id=${id + '-ev'} className="ui-input" value=${sh.every} onChange=${(e: any) => setSh({ ...sh, every: +e.target.value })}>${SHIFT_EVERY.map(m => html`<option key=${m} value=${m}>${everyTxt(m)}</option>`)}<//></div>
      <${TimeField} id=${id + '-from'} label="Από" value=${sh.from || ''} onChange=${(v: string) => setSh({ ...sh, from: v })} help=${'Κενό = ' + start + ', η αρχή της υπηρεσίας'}/>
      <${TimeField} id=${id + '-to'} label="Ως" value=${sh.to || ''} onChange=${(v: string) => setSh({ ...sh, to: v })} help=${'Κενό = ' + start + ' της επόμενης'}/></div>
      <div className="shiftprev">${slots.map((t: string[], i: number) => html`<div key=${i}><b>${labels[i]}</b><span>${t.map((x, j) => html`<span key=${j} className="nw mono">${x}</span>`)}</span><small>${t.length} ${t.length === 1 ? 'βάρδια' : 'βάρδιες'}</small></div>`)}</div>
      ${slots.length > 1 && slots.some((t: string[]) => t.length !== slots[0].length) && html`<${Alert} tone="warn"><span>Οι βάρδιες δεν μοιράζονται ίσα: ${slots.map((t: string[], i: number) => labels[i] + ' ' + t.length).join(', ')}. Άλλαξε το «Αλλάζει κάθε» ή το «Από/Ως» αν θέλεις ίσα.</span><//>`}
      <span className="field__help">Γράφονται στις Θέσεις και στη ΦΡΟΥΡΑ, μία γραμμή για κάθε βάρδια. Η αρχή της υπηρεσίας (${start}) αλλάζει στους Κανόνες.</span><//>`}
  </div>`;
}
export const timesHelp = (r?: Rules | null, st?: Pick<Settings, 'dutyStart'> | null) => 'Η μέρα της υπηρεσίας είναι ' + dutyStartOf(st) + ' → ' + dutyStartOf(st) + '. Αν γυρίζει πριν ξεκινήσει μια θέση (π.χ. στις 12:00), μπαίνει σε αυτή την ίδια μέρα. Αν φεύγει πριν τελειώσει η υπηρεσία της προηγούμενης μέρας (π.χ. στις 10:00), δεν μπαίνει σε αυτήν. Αν γυρίζει ως την ώρα εξόδου της μέρας (' + outTimesTxt(r) + '), βγαίνει κανονικά έξοδο εκείνη τη μέρα· ως τις ' + (r?.hkTime || DEFAULT_HK_TIME) + ' μετρά παρών και στην ' + HK() + '. Χωρίς ώρες μετρά όλη η μέρα.';
export function ChangePlanList({ plan }: P) {
  return html`<ul className="plan">${plan.files.map((f: P, i: number) => html`<li key=${i} className=${f.warn ? 'is-warn' : ''}><span className="plan__ic">${f.warn ? '!' : '✓'}</span><div><span className="plan__fn">${f.fn}</span><small>${f.desc}</small></div></li>`)}</ul>`;
}
// Κουμπιά ημερών: μέρα από πάνω, ημερομηνία από κάτω· με count (π.χ. κενές θέσεις) δίπλα στην ημερομηνία
export function DateBar({ value, onChange, days, count }: P) {
  const { state, today, tomorrow } = useStore();
  return html`<${Strip} className="datebar" role="group" aria-label="Ημερομηνία">${days.map((d: ISODate) => {
    const hol = isHol(state.settings, d); const n: number | null = count ? count(d) : null;
    const tip = [hol && 'Αργία: ' + holName(state.settings, d), n != null && (n ? n + (n === 1 ? ' κενή θέση' : ' κενές θέσεις') : 'Πλήρης')].filter(Boolean).join(' · ');
    return html`<button key=${d} type="button" className=${cx('daybtn', hol && 'is-hol')} aria-pressed=${value === d} data-tip=${tip || undefined} onClick=${() => onChange(d)}><span className="daybtn__d">${dow(d)}${d === today ? ' σήμερα' : d === tomorrow ? ' αύριο' : ''}</span><span className="daybtn__n">${dm(d)}${n == null ? '' : n ? html` · <b>${n}</b>` : ' ✓'}</span></button>`;
  })}
    <${DateField} className="ui-input datebar__pick" aria-label="Άλλη ημερομηνία" value=${value} onChange=${(e: any) => e.target.value && onChange(e.target.value)}/><//>`;
}

/* ExcelSheet: ζωγραφίζει SheetModel και επισημαίνει τα κελιά που άλλαξαν */
// rich: γραμμές με υπογραμμισμένα κομμάτια (ΗΚΑΙ, ποινές)· το v κρατά το ίδιο κείμενο απλό
export interface Cell { v: string; s: string; cs: number; rs: number; rich?: Line[] }
export interface SheetModel { cols: number[]; rows: (Cell | null)[][] }
export const E = (v: unknown, s?: string, cs?: number, rs?: number): Cell => ({ v: v == null ? '' : lowerOrd(String(v)), s: s || '', cs: cs || 1, rs: rs || 1 });
// Γραμμή του φύλλου: ξαναζωγραφίζεται μόνο όταν άλλαξε κελί της ή η επισήμανσή της
const sameCell = (a: Cell | null, b: Cell | null) => a === b || (!!a && !!b && a.v === b.v && a.s === b.s && a.cs === b.cs && a.rs === b.rs);
const sameRow = (a: (Cell | null)[], b: (Cell | null)[]) => a === b || (a.length === b.length && a.every((c, i) => sameCell(c, b[i])));
const XlRow = memo(function XlRow({ r, ri, fl, gen }: { r: (Cell | null)[]; ri: number; fl?: Set<number>; gen: number }) {
  return html`<tr><th>${ri + 1}</th>${r.map((c, ci) => { if (!c) return null; const f = !!fl && fl.has(ci); return html`<td key=${ci + (f ? 'f' + gen : '')} colSpan=${c.cs} rowSpan=${c.rs} className=${cx(c.s, f && 'flash')}>${c.rich ? c.rich.map((l, i) => html`<${Fragment} key=${i}>${i > 0 && html`<br/>`}${l.map((r, j) => (r.u ? html`<u key=${j}>${r.t}</u>` : r.t))}<//>`) : c.v}</td>`; })}</tr>`;
}, (a, b) => a.ri === b.ri && a.fl === b.fl && (!a.fl || a.gen === b.gen) && sameRow(a.r, b.r));

// Μεγάλα φύλλα (μηνιαίο πλέγμα: 150 άτομα × 31 μέρες ≈ 6.000 κελιά) σε κομμάτια των 20 γραμμών:
// ζωγραφίζονται μόνο όσα είναι κοντά στην οθόνη, τα άλλα κρατούν μόνο το ύψος τους. Όχι όταν υπάρχουν
// κελιά σε πολλές γραμμές (rowSpan), γιατί δεν κόβονται σε κομμάτια.
const CHUNK = 20, ROW_H = 29;
const chunked = (m: SheetModel) => m.rows.length > CHUNK * 3 && m.rows.every(r => r.every(c => !c || c.rs === 1));
function XlChunk({ i, rows, start, show, h, span, flash, gen, io, heights }: P) {
  const ref = useRef<HTMLTableSectionElement>(null);
  useEffect(() => { const el = ref.current!; io.observe(el); return () => io.unobserve(el); }, [io]);
  useLayoutEffect(() => { if (show) heights.current[i] = ref.current!.offsetHeight; });
  return html`<tbody ref=${ref} data-chunk=${i}>${show ? rows.map((r: (Cell | null)[], k: number) => html`<${XlRow} key=${start + k} r=${r} ri=${start + k} fl=${flash.get(start + k)} gen=${gen}/>`)
    : html`<tr className="xl__gap" style=${{ height: h + 'px' }}><td colSpan=${span}></td></tr>`}</tbody>`;
}

export const ExcelSheet = memo(function ExcelSheet({ model, fileName, sheetName, meta, footer }: { model: SheetModel; fileName: string; sheetName: string; meta?: string; footer?: string }) {
  // Επισήμανση μόνο όταν αλλάζουν κελιά του ίδιου εντύπου (π.χ. ανάθεση)· όχι σε άλλη μέρα/μήνα ή αναζήτηση,
  // όπου αλλάζουν όλα και η επισήμανση χιλιάδων κελιών θα κόλλαγε την οθόνη χωρίς να λέει κάτι
  const prev = useRef<{ model: SheetModel; doc: string } | null>(null); const [flash, setFlash] = useState({ rows: new Map<number, Set<number>>(), gen: 0 });
  useEffect(() => {
    const p = prev.current; const doc = fileName + '|' + sheetName;
    if (p && p.model !== model && p.doc === doc && p.model.rows.length === model.rows.length && p.model.cols.length === model.cols.length) {
      const ch = new Map<number, Set<number>>();
      model.rows.forEach((r, ri) => { const o = p.model.rows[ri]; if (o === r) return; r.forEach((c, ci) => { if (c && !sameCell(c, o[ci])) { let x = ch.get(ri); if (!x) ch.set(ri, x = new Set()); x.add(ci); } }); });
      if (ch.size) setFlash(f => ({ rows: ch, gen: f.gen + 1 }));
    }
    prev.current = { model, doc };
  }, [model]);
  useEffect(() => { if (!flash.rows.size) return; const t = setTimeout(() => setFlash(f => ({ rows: new Map(), gen: f.gen })), 1900); return () => clearTimeout(t); }, [flash]);
  const letters = model.cols.map((_, i) => (i < 26 ? String.fromCharCode(65 + i) : String.fromCharCode(64 + Math.floor(i / 26)) + String.fromCharCode(65 + (i % 26))));
  // «Χωρά»: το έντυπο μικραίνει ώστε να φαίνεται όλο το πλάτος (CSS zoom, υπολογίζεται μόνο όταν αλλάζει το πλάτος)
  const { prefs, set } = usePrefs(); const fit = prefs.xlZoom === 'fit';
  const box = useRef<HTMLDivElement>(null); const [cw, setCw] = useState(0);
  useEffect(() => {
    const el = box.current; if (!el || !fit) return;
    const ro = new ResizeObserver(() => setCw(el.clientWidth)); ro.observe(el); setCw(el.clientWidth);
    return () => ro.disconnect();
  }, [fit]);
  const natural = 28 + model.cols.reduce((a, w) => a + (w || 64), 0);
  const z = fit && cw > 0 && natural > cw ? Math.max(0.4, (cw - 2) / natural) : 1;
  // ποια κομμάτια είναι κοντά στην οθόνη (με περιθώριο, για να μη φαίνεται κενό στο γρήγορο κύλισμα)
  const [vis, setVis] = useState(() => new Set([0, 1]));
  const heights = useRef<number[]>([]);
  const [io] = useState(() => new IntersectionObserver(es => setVis(v => {
    const n = new Set(v); es.forEach(e => { const i = +(e.target as HTMLElement).dataset.chunk!; if (e.isIntersecting) n.add(i); else n.delete(i); });
    return n.size === v.size && [...n].every(i => v.has(i)) ? v : n;
  }), { rootMargin: '600px 0px' }));
  useEffect(() => () => io.disconnect(), [io]);
  const big = useMemo(() => chunked(model), [model]);
  const nc = Math.ceil(model.rows.length / CHUNK);
  const rowH = () => { let h = 0, n = 0; heights.current.forEach((x, i) => { if (x && i < nc) { h += x; n += Math.min(CHUNK, model.rows.length - i * CHUNK); } }); return n ? h / n : ROW_H; };
  const body = big ? Array.from({ length: nc }, (_, i) => {
    const rows = model.rows.slice(i * CHUNK, (i + 1) * CHUNK);
    return html`<${XlChunk} key=${i} i=${i} rows=${rows} start=${i * CHUNK} show=${vis.has(i)} h=${Math.round(rows.length * rowH())} span=${model.cols.length + 1} flash=${flash.rows} gen=${flash.gen} io=${io} heights=${heights}/>`;
  }) : html`<tbody>${model.rows.map((r, ri) => html`<${XlRow} key=${ri} r=${r} ri=${ri} fl=${flash.rows.get(ri)} gen=${flash.gen}/>`)}</tbody>`;
  return html`<div className="xl" aria-label=${'Προεπισκόπηση ' + fileName}>
    <div className="xl__bar"><span className="xl__fn">${fileName}</span><span>· φύλλο «${sheetName}»</span><span className="xl__meta">${meta}</span>
      <button type="button" className="xl__zoom" aria-pressed=${fit} data-tip=${fit ? 'Σε πραγματικό μέγεθος (100%)' : 'Να χωρά όλο το πλάτος'} data-tip-side="left" onClick=${() => set('xlZoom', fit ? '100' : 'fit')}>${fit ? 'Χωρά' + (z < 1 ? ' · ' + Math.round(z * 100) + '%' : '') : '100%'}</button></div>
    <div className="xl__scroll" ref=${box}><table style=${z < 1 ? { width: natural + 'px', minWidth: 0, zoom: z } : undefined}>
      <colgroup><col style=${{ width: '28px' }}/>${model.cols.map((w, i) => html`<col key=${i} style=${w ? { width: w + 'px' } : undefined}/>`)}</colgroup>
      <thead><tr><th></th>${model.cols.map((_, i) => html`<th key=${i}>${letters[i]}</th>`)}</tr></thead>
      ${body}
    </table></div>
    ${footer && html`<div className="xl__foot">${footer}</div>`}
  </div>`;
});

/* Βγάζει ένα έντυπο από το template και ανοίγει το αρχείο στο Excel (ή, με print, την προεπισκόπηση εκτύπωσης).
   Πρώτα ο προέλεγχος (έρευνα §3.6): ✕ σταματά με «Δείξε μου», ⚠ θέλει «Το ξέρω, συνέχισε» και γράφεται στο ιστορικό. */
// tpl: το αρχείο υπηρεσιών της μονάδας δεν γέμισε (χάρτης που δεν τελείωσε, άγνωστο έντυπο): το παράθυρο δίνει «Άνοιξε τον χάρτη…» και «Βγάλ' το με το έντυπο της εφαρμογής»
type Gate = { kind: ExportKind; date: ISODate; label: string; print: boolean; sigs?: Sig[]; headId?: string; checks: Check[]; tpl?: TplStop; ack?: boolean; resolve: (ok: boolean) => void };
const ExportBusyCtx = createContext<ExportKind | null>(null);
// sigs: υπογραφές μόνο για αυτή τη φορά
const ExportCtx = createContext<(kind: ExportKind, date: ISODate, label: string, print?: boolean, sigs?: Sig[], headId?: string) => Promise<boolean>>(async () => false);
/* Εκτύπωση ενός Excel που υπάρχει ήδη (έντυπο που βγήκε, αρχείο από τα «Αρχεία Excel»), χωρίς Excel */
export function usePrintFile() {
  const toast = useToast();
  return useCallback(async (file: string, sheet?: string | string[]) => {
    let r: Awaited<ReturnType<typeof window.api.printFile>>;
    try { r = await window.api.printFile(file, sheet); } catch (e) { r = { ok: false, error: String(e) }; }
    if (!r.ok) toast({ tone: 'bad', title: 'Δεν άνοιξε η εκτύπωση.', text: r.error });
    return r.ok;
  }, [toast]);
}
export const GO: Record<string, (d: ISODate) => [string, Record<string, unknown>]> = {
  guard: d => ['guard', { guardDate: d, }], outs: d => ['outs', { outDate: d }], records: () => ['hkai', { hkTab: 'pun' }],
  settings: () => ['templates', { tab: 'settings' }], people: () => ['people', {}], cadre: () => ['cadre', {}]
};
// «Βγήκε η ΦΡΟΥΡΑ» αλλά «Βγήκαν οι εξοδούχοι» (πλήρης έλεγχος 4/12): το ρήμα ακολουθεί το άρθρο του label
export const verbFor = (label: string, one: string, many: string) => (/^(οι|τα) /.test(label) ? many : one);
export function ExportProvider({ children }: P) {
  const toast = useToast(); const { sync } = useStore(); const nav = useNav(); const printFile = usePrintFile(); const openMap = useMapOpen();
  const [gate, setGate] = useState<Gate | null>(null);
  // Ποιο έντυπο βγαίνει τώρα: τα κουμπιά δείχνουν «Δημιουργία…» και δεύτερο κλικ δεν ξεκινά δεύτερη εξαγωγή
  const [busy, setBusy] = useState<ExportKind | null>(null); const busyRef = useRef(false);
  const exec = useCallback(async (kind: ExportKind, date: ISODate, label: string, ack: boolean, print = false, sigs?: Sig[], headId?: string, appTpl = false): Promise<boolean> => {
    if (busyRef.current) return false;
    busyRef.current = true; setBusy(kind);
    let r: Awaited<ReturnType<typeof window.api.exportFile>>;
    try { r = await window.api.exportFile(kind, date, { open: !print, print, ack, ...(sigs ? { sigs } : {}), ...(headId ? { headId } : {}), ...(appTpl ? { appTpl: true } : {}) }); }
    catch (e) { r = { ok: false, error: String(e) } as typeof r; }
    finally { busyRef.current = false; setBusy(null); }
    if (!r.ok) {
      const tpl = r.tplStop;
      if (r.checks && r.checks.length) return new Promise<boolean>(resolve => setGate(g => { g && g.resolve(false); return { kind, date, label, print, sigs, headId, checks: r.checks!, ...(tpl ? { tpl, ack } : {}), resolve }; }));
      toast({ tone: 'bad', title: `Δεν βγήκε ${label}.`, text: r.error, actions: r.locked ? [{ label: 'Ξανά', fn: () => { exec(kind, date, label, ack, print, sigs, headId, appTpl); } }] : undefined });
      return false;
    }
    await sync();   // «βγήκε» και ιστορικό: μόνο ό,τι άλλαξε
    const file = r.file;
    toast({ ...(r.warnings.length ? { tone: 'warn', title: `${verbFor(label, 'Βγήκε', 'Βγήκαν')} ${label}, με ${warnN(r.warnings.length)}`, items: r.warnings } : { title: `${verbFor(label, 'Βγήκε', 'Βγήκαν')} ${label}` }), text: file.split(/[\\/]/).pop(), actions: [...(print ? [] : [{ label: 'Εκτύπωση', fn: () => { printFile(file); } }]), { label: 'Φάκελος', fn: () => window.api.openFolder('output') }] });
    return true;
  }, [toast, sync, printFile]);
  const start = useCallback((kind: ExportKind, date: ISODate, label: string, print?: boolean, sigs?: Sig[], headId?: string) => exec(kind, date, label, false, !!print, sigs, headId), [exec]);
  const close = (ok: boolean) => { const g = gate; setGate(null); g && g.resolve(ok); };
  const errs = gate ? gate.checks.filter(c => c.level === 'err') : [];
  const warns = gate ? gate.checks.filter(c => c.level === 'warn') : [];
  const show = (c: Check) => { const g = gate!; close(false); if (c.go) { const [v, p] = GO[c.go](g.date); nav.go(v, p); } };
  return html`<${ExportCtx.Provider} value=${start}><${ExportBusyCtx.Provider} value=${busy}>${children}
    ${gate && html`<${Dialog} role="alertdialog" title=${gate.tpl ? 'Το πρότυπο «' + gate.tpl.file + '» δεν είναι έτοιμο' : errs.length ? 'Δεν ' + verbFor(gate.label, 'μπορεί να βγει ', 'μπορούν να βγουν ') + gate.label : 'Έλεγχος πριν ' + verbFor(gate.label, 'βγει ', 'βγουν ') + gate.label} description=${dayName(gate.date) + ' ' + dmy(gate.date)} onClose=${() => close(false)}
      footer=${gate.tpl ? html`<${Button} variant="outline" onClick=${() => close(false)}>Άκυρο<//>
          <${Button} variant="outline" data-tip="Μόνο αυτή τη φορά. Το αρχείο σου μένει στα Αρχεία Excel." onClick=${async () => { const g = gate!; setGate(null); g.resolve(await exec(g.kind, g.date, g.label, !!g.ack, g.print, g.sigs, g.headId, true)); }}>Βγάλ' το με το έντυπο της εφαρμογής<//>
          <${Button} data-autofocus="" onClick=${() => { const g = gate!; close(false); openMap(g.tpl!.form); }}>Άνοιξε τον χάρτη…<//>`
        : errs.length ? html`<${Button} data-autofocus="" onClick=${() => close(false)}>Κλείσιμο<//>` : html`<${Button} variant="outline" data-autofocus="" onClick=${() => close(false)}>Άκυρο<//><${Button} onClick=${async () => { const g = gate!; setGate(null); g.resolve(await exec(g.kind, g.date, g.label, true, g.print, g.sigs, g.headId)); }}>Το ξέρω, συνέχισε<//>`}>
      <ul className="preflight">${[...errs, ...warns].map((c, i) => html`<li key=${i} className=${c.level === 'err' ? 'is-err' : 'is-warn'}><span className="preflight__ic">${c.level === 'err' ? '✕' : '⚠'}</span><span>${c.text}</span>${c.go && html`<${Button} size="sm" variant="link" onClick=${() => show(c)}>Δείξε μου<//>`}</li>`)}</ul>
      <p className="note" style=${{ margin: 0 }}>${gate.tpl ? 'Η εφαρμογή γράφει σε έντυπο άλλης μονάδας μόνο όταν ξέρει τι μπαίνει σε κάθε κελί. Στον χάρτη το λες μία φορά.' : errs.length ? 'Διόρθωσε τα ✕ και ξαναδοκίμασε. Έτσι δεν φεύγει ποτέ λάθος έντυπο.' : 'Αν συνεχίσεις, οι προειδοποιήσεις γράφονται στο Ιστορικό.'}</p>
    <//>`}<//><//>`;
}
export const useExport = () => useContext(ExportCtx);
export const useExportBusy = () => useContext(ExportBusyCtx);
// pick: το «Επικεφαλίδα:» της οθόνης (το ίδιο κουτάκι δείχνει και την προεπισκόπηση)· χωρίς αυτό το κουμπί έχει δικό του
export function ExportButton({ kind, date, label, variant, size, disabled, pick }: P) {
  const ex = useExport(); const busy = useExportBusy(); const own = useHeadPick(sigFormOf(kind)); const hp = pick || own;
  return html`<${Fragment}>${hp.node}<${Button} variant=${variant} size=${size} disabled=${!!busy || disabled} onClick=${() => ex(kind, date, label, false, undefined, hp.take())}>${busy === kind ? 'Δημιουργία…' : 'Βγάλε το Excel'}<//><${PrintButton} kind=${kind} date=${date} label=${label} size=${size} disabled=${disabled} take=${hp.take}/><${SigsButton} kind=${kind} date=${date} label=${label} size=${size} disabled=${disabled} headId=${hp.headId} take=${hp.take}/><//>`;
}
/* «Υπογραφές…»: βγαίνει με άλλες υπογραφές αυτή τη φορά (ή και τις επόμενες, στις Ρυθμίσεις) */
export function SigsButton({ kind, date, label, variant = 'ghost', size, disabled, headId, take }: P) {
  const ex = useExport(); const busy = useExportBusy();
  return html`<${SigsMenu} form=${sigFormOf(kind)} date=${date} label=${label} variant=${variant} size=${size} disabled=${!!busy || disabled} headId=${headId} go=${(pr: boolean, sigs?: Sig[], hid?: string) => ex(kind, date, label, pr, sigs, hid ?? take?.())}/>`;
}
/* Το ίδιο σε κάθε έντυπο (Michael, 22/10): βάζεις, βγάζεις ή αλλάζεις σειρά στις υπογραφές, και «Θέσεις στο χαρτί…» για να
   σύρεις κεφαλίδα, ημερομηνία, τίτλο και υπογραφές. go(εκτύπωση, υπογραφές μόνο για αυτή τη φορά)· print: έχει και εκτύπωση */
export function SigsMenu({ form, date, label, go, print = true, variant = 'ghost', size, disabled, headId }: { form: LayoutForm; date: ISODate; label: string; go: (print: boolean, sigs?: Sig[], headId?: string) => unknown; print?: boolean; variant?: string; size?: string; disabled?: boolean; headId?: string }) {
  const { state, run } = useStore(); const [open, setOpen] = useState(false);
  const [lay, setLay] = useState<Sig[] | null>(null);   // «Θέσεις στο χαρτί…» με τις υπογραφές που βλέπεις στον διάλογο
  const cur = sigsSaved(state.settings, form); const name = label.replace(/^(η|οι|το) /, '');
  const onGo = async (sigs: Sig[], keep: boolean, pr: boolean, hid?: string) => {
    // άλλο πλήθος υπογραφών: οι θέσεις που είχες σύρει για τις υπογραφές δεν ταιριάζουν πια
    const l = sigs.length !== cur.length && state.settings.layout?.[form] ? { layout: { ...state.settings.layout, [form]: dropSigMoves(state.settings.layout[form]) } } : {};
    if (keep && !(await run({ t: 'setSettings', settings: { sigs: { ...(state.settings.sigs || {}), [form]: sigs }, ...l }, text: 'υπογραφές ' + name + ': ' + sigsText(sigs) }, false))) return;
    go(pr, keep ? undefined : sigs, hid);
  };
  const saveLayout = async (l: Layout | undefined) => {
    const all = { ...(state.settings.layout || {}) }; if (l) all[form] = l; else delete all[form];
    await run({ t: 'setSettings', settings: { layout: all }, text: 'θέσεις στο χαρτί: ' + name }, 'Αποθηκεύτηκαν οι θέσεις: ' + name);
  };
  return html`<${Fragment}><${Button} variant=${variant} size=${size} disabled=${disabled} onClick=${() => setOpen(true)} data-tip=${'Υπογραφές: ' + sigsText(cur) + '. Βάλε, βγάλε ή άλλαξε σειρά, για αυτή τη φορά ή για πάντα, ή σύρε κεφαλίδα και υπογραφές αλλού πάνω στο χαρτί.'}>Υπογραφές…<//>
    ${open && html`<${SigsDialog} title=${name} form=${form} headId=${headId} initial=${cur} print=${print} keepText="Να μείνουν έτσι και για τις επόμενες φορές (Ρυθμίσεις › Υπογραφές)" onGo=${onGo} onClose=${() => setOpen(false)} onLayout=${setLay}/>`}
    ${lay && html`<${LayoutDialog} title=${name} form=${form} sigs=${lay} initial=${state.settings.layout?.[form]} onClose=${() => setLay(null)} onSave=${saveLayout}
      req=${(l: Layout) => ({ form, date, sigs: lay, layout: l, headId })}/>`}<//>`;
}
/* Εκτύπωση: βγαίνει το Excel όπως πάντα και ανοίγει προεπισκόπηση με τον διάλογο εκτυπωτή των Windows (χωρίς Excel) */
export function PrintButton({ kind, date, label, variant = 'ghost', size, disabled, take }: P) {
  const ex = useExport(); const busy = useExportBusy();
  return html`<${Button} variant=${variant} size=${size} disabled=${!!busy || disabled} onClick=${() => ex(kind, date, label, true, undefined, take?.())} data-tip="Βγαίνει το Excel και ανοίγει προεπισκόπηση εκτύπωσης. Δεν χρειάζεται Excel.">${Icon.print}Εκτύπωση<//>`;
}
export function TemplateNote({ ids }: { ids: string[] }) {
  const { boot, state } = useStore(); const nav = useNav();
  const spen = phaseBase(state.settings) === 'spen';
  const ts = ids.map(id => boot.templates.find(t => t.id === id && (id !== 'froura' || (t.file === 'froura-spen.xlsx') === spen))).filter(Boolean) as Boot['templates'];
  return html`<span className="tplnote">Από template: ${ts.map((t, i) => html`<span key=${t.file}>${i ? ', ' : ''}<b>${t.name}</b>${t.custom ? ' (δικό σου)' : ''}</span>`)} · <${Button} variant="link" onClick=${() => nav.go('templates', { tab: 'templates' })}>Templates<//></span>`;
}
type Boot = import('../shared/api').Boot;

/* Ορατό ενεργό φίλτρο με ✕ (έρευνα §3.7) */
export function ActiveFilter({ parts, onClear, extra }: { parts: (string | false | null | undefined)[]; onClear: () => void; extra?: any }) {
  const ps = parts.filter(Boolean) as string[];
  if (!ps.length) return null;
  return html`<span className="actfilter" role="status">Φίλτρο: <b>${ps.join(' · ')}</b>${extra}<button type="button" aria-label="Καθάρισε το φίλτρο" data-tip="Καθάρισε το φίλτρο" onClick=${onClear}>✕</button></span>`;
}

/* Αντίγραφο σε USB (έρευνα §4.2): ένα κουμπί, και υπενθύμιση στο «Σήμερα» αν πέρασαν πάνω από 7 μέρες */
export function useUsbCopy() {
  const { refresh } = useStore(); const toast = useToast();
  return useCallback(async () => {
    const r = await window.api.usbCopy(); if (!r) return false;
    if (!r.ok) { toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error }); return false; }
    await refresh();
    toast(r.warning ? { tone: 'warn', title: 'Πάρθηκε αντίγραφο, αλλά:', text: r.warning } : { text: 'Πάρθηκε αντίγραφο στο ' + r.file + '. Κράτα το USB έξω από το PC.' });
    return true;
  }, [refresh, toast]);
}

/* Υπόμνημα κωδικών (έρευνα 10): τι σημαίνει κάθε κωδικός και τι κάνει στην εφαρμογή. Βγαίνει από τον ίδιο πίνακα που χρησιμοποιούν οι κανόνες. */
const SHORTCUTS = (): [string, string][] => [
  ['Ctrl K', 'Αναζήτηση προσώπου ή ενέργειας από οπουδήποτε'], ['Ctrl F', 'Αναζήτηση στη λίστα της οθόνης'], ['Ctrl N', 'Δήλωσε κατάσταση (ιατρικό, άδεια, έξοδος, ποινή)'],
  ['Ctrl Z', 'Αναίρεση της τελευταίας ενέργειας'], ['Alt 1 … 9', 'Σήμερα, Στρατιώτες, Στελέχη, Υπηρεσίες, Εξοδούχοι, Ιατρικά, Δύναμη, ' + HK() + ' (με Ποινές, Άδειες, Αιτήσεις), Οπλισμός'], ['Alt 0', 'Ρυθμίσεις'], ['Ctrl E', 'Έντυπα (δικά σου Excel)'],
  ['Alt ←', 'Πίσω στην προηγούμενη οθόνη (και το πλαϊνό κουμπί του ποντικιού)'], ['Ctrl B', 'Μενού πλήρες ή μόνο εικονίδια'], ['F1', 'Οδηγός χρήσης για την οθόνη που βλέπεις'], ['Shift F1', 'Αυτό το υπόμνημα'], ['Esc', 'Κλείσιμο παραθύρου ή καρτέλας']
];
export function LegendDialog({ onClose }: { onClose: () => void }) {
  const nav = useNav();
  const CAT: Record<string, string> = { med: 'Ιατρικό', other: 'Άλλο', pun: 'Ποινή', abs: 'Απουσία', out: 'Έξοδος', kol: 'Κωλυόμενος' };
  return html`<${Dialog} size="lg" title="Υπόμνημα κωδικών" description="Τι σημαίνει κάθε κωδικός και τι αλλάζει στις υπηρεσίες, στις εξόδους και στην ${HK()}." onClose=${onClose} footer=${html`<${Button} variant="outline" onClick=${() => nav.go('guide')}>Οδηγός χρήσης<//><${Button} onClick=${onClose}>Κλείσιμο<//>`}>
    <table className="legend"><thead><tr><th>Κωδικός</th><th>Σημαίνει</th><th>Τι κάνει</th></tr></thead><tbody>
      ${TYPE_KEYS.map(k => { const t = TYPES[k]; return html`<tr key=${k}><td><${Badge} tone=${t.tone}>${t.label}<//></td><td>${t.long}<small className="muted"> · ${CAT[t.cat] || t.cat}${t.code ? ' · στο ημερολόγιο: ' + t.code : ''}</small></td><td>${effects(t) || 'Μπαίνει κανονικά σε υπηρεσίες και έξοδο'}${k === 'PUN' ? '. Αιτείται στην ' + HK() + ' και ισχύει όταν εγκριθεί.' : ''}</td></tr>`; })}
    </tbody></table>
    <p className="note" style=${{ margin: '10px 0 0' }}>Στις υπηρεσίες: <b>Ένοπλη</b> θέση = δεν μπαίνουν ΕΑ, ΕΥ, ΕΟ, ΝΟΣ, ΣΤΕΠ. <b>★</b> = υπηρεσία σε ΣΚ ή αργία. <b>⚠</b> = πέρασε παρά τον κανόνα. Στον έλεγχο υπηρεσιών: Θ θαλαμοφύλακας · Μ μαγειρεία · ΛΥ Λ/Υ-Δ/Υ.</p>
    <h3 style=${{ fontSize: '15px', margin: '14px 0 6px' }}>Συντομεύσεις</h3>
    <table className="legend"><tbody>${SHORTCUTS().map(([k, t]) => html`<tr key=${k}><td className="nw"><${Kbd}>${k}<//></td><td>${t}</td></tr>`)}</tbody></table>
  <//>`;
}

// Κλείσιμο παραθύρου με δουλειά που δεν προστέθηκε (Michael, 19/10: «δεν θα θέλαμε να χάσουμε τη δουλειά»):
// προστίθεται τώρα, κλείνει χωρίς προσθήκη ή γυρνάς πίσω. Esc και κλικ έξω = Πίσω
export function UnsavedDialog({ title, children, saveLabel, canSave, onSave, discardLabel, onDiscard, onBack }: P) {
  // με «Πίσω» ο κέρσορας γυρνά εκεί που έγραφες
  const [prev] = useState(() => document.activeElement as HTMLElement | null);   // πριν πάρει το κουμπί του παραθύρου τον κέρσορα
  useEffect(() => () => { if (prev && prev.isConnected) prev.focus(); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  return html`<${Dialog} role="alertdialog" title=${title} onClose=${onBack} footer=${html`
    <${Button} variant="ghost" onClick=${onDiscard}>${discardLabel}<//>
    <${Button} variant="outline" data-autofocus=${canSave ? undefined : ''} onClick=${onBack}>Πίσω<//>
    <${Button} disabled=${!canSave} data-autofocus=${canSave ? '' : undefined} onClick=${onSave}>${saveLabel}<//>`}>
    ${children}
  <//>`;
}

// «Ρυθμίσεις › …» ως σύνδεσμος που ανοίγει το σωστό σημείο (UX Χ5, 22/10· πριν ήταν απλό κείμενο). Μέσα σε παράθυρο το κλείνει
// πρώτα· αν έχει αλλαγές, ρωτά όπως το ✕. Στην ίδια οθόνη (π.χ. άλλη ενότητα των Ρυθμίσεων) ρωτά για όσα δεν αποθηκεύτηκαν.
export function GoLink({ view, params, children }: { view: string; params?: Record<string, any>; children: any }) {
  const nav = useNav(); const leave = useContext(DialogLeave);
  const go = () => { if (view === nav.view) requestLeave(() => nav.go(view, params)); else nav.go(view, params); };
  return html`<${Button} variant="link" className="golink" onClick=${() => (leave ? leave(go) : go())}>${children}<//>`;
}
