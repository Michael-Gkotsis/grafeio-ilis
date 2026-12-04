// Στρατιώτες › «Ημερολόγιο μήνα» (Michael, 1/12, 7a): στρατιώτες × μέρες του μήνα με την υπηρεσία (κωδικός θέσης), την άδεια/ιατρικό, την κίνηση,
// την Έξοδο/ΔΝ και την εξαίρεση από υπηρεσίες. Κοινό MonthGrid με το «Πρόγραμμα αδειών» (σύρε πάνω στις μέρες → μενού). Η λογική στο shared/monthCal.ts.
// Όλα γράφονται με τις υπάρχουσες εντολές (δήλωση κατάστασης, outs, setSkip), άρα Άδειες, ΗΚΑΙ και Εξοδούχοι βλέπουν τα ίδια δεδομένα.
import { useEffect, useMemo, useRef, useState } from 'react';
import { html, Alert, Badge, Button, Dialog, Sheet, Strip, useToast, warnN } from '../ui';
import { WarnList } from '../warnList';
import type { WarnPart } from '../fillWarn';
import { useNav, useStore } from '../store';
import { MonthGrid, type GridRow, type GridSel } from '../monthGrid';
import { StatusFixDialog } from './people';
import { MoveDialog } from './moves';
import { useSwapDuties } from '../swapDuties';
import { dutyWhy, useCalDuty } from '../calDuty';
import { usePrefs } from '../prefs';
import type { SwapCell } from '../../shared/swapDuties';
import { RkName, rkShort } from '../rankName';
import { monthLabel, rangeTxt, shiftMonth } from '../../shared/cadrePlan';
import { CAL_DN, CAL_OUT, calInUnit, calModel, calMoveInit, calSeats, calWarns, warnKey, type CalCell } from '../../shared/monthCal';
import { fullName, postTxt, shortName, TYPES, type Person, type Status } from '../../shared/domain';
import { allPosts, nextFor } from '../../shared/rules';
import { moveStatus, statusLbl } from '../../shared/ranks';
import { isUnit } from '../../shared/mode';
import { autoOn } from '../../shared/autoOut';
import { addDays, dm, dow, type ISODate } from '../../shared/dates';

type Kind = 'OUT' | 'DN' | 'skip' | 'clear' | 'STAY';
type Pick = { p: Person; from: ISODate; to: ISODate };
interface DutyInfo { why: string | null; k?: string }   // why: γιατί δεν γίνεται «Υπηρεσία…»· k: η θέση του κελιού όταν έχει μία υπηρεσία
const KIND_TXT: Record<Kind, string> = { OUT: 'Έξοδος', DN: 'ΔΝ', skip: 'Εξαίρεση από υπηρεσίες', clear: 'Σβήσιμο εξόδου/εξαίρεσης', STAY: 'Μένει μέσα' };
const clsOf = (c: CalCell) => (c.kind ? 'mg-' + c.kind : '') + (c.move ? ' mg-mv' : '') + (c.skip && c.kind !== 'skip' ? ' mg-skip' : '') + (c.auto ? ' mg-auto' : '');
// οι λόγοι ενός κελιού είναι ενωμένοι με « · » (shared/monthCal.ts): σπάνε μόνο όταν ο επόμενος ξεκινά με κεφαλαίο ή αριθμό
const reasonsOf = (w: string) => w.split(/ · (?=[0-9A-ZΑ-ΩΆΈΉΊΌΎΏ])/);
// «Πέμ 03/12 · Έξοδος (αυτόματα)» + εξήγηση· κενό κελί που μένει μέσα: «μένει μέσα» + ο λόγος (κωδικός απουσίας που βγαίνει απόψε: «Κ.Α · έξοδος απόψε (αυτόματα)»)
const AUTO_TXT = 'Δεν έχει υπηρεσία ούτε κατάσταση που τον κρατά μέσα. Αλλάζει με «Μένει μέσα» ή «ΔΝ» από το μενού ή στους Εξοδούχους.';
function tipOf(c: CalCell, d: ISODate): string {
  const day = dow(d) + ' ' + dm(d);
  const sk = c.skip ? (c.kind === 'out' ? ' · ' : '') + 'Εξαίρεση από υπηρεσίες' : '';
  if (c.auto) return day + ' · Έξοδος (αυτόματα)' + sk + '\n' + AUTO_TXT;
  if (!c.text && c.stay) return day + ' · μένει μέσα\nΤο όρισες με «Μένει μέσα» ή στους Εξοδούχους. Το «Σβήσε» τον γυρίζει στο αυτόματο.' + (c.skip ? '\n' + sk : '');
  if (!c.text && c.tip) { const m = c.tip.match(/^Μένει μέσα · (.*)$/); return day + ' · ' + (c.tip.startsWith('Σε άδεια') ? c.tip : 'μένει μέσα') + (m ? '\n' + m[1] : c.tip.startsWith('Σε άδεια') ? '' : '\n' + c.tip) + (c.skip ? '\n' + sk : ''); }
  if (c.text && c.tip) return day + ' · ' + c.text + ' · ' + c.tip + (c.skip ? '\n' + sk : '');
  return (c.kind === 'out' ? (c.text === CAL_DN ? 'ΔΝ' : 'Έξοδος') : '') + sk;
}

// Το μενού της επιλογής: Άδεια…, Ιατρικό…, Έξοδος, ΔΝ, Εξαίρεση…, Άλλη κατάσταση…, Κίνηση δύναμης… (λειτουργία μονάδας), Σβήσε
interface OutInfo { stay: boolean; stayOn: boolean; allOut: boolean }   // stay: υπάρχουν αυτόματες/«Μένει» μέρες (δείξε «Μένει μέσα»)· stayOn: όλες έχουν ήδη «Μένει»· allOut: κάθε κελί είναι έξοδος
function CalMenu({ pick, empty, edits, duty, mv, oi, go }: { pick: Pick; empty: boolean; edits: Status[]; duty: DutyInfo; mv: boolean; oi: OutInfo; go: (op: string, st?: Status) => void }) {
  const { state } = useStore(); const { p, from, to } = pick; const n = [from, to];
  const item = (op: string, label: string, sw: string, extra?: any) => html`<button type="button" role="menuitem" className="mg-menu__it" key=${op} onClick=${() => go(op)} ...${extra || {}}><i className=${'mg-sw ' + sw}>${sw === 'mg-clr' ? '⌫' : ''}</i><span>${label}</span></button>`;
  return html`<div className="mg-menu__head"><b>${rkShort(p)}</b><span>${rangeTxt({ from: n[0], to: n[1] })}</span></div>
    <div className="mg-menu__list">
      ${edits.map(st => html`<button type="button" role="menuitem" className="mg-menu__it" key=${st.id} onClick=${() => go('edit', st)}><i className="mg-sw mg-abs"></i><span>Διόρθωση: ${statusLbl(st, state.settings.lists)} ${dm(st.from)}${st.to !== st.from && !st.open ? '–' + dm(st.to) : ''}</span></button>`)}
      ${edits.length > 0 && html`<div className="mg-menu__sep"></div>`}
      ${item('duty', 'Υπηρεσία…', 'mg-duty', { disabled: !!duty.why, 'data-tip': duty.why || undefined })}
      ${duty.k && html`${item('move', 'Άλλη θέση…', 'mg-duty')}${item('repl', 'Βάλε άλλον στη θέση του…', 'mg-duty')}${item('swap', 'Ανταλλαγή με άλλον…', 'mg-duty')}${item('rem', 'Βγάλ\' τον από την υπηρεσία', 'mg-duty')}`}
      <div className="mg-menu__sep"></div>
      ${item('leave', 'Άδεια…', 'mg-abs')}${item('med', 'Ιατρικό…', 'mg-abs')}
      ${item('OUT', oi.allOut ? 'Έξοδος ✓' : 'Έξοδος', 'mg-out', oi.allOut ? { 'aria-checked': true } : undefined)}${item('DN', 'ΔΝ', 'mg-out')}
      ${oi.stay && item('STAY', oi.stayOn ? 'Μένει μέσα ✓' : 'Μένει μέσα', 'mg-stay', { 'data-tip': 'Τον κρατά μέσα εκείνη τη μέρα, αν και μπορεί να βγει. Το ίδιο με το κουμπί «Μένει» στους Εξοδούχους' })}
      ${item('skip', 'Εξαίρεση από υπηρεσίες…', 'mg-skip')}${item('other', 'Άλλη κατάσταση…', 'mg-other')}
      ${mv && item('mv', 'Κίνηση δύναμης…', 'mg-mv', { 'data-tip': 'Λόγος κίνησης (π.χ. δικός σου) για τις μέρες που διάλεξες' })}
      <div className="mg-menu__sep"></div>
      <button type="button" role="menuitem" className="mg-menu__it" disabled=${empty} data-tip=${empty ? 'Δεν υπάρχει έξοδος, «Μένει» ή εξαίρεση σε αυτές τις μέρες' : undefined} onClick=${() => go('clear')}><i className="mg-sw mg-clr">⌫</i><span>${autoOn(state) ? 'Σβήσε έξοδο / μένει / εξαίρεση' : 'Σβήσε έξοδο / εξαίρεση'}</span></button>
    </div>`;
}

export function MonthCalView() {
  const { state, today, run, undoMark } = useStore(); const nav = useNav(); const toast = useToast();
  const ym: string = /^\d{4}-\d{2}$/.test(nav.params.calmonth || '') ? nav.params.calmonth : today.slice(0, 7);
  const base = useMemo(() => calModel(state, ym, 'all'), [state.people, state.guards, state.dutyLog, state.statuses, state.settings, state.dutyOnce, state.dutyHand, state.gone, state.outStay, state.rules, state.nightTraining, state.dayPlan, state.backFix, ym]);
  // προεπιλογή: ο πρώτος ουλαμός (γρήγορη οθόνη με 150+ στρατιώτες)· «Όλη η Ίλη» το διαλέγεις εσύ
  const unit: string = nav.params.calUnit === 'all' ? 'all' : base.units.some(u => u.id === nav.params.calUnit) ? nav.params.calUnit : base.units[0]?.id || 'all';
  const model = useMemo(() => ({ ...base, unit, rows: unit === 'all' ? base.rows : base.rows.filter(r => calInUnit(state, r.p, unit)) }), [base, unit, state.settings]);
  // προειδοποιήσεις (Michael, 1/12): υπηρεσίες που σπάνε κανόνα τώρα, με τους ελέγχους των Θέσεων· μόνο κελιά με υπηρεσία
  const warns = useMemo(() => calWarns(state, base.days.map(d => d.d), base.rows.map(r => r.p)), [state.people, state.guards, state.dutyLog, state.statuses, state.settings, state.rules, state.caps, state.baseline, state.cadreList, state.cadreDuties, state.dutyOnce, state.dutyHand, state.gone, ym]);   // eslint-disable-line react-hooks/exhaustive-deps
  const [ask, setAsk] = useState<{ pick: Pick; kind: Kind; seats: { date: ISODate; k: string }[] } | null>(null); const [why, setWhy] = useState('');
  // «Ανταλλαγή» (7b): πρώτο κελί που πατήθηκε· το δεύτερο ανοίγει το παράθυρο με τι αλλάζει
  const [tramp, setTramp] = useState(false); const [first, setFirst] = useState<SwapCell | null>(null); const sw = useSwapDuties();
  const cd = useCalDuty(); const { prefs, set: setPref } = usePrefs(); const showW = prefs.calWarn !== false;
  const [fix, setFix] = useState<Status | null>(null); const [mvAt, setMvAt] = useState<{ p: Person; init: ReturnType<typeof calMoveInit> } | null>(null); const [xl, setXl] = useState<'' | 'xl' | 'print'>('');
  const cache = useRef(new Map<number, { sig: string; row: GridRow }>());
  const rows: GridRow[] = useMemo(() => {
    const old = cache.current; const next = new Map<number, { sig: string; row: GridRow }>();
    const out = model.rows.map(r => {
      const pi = first && first.pid === r.p.id ? first.date : '';
      const wk = r.cells.map((c, i) => (showW && c.kind === 'duty' ? warns.cells.get(warnKey(r.p.id, model.days[i].d)) || '' : '')); const ov = showW ? warns.over.get(r.p.id) || '' : '';
      const sig = [pi, ov, wk.join('¦'), r.p.last, r.p.first, r.p.rank, r.total, r.cells.map(c => c.text + c.kind + (c.move ? 'm' : '') + (c.skip ? 's' : '') + (c.auto ? 'a' : '') + (c.stay ? 'y' : '') + (c.tip || '')).join('|')].join('~');
      const hit = old.get(r.p.id); if (hit && hit.sig === sig) { next.set(r.p.id, hit); return hit.row; }
      const row: GridRow = {
        id: String(r.p.id),
        head: html`<button type="button" className="mg-who nmlink" onClick=${() => nav.openPerson(r.p.id)} data-tip=${fullName(r.p)} data-tip-side="right"><${RkName} p=${r.p} fn=${fullName}/></button>`,
        cells: r.cells.map((c, i) => { const pk = pi && model.days[i].d === pi; const w = wk[i]; const tp = tipOf(c, model.days[i].d); return c.text || c.skip || c.tip || pk ? { text: c.text, cls: clsOf(c) + ((c.text || '').length > 4 ? ' mg-long' : '') + (pk ? ' mg-pick' : '') + (w ? ' mg-wr' : ''), tip: (tp + (w ? (tp ? '\n' : '') + dow(model.days[i].d) + ' ' + dm(model.days[i].d) + ' · ' + c.text + ' · ' + r.p.last + '\n' + reasonsOf(w).map(x => '⚠ ' + x).join('\n') : '')) || undefined } : {}; }),
        tail: html`<b className=${ov ? 'mg-over' : undefined} data-tip=${ov ? 'Υπηρεσίες του μήνα\n⚠ ' + ov : 'Υπηρεσίες του μήνα (όπως στον Έλεγχο υπηρεσιών)'} data-tip-side="left">${r.total}</b>`
      };
      next.set(r.p.id, { sig, row }); return row;
    });
    cache.current = next; return out;
  }, [model, first, warns, showW]);
  const go = (d: number) => nav.set({ calmonth: shiftMonth(ym, d) === today.slice(0, 7) ? undefined : shiftMonth(ym, d) });

  // τι γράφεται: αν έχει υπηρεσία στο διάστημα, πρώτα η ερώτηση «Βγάλ' τον από την υπηρεσία;»
  const apply = async (pk: Pick, kind: Kind, free: boolean, reason?: string) => {
    const seats = free ? calSeats(state, pk.p.id, pk.from, pk.to) : [];
    const ns = await run({ t: 'calMark', pid: pk.p.id, from: pk.from, to: pk.to, kind, ...(reason?.trim() ? { why: reason.trim() } : {}), ...(free ? { free: true } : {}) }, false);
    if (!ns) return;
    const acts: { label: string; fn: () => void }[] = [undoMark()];
    if (seats.length) acts.unshift({ label: 'Βάλε τον επόμενο', fn: () => { refill(seats, ns); } });
    toast({ text: rkShort(pk.p) + ': ' + KIND_TXT[kind].toLowerCase() + ' ' + rangeTxt(pk) + (seats.length ? ' · βγήκε από ' + seats.length + (seats.length === 1 ? ' υπηρεσία (η θέση μένει κενή)' : ' υπηρεσίες (οι θέσεις μένουν κενές)') : ''), actions: acts });
  };
  // η κενή θέση συμπληρώνεται με τον επόμενο της σειράς δικαιοσύνης (nextFor, όπως το «Επόμενος» στις Θέσεις)
  const refill = async (seats: { date: ISODate; k: string }[], st0: any) => {
    let st = st0; let n = 0;
    for (const x of seats) { const pid = nextFor(st, x.date, x.k, []); if (!pid) continue; const r = await run({ t: 'assign', date: x.date, k: x.k, pid }, false); if (r) { st = r; n++; } }
    toast({ text: n ? 'Μπήκαν ' + n + ' από ' + seats.length + ' στις κενές θέσεις' : 'Δεν υπάρχει άλλος που να επιτρέπεται στις κενές θέσεις', actions: n ? [undoMark()] : [] });
  };
  const choose = (pk: Pick, op: string, close: () => void, st?: Status) => {
    close();
    const dates: ISODate[] = []; for (let d = pk.from; d <= pk.to; d = addDays(d, 1)) dates.push(d);
    const k = pk.from === pk.to ? calSeats(state, pk.p.id, pk.from, pk.from)[0]?.k : undefined;
    if (op === 'duty') cd.put(pk.p.id, pk.from, pk.to, dates);
    else if (op === 'move' && k) cd.move(pk.p.id, pk.from, k);
    else if (op === 'repl' && k) cd.replace(pk.from, k);
    else if (op === 'swap' && k) sw.open({ pid: pk.p.id, date: pk.from, k });
    else if (op === 'rem' && k) cd.remove(pk.p.id, pk.from, k);
    else if (op === 'leave') nav.declare({ pids: [pk.p.id], from: pk.from, to: pk.to, cat: 'abs' });
    else if (op === 'med') nav.declare({ pids: [pk.p.id], from: pk.from, to: pk.to, cat: 'med' });
    else if (op === 'other') nav.declare({ pids: [pk.p.id], from: pk.from, to: pk.to });
    else if (op === 'mv') setMvAt({ p: pk.p, init: calMoveInit(state, pk.from, pk.to) });
    else if (op === 'edit' && st) setFix(st);
    else {
      const kind = op as Kind; const seats = kind === 'clear' ? [] : calSeats(state, pk.p.id, pk.from, pk.to);
      if (seats.length || kind === 'skip') { setWhy(''); setAsk({ pick: pk, kind, seats }); } else apply(pk, kind, false);
    }
  };
  const exportXl = async (print: boolean) => {
    setXl(print ? 'print' : 'xl');
    try {
      const r = await window.api.exportMonthCal(ym, print);
      if (!r.ok) toast({ tone: 'bad', title: 'Δεν βγήκε.', text: r.error });
      else if (r.warnings.length) toast({ tone: 'warn', title: 'Βγήκε, με ' + warnN(r.warnings.length), items: r.warnings });
      else if (!print) toast({ text: 'Βγήκε ' + r.file.split(/[\\/]/).pop() + ': ημερολόγιο μήνα ' + monthLabel(ym).toLowerCase() + '.' });
    } finally { setXl(''); }
  };
  const menu = (sel: GridSel, close: () => void) => {
    const r = model.rows.find(x => String(x.p.id) === sel.row); if (!r) return null;
    const from = model.days[sel.from].d, to = model.days[sel.to].d; const pk = { p: r.p, from, to };
    let empty = true; for (let i = sel.from; i <= sel.to; i++) if ((r.cells[i].kind === 'out' && !r.cells[i].auto) || r.cells[i].skip || r.cells[i].stay) { empty = false; break; }
    // «Μένει μέσα»: μόνο όταν υπάρχει αυτόματη έξοδος ή «Μένει» στην επιλογή· «Έξοδος ✓» όταν κάθε κελί είναι ήδη έξοδος
    const cs = r.cells.slice(sel.from, sel.to + 1); const au = cs.filter(c => c.auto || c.stay);
    const oi: OutInfo = { stay: au.length > 0, stayOn: au.length > 0 && au.every(c => c.stay), allOut: cs.every(c => c.kind === 'out' && c.text === CAL_OUT) };
    // η άδεια/ιατρικό που πέφτει πάνω στην επιλογή: ανοίγει η συνηθισμένη διόρθωσή της
    // όχι ο λόγος κίνησης: η διόρθωσή του θα τον έκανε «Απόσπαση»· αλλάζει με «Κίνηση δύναμης…»
    const edits = state.statuses.filter(t => t.pid === r.p.id && TYPES[t.type].cat !== 'out' && TYPES[t.type].cat !== 'pun' && !moveStatus(t) && t.from <= to && (t.open || t.to >= from)).slice(0, 4);
    const k = from === to && r.cells[sel.from].kind === 'duty' ? calSeats(state, r.p.id, from, from)[0]?.k : undefined;
    const dates: ISODate[] = []; for (let d = from; d <= to; d = addDays(d, 1)) dates.push(d);
    const duty: DutyInfo = { why: dutyWhy(state, r.p, dates), ...(k ? { k } : {}) };
    return html`<${CalMenu} key=${r.p.id + from + to} pick=${pk} empty=${empty} edits=${edits} duty=${duty} mv=${isUnit(state.settings)} oi=${oi} go=${(op: string, st?: Status) => choose(pk, op, close, st)}/>`;
  };
  const posts = useMemo(() => new Map(allPosts(state.settings).map(x => [x.k, x])), [state.settings]);
  const pickCell = (rid: string, i: number) => {
    const day = model.days[i].d; const pid = +rid; const k = calSeats(state, pid, day, day)[0]?.k;
    const c: SwapCell = { pid, date: day, ...(k ? { k } : {}) };
    if (!first) { setFirst(c); return; }
    if (first.pid === c.pid && first.date === c.date) { setFirst(null); return; }
    setFirst(null); sw.open(first, c);
  };
  // η μπάρα προειδοποιήσεων: πόσες στον ουλαμό που βλέπεις, ποιοι, «Επόμενη ⚠» και διακόπτης
  const rootRef = useRef<HTMLDivElement>(null); const wi = useRef(-1);
  const warnList = useMemo(() => {
    const out: { name: string; days: string[]; over: boolean }[] = []; let n = 0;
    for (const r of model.rows) {
      const days = r.cells.map((c, i) => (c.kind === 'duty' && warns.cells.has(warnKey(r.p.id, model.days[i].d)) ? model.days[i].n : 0)).filter(Boolean);
      const over = warns.over.has(r.p.id); n += days.length + (over ? 1 : 0);
      if (days.length || over) out.push({ name: r.p.last, days: days.map(x => String(x).padStart(2, '0')), over });
    }
    return { n, out };
  }, [model, warns]);
  // «i από N: ΕΠΩΝΥΜΟ Ν., Ddd dd/mm, ΚΩΔΙΚΟΣ: λόγος» για το κελί που έδειξε το «Επόμενη ⚠»
  const [at, setAt] = useState<string | null>(null); const [listOpen, setListOpen] = useState(false);
  const flash = (el: HTMLElement) => { el.scrollIntoView({ block: 'center', inline: 'center' }); el.classList.add('mg-flash'); setTimeout(() => el.classList.remove('mg-flash'), 1600); };
  const nextWarn = () => {
    const els = rootRef.current?.querySelectorAll('td.mg-wr'); if (!els?.length) return;
    wi.current = (wi.current + 1) % els.length; const el = els[wi.current] as HTMLElement; flash(el);
    const r = model.rows.find(x => String(x.p.id) === (el.parentElement as HTMLElement | null)?.dataset.row); const day = model.days[+(el.dataset.i || 0)];
    const w = r && day ? warns.cells.get(warnKey(r.p.id, day.d)) : '';
    setAt(r && day ? 'Κελί ' + (wi.current + 1) + ' από ' + els.length + ': ' + shortName(r.p) + ', ' + dow(day.d) + ' ' + dm(day.d) + ', ' + (el.textContent || '') + ': ' + (w ? reasonsOf(w).join(' · ') : '') : null);
  };
  useEffect(() => { wi.current = -1; setAt(null); }, [ym, unit, showW, warns]);
  // η λίστα του μήνα ανά στρατιώτη: κάθε γραμμή πάει το πλέγμα στο κελί
  const warnGroups = useMemo(() => {
    const out: { p: Person; items: (WarnPart & { i: number })[] }[] = [];
    for (const r of model.rows) {
      const items: (WarnPart & { i: number })[] = [];
      r.cells.forEach((c, i) => { const w = c.kind === 'duty' ? warns.cells.get(warnKey(r.p.id, model.days[i].d)) : undefined; if (w) items.push({ i, seat: dow(model.days[i].d) + ' ' + String(model.days[i].n).padStart(2, '0') + ' · ' + c.text, why: reasonsOf(w).join('\n') }); });
      const ov = warns.over.get(r.p.id); if (ov) items.push({ i: -1, why: ov });
      if (items.length) out.push({ p: r.p, items });
    }
    return out;
  }, [model, warns]);
  const pickWarn = (pid: number, i: number) => {
    const tr = rootRef.current?.querySelector('tr[data-row="' + pid + '"]'); if (!tr) return;
    const el = (i >= 0 ? tr.querySelector('td[data-i="' + i + '"]') : tr.querySelector('.mg-tail')) as HTMLElement | null; if (el) flash(el);
  };
  const warnBar = warnList.n > 0 && html`<div className="mg-wbar" role="status"><b>⚠ ${warnList.n} ${warnList.n === 1 ? 'προειδοποίηση' : 'προειδοποιήσεις'} τον μήνα</b>
    ${at ? html`<span className="mg-wbar__ls"><b>${at.slice(0, at.indexOf(':') + 1)}</b>${at.slice(at.indexOf(':') + 1)}</span>` : html`<span className="mg-wbar__ls">${warnList.out.slice(0, 4).map(x => x.name + (x.days.length ? ' ' + (x.days.length > 3 ? x.days.slice(0, 3).join(', ') + '…' : x.days.join(', ')) + '/' + ym.slice(5, 7) : '') + (x.over ? ' (όριο)' : '')).join(' · ')}${warnList.out.length > 4 ? ' · και ' + (warnList.out.length - 4) + ' ακόμα' : ''}</span>`}
    <${Button} variant="outline" size="sm" disabled=${!showW} why=${!showW ? 'Άνοιξε πρώτα το «Δείξε ⚠»' : undefined} onClick=${nextWarn} data-tip="Πάει στο επόμενο κελί με ⚠">Επόμενη ⚠<//>
    <${Button} size="sm" onClick=${() => setListOpen(true)} data-tip="Όλες οι προειδοποιήσεις του μήνα, ανά στρατιώτη">Λίστα<//>
    <label className="check"><input type="checkbox" className="ui-check" checked=${showW} onChange=${(e: any) => setPref('calWarn', e.target.checked)}/><span>Δείξε ⚠</span></label></div>`;
  return html`<div className="plan" data-month-cal="" ref=${rootRef}>
    <div className="plan__bar">
      <div className="plan__month"><${Button} variant="outline" size="icon" aria-label="Προηγούμενος μήνας" onClick=${() => go(-1)}>‹<//><b>${monthLabel(ym)}</b><${Button} variant="outline" size="icon" aria-label="Επόμενος μήνας" onClick=${() => go(1)}>›<//>
        ${ym !== today.slice(0, 7) && html`<${Button} variant="ghost" size="sm" onClick=${() => nav.set({ calmonth: undefined })}>Σήμερα<//>`}</div>
      <${Strip} role="group" aria-label="Ουλαμός">${[...base.units.map(u => ({ id: u.id, label: u.label })), { id: 'all', label: 'Όλη η Ίλη' }].map(u => html`<button key=${u.id} type="button" className="ui-chip" aria-pressed=${unit === u.id} onClick=${() => nav.set({ calUnit: u.id })}>${u.label}</button>`)}<//>
      <button type="button" className="ui-chip" aria-pressed=${tramp} onClick=${() => { setTramp(!tramp); setFirst(null); }} data-tip="Άλλαξε υπηρεσίες ανάμεσα σε δύο στρατιώτες: πάτα μια υπηρεσία, μετά την άλλη">${tramp ? '✓ ' : ''}Ανταλλαγή υπηρεσιών</button>
      ${tramp && html`<span className="note" style=${{ margin: 0 }}>${first ? 'Τώρα πάτα το δεύτερο κελί (άλλη υπηρεσία, ή κενό κελί της ίδιας μέρας).' : 'Πάτα μια υπηρεσία, μετά την άλλη.'}</span>`}
      <span style=${{ flex: 1 }}></span>
      <span className="plan__acts"><${Button} variant="outline" disabled=${!!xl || !base.rows.length} why=${!base.rows.length ? 'Δεν υπάρχουν στρατιώτες' : undefined} onClick=${() => exportXl(false)} data-tip="Νέο Excel: ένα φύλλο ανά ουλαμό">${xl === 'xl' ? 'Δημιουργία…' : 'Βγάλε Excel'}<//>
      <${Button} variant="outline" disabled=${!!xl || !base.rows.length} why=${!base.rows.length ? 'Δεν υπάρχουν στρατιώτες' : undefined} onClick=${() => exportXl(true)} data-tip="Άνοιγμα της εκτύπωσης (A4 οριζόντια)">${xl === 'print' ? 'Άνοιγμα…' : 'Εκτύπωση'}<//></span>
    </div>
    ${model.rows.length > 0 && warnBar}
    ${autoOn(state) && html`<div className="mg-legend mg-legend--auto" aria-label="Υπόμνημα αυτόματων εξοδούχων"><span><i className="mg-sw mg-out"></i>${CAL_OUT} έξοδος που όρισες</span><span><i className="mg-sw mg-out mg-auto"></i>${CAL_OUT} αυτόματα: δεν έχει υπηρεσία ή κατάσταση που τον κρατά μέσα</span><span><i className="mg-sw mg-stay"></i>κενό: μένει μέσα, ή η μέρα δεν έχει ακόμα υπηρεσίες</span></div>`}
    ${!model.rows.length ? html`<div className="ui-card empty">Κανείς σε αυτόν τον ουλαμό τον μήνα αυτό.</div>`
      : html`<${MonthGrid} days=${model.days} rows=${rows} headLabel="Στρατιώτης" tailLabel="Υπ." label=${'Ημερολόγιο μήνα ' + monthLabel(ym)} menu=${menu} onPick=${tramp ? pickCell : undefined}/>`}
    <div className="mg-legend" aria-label="Υπόμνημα"><span><i className="mg-sw mg-duty"></i>Υπηρεσία (κωδικός θέσης)</span><span><i className="mg-sw mg-abs"></i>Άδεια / ιατρικό</span><span><i className="mg-sw mg-out"></i>${CAL_OUT} / ${CAL_DN}</span>
      <span><i className="mg-sw mg-skip"></i>Εξαίρεση από υπηρεσίες</span><span><i className="mg-sw mg-mv"></i>Κίνηση (κωδικός λόγου)</span><span><i className="mg-sw mg-we"></i>ΣΚ</span><span><i className="mg-sw mg-hol"></i>Αργία</span></div>
    <p className="mg-hint">Σύρε πάνω στις μέρες ενός στρατιώτη και διάλεξε. Η Άδεια… ανοίγει το ίδιο παράθυρο με τις Άδειες· η Έξοδος γράφεται όπως στους Εξοδούχους. Υπ. = υπηρεσίες του μήνα, όπως στον Έλεγχο υπηρεσιών.</p>
    ${ask && html`<${Dialog} title=${ask.kind === 'skip' ? 'Εξαίρεση από υπηρεσίες: ' + rkShort(ask.pick.p) : ask.seats.length ? 'Βγάλ\' τον από την υπηρεσία;' : KIND_TXT[ask.kind]} onClose=${() => setAsk(null)}
      footer=${html`<${Button} variant="outline" onClick=${() => setAsk(null)}>Άκυρο<//><${Button} data-autofocus="" onClick=${() => { const a = ask; setAsk(null); return apply(a.pick, a.kind, a.seats.length > 0, why); }}>${ask.seats.length ? 'Ναι, βγάλ\' τον' : 'Αποθήκευση'}<//>`}>
      ${ask.seats.length > 0 && html`<${Alert} tone="warn"><span>Ο ${rkShort(ask.pick.p)} έχει υπηρεσία στις ${rangeTxt(ask.pick)}. Αν συνεχίσεις, βγαίνει από αυτές και οι θέσεις μένουν κενές. Μετά μπορείς να βάλεις τον επόμενο στη σειρά.</span><//>
        <ul className="cal-seats">${ask.seats.map(x => html`<li key=${x.date + x.k}>${dm(x.date)}: ${posts.get(x.k) ? postTxt(posts.get(x.k)!) : x.k}</li>`)}</ul>`}
      ${ask.kind === 'skip' && html`<div className="field" style=${{ marginTop: '10px' }}><label className="field__label" htmlFor="cal-why">Αιτία (προαιρετικά)</label><input id="cal-why" className="ui-input" value=${why} onChange=${(e: any) => setWhy(e.target.value)}/></div>`}<//>`}
    ${fix && html`<${StatusFixDialog} st=${fix} onClose=${() => setFix(null)}/>`}
    ${mvAt && html`<${MoveDialog} p=${mvAt.p} init=${mvAt.init} onClose=${() => setMvAt(null)}/>`}
    ${listOpen && html`<${Sheet} title=${html`<h2 style=${{ margin: 0, fontSize: '17px' }}>⚠ Προειδοποιήσεις ${monthLabel(ym)} <${Badge} tone="warn">${warnList.n}<//></h2>`} onClose=${() => setListOpen(false)}>
      ${warnGroups.map(g => html`<section key=${g.p.id} className="wlbox"><h3 style=${{ margin: '12px 0 0', fontSize: '15px' }}><${RkName} p=${g.p} fn=${fullName}/></h3>
        <${WarnList} items=${g.items} onPick=${(_: WarnPart, k: number) => pickWarn(g.p.id, g.items[k].i)}/></section>`)}
      ${!warnGroups.length && html`<p className="note">Δεν υπάρχει προειδοποίηση.</p>`}<//>`}
    ${sw.node}${cd.node}
  </div>`;
}
