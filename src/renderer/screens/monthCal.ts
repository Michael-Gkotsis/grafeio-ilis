// Στρατιώτες › «Ημερολόγιο μήνα» (Michael, 1/12, 7a): στρατιώτες × μέρες του μήνα με την υπηρεσία (κωδικός θέσης), την άδεια/ιατρικό, την κίνηση,
// την Έξοδο/ΔΝ και την εξαίρεση από υπηρεσίες. Κοινό MonthGrid με το «Πρόγραμμα αδειών» (σύρε πάνω στις μέρες → μενού). Η λογική στο shared/monthCal.ts.
// Όλα γράφονται με τις υπάρχουσες εντολές (δήλωση κατάστασης, outs, setSkip), άρα Άδειες, ΗΚΑΙ και Εξοδούχοι βλέπουν τα ίδια δεδομένα.
import { useMemo, useRef, useState } from 'react';
import { html, Alert, Button, Dialog, Strip, useToast } from '../ui';
import { useNav, useStore } from '../store';
import { MonthGrid, type GridRow, type GridSel } from '../monthGrid';
import { StatusFixDialog } from './people';
import { useSwapDuties } from '../swapDuties';
import type { SwapCell } from '../../shared/swapDuties';
import { RkName, rkShort } from '../rankName';
import { monthLabel, rangeTxt, shiftMonth } from '../../shared/cadrePlan';
import { CAL_DN, CAL_OUT, calInUnit, calModel, calSeats, type CalCell } from '../../shared/monthCal';
import { fullName, postTxt, TYPES, type Person, type Status } from '../../shared/domain';
import { allPosts, nextFor } from '../../shared/rules';
import { statusLbl } from '../../shared/ranks';
import { dm, type ISODate } from '../../shared/dates';

type Kind = 'OUT' | 'DN' | 'skip' | 'clear';
type Pick = { p: Person; from: ISODate; to: ISODate };
const KIND_TXT: Record<Kind, string> = { OUT: 'Έξοδος', DN: 'ΔΝ', skip: 'Εξαίρεση από υπηρεσίες', clear: 'Σβήσιμο εξόδου/εξαίρεσης' };
const clsOf = (c: CalCell) => (c.kind ? 'mg-' + c.kind : '') + (c.move ? ' mg-mv' : '') + (c.skip && c.kind !== 'skip' ? ' mg-skip' : '');
const tipOf = (c: CalCell) => (c.kind === 'out' ? (c.text === CAL_DN ? 'ΔΝ' : 'Έξοδος') : '') + (c.skip ? (c.kind === 'out' ? ' · ' : '') + 'Εξαίρεση από υπηρεσίες' : '');

// Το μενού της επιλογής: Άδεια…, Ιατρικό…, Έξοδος, ΔΝ, Εξαίρεση…, Άλλη κατάσταση…, Σβήσε
function CalMenu({ pick, empty, edits, go }: { pick: Pick; empty: boolean; edits: Status[]; go: (op: string, st?: Status) => void }) {
  const { state } = useStore(); const { p, from, to } = pick; const n = [from, to];
  const item = (op: string, label: string, sw: string, extra?: any) => html`<button type="button" role="menuitem" className="mg-menu__it" key=${op} onClick=${() => go(op)} ...${extra || {}}><i className=${'mg-sw ' + sw}>${sw === 'mg-clr' ? '⌫' : ''}</i><span>${label}</span></button>`;
  return html`<div className="mg-menu__head"><b>${rkShort(p)}</b><span>${rangeTxt({ from: n[0], to: n[1] })}</span></div>
    <div className="mg-menu__list">
      ${edits.map(st => html`<button type="button" role="menuitem" className="mg-menu__it" key=${st.id} onClick=${() => go('edit', st)}><i className="mg-sw mg-abs"></i><span>Διόρθωση: ${statusLbl(st, state.settings.lists)} ${dm(st.from)}${st.to !== st.from && !st.open ? '–' + dm(st.to) : ''}</span></button>`)}
      ${edits.length > 0 && html`<div className="mg-menu__sep"></div>`}
      ${item('leave', 'Άδεια…', 'mg-abs')}${item('med', 'Ιατρικό…', 'mg-abs')}
      ${item('OUT', 'Έξοδος', 'mg-out')}${item('DN', 'ΔΝ', 'mg-out')}
      ${item('skip', 'Εξαίρεση από υπηρεσίες…', 'mg-skip')}${item('other', 'Άλλη κατάσταση…', 'mg-other')}
      <div className="mg-menu__sep"></div>
      <button type="button" role="menuitem" className="mg-menu__it" disabled=${empty} data-tip=${empty ? 'Δεν υπάρχει έξοδος ή εξαίρεση σε αυτές τις μέρες' : undefined} onClick=${() => go('clear')}><i className="mg-sw mg-clr">⌫</i><span>Σβήσε έξοδο / εξαίρεση</span></button>
    </div>`;
}

export function MonthCalView() {
  const { state, today, run, undoMark } = useStore(); const nav = useNav(); const toast = useToast();
  const ym: string = /^\d{4}-\d{2}$/.test(nav.params.calmonth || '') ? nav.params.calmonth : today.slice(0, 7);
  const base = useMemo(() => calModel(state, ym, 'all'), [state.people, state.guards, state.dutyLog, state.statuses, state.settings, state.dutyOnce, state.dutyHand, state.gone, ym]);
  // προεπιλογή: ο πρώτος ουλαμός (γρήγορη οθόνη με 150+ στρατιώτες)· «Όλη η Ίλη» το διαλέγεις εσύ
  const unit: string = nav.params.calUnit === 'all' ? 'all' : base.units.some(u => u.id === nav.params.calUnit) ? nav.params.calUnit : base.units[0]?.id || 'all';
  const model = useMemo(() => ({ ...base, unit, rows: unit === 'all' ? base.rows : base.rows.filter(r => calInUnit(state, r.p, unit)) }), [base, unit, state.settings]);
  const [ask, setAsk] = useState<{ pick: Pick; kind: Kind; seats: { date: ISODate; k: string }[] } | null>(null); const [why, setWhy] = useState('');
  // «Ανταλλαγή» (7b): πρώτο κελί που πατήθηκε· το δεύτερο ανοίγει το παράθυρο με τι αλλάζει
  const [tramp, setTramp] = useState(false); const [first, setFirst] = useState<SwapCell | null>(null); const sw = useSwapDuties();
  const [fix, setFix] = useState<Status | null>(null); const [xl, setXl] = useState<'' | 'xl' | 'print'>('');
  const cache = useRef(new Map<number, { sig: string; row: GridRow }>());
  const rows: GridRow[] = useMemo(() => {
    const old = cache.current; const next = new Map<number, { sig: string; row: GridRow }>();
    const out = model.rows.map(r => {
      const pi = first && first.pid === r.p.id ? first.date : '';
      const sig = [pi, r.p.last, r.p.first, r.p.rank, r.total, r.cells.map(c => c.text + c.kind + (c.move ? 'm' : '') + (c.skip ? 's' : '')).join('|')].join('~');
      const hit = old.get(r.p.id); if (hit && hit.sig === sig) { next.set(r.p.id, hit); return hit.row; }
      const row: GridRow = {
        id: String(r.p.id),
        head: html`<button type="button" className="mg-who" onClick=${() => nav.openPerson(r.p.id)} data-tip=${fullName(r.p)} data-tip-side="right"><${RkName} p=${r.p} fn=${fullName}/></button>`,
        cells: r.cells.map((c, i) => { const pk = pi && model.days[i].d === pi; return c.text || c.skip || pk ? { text: c.text, cls: clsOf(c) + (pk ? ' mg-pick' : ''), tip: tipOf(c) || undefined } : {}; }),
        tail: html`<b data-tip="Υπηρεσίες του μήνα (όπως στον Έλεγχο υπηρεσιών)" data-tip-side="left">${r.total}</b>`
      };
      next.set(r.p.id, { sig, row }); return row;
    });
    cache.current = next; return out;
  }, [model, first]);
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
    if (op === 'leave') nav.declare({ pids: [pk.p.id], from: pk.from, to: pk.to, cat: 'abs' });
    else if (op === 'med') nav.declare({ pids: [pk.p.id], from: pk.from, to: pk.to, cat: 'med' });
    else if (op === 'other') nav.declare({ pids: [pk.p.id], from: pk.from, to: pk.to });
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
      if (!r.ok) toast({ text: html`<span><b>Δεν βγήκε.</b> ${r.error}</span>` });
      else if (r.warnings.length) toast({ text: r.warnings.join(' · ') });
      else if (!print) toast({ text: 'Βγήκε ' + r.file.split(/[\\/]/).pop() + ': ημερολόγιο μήνα ' + monthLabel(ym).toLowerCase() + '.' });
    } finally { setXl(''); }
  };
  const menu = (sel: GridSel, close: () => void) => {
    const r = model.rows.find(x => String(x.p.id) === sel.row); if (!r) return null;
    const from = model.days[sel.from].d, to = model.days[sel.to].d; const pk = { p: r.p, from, to };
    let empty = true; for (let i = sel.from; i <= sel.to; i++) if (r.cells[i].kind === 'out' || r.cells[i].skip) { empty = false; break; }
    // η άδεια/ιατρικό που πέφτει πάνω στην επιλογή: ανοίγει η συνηθισμένη διόρθωσή της
    const edits = state.statuses.filter(t => t.pid === r.p.id && TYPES[t.type].cat !== 'out' && TYPES[t.type].cat !== 'pun' && t.from <= to && (t.open || t.to >= from)).slice(0, 4);
    return html`<${CalMenu} key=${r.p.id + from + to} pick=${pk} empty=${empty} edits=${edits} go=${(op: string, st?: Status) => choose(pk, op, close, st)}/>`;
  };
  const posts = useMemo(() => new Map(allPosts(state.settings).map(x => [x.k, x])), [state.settings]);
  const pickCell = (rid: string, i: number) => {
    const day = model.days[i].d; const pid = +rid; const k = calSeats(state, pid, day, day)[0]?.k;
    const c: SwapCell = { pid, date: day, ...(k ? { k } : {}) };
    if (!first) { setFirst(c); return; }
    if (first.pid === c.pid && first.date === c.date) { setFirst(null); return; }
    setFirst(null); sw.open(first, c);
  };
  return html`<div className="plan" data-month-cal="">
    <div className="plan__bar">
      <div className="plan__month"><${Button} variant="outline" size="icon" aria-label="Προηγούμενος μήνας" onClick=${() => go(-1)}>‹<//><b>${monthLabel(ym)}</b><${Button} variant="outline" size="icon" aria-label="Επόμενος μήνας" onClick=${() => go(1)}>›<//>
        ${ym !== today.slice(0, 7) && html`<${Button} variant="ghost" size="sm" onClick=${() => nav.set({ calmonth: undefined })}>Σήμερα<//>`}</div>
      <${Strip} role="group" aria-label="Ουλαμός">${[...base.units.map(u => ({ id: u.id, label: u.label })), { id: 'all', label: 'Όλη η Ίλη' }].map(u => html`<button key=${u.id} type="button" className="ui-chip" aria-pressed=${unit === u.id} onClick=${() => nav.set({ calUnit: u.id })}>${u.label}</button>`)}<//>
      <button type="button" className="ui-chip" aria-pressed=${tramp} onClick=${() => { setTramp(!tramp); setFirst(null); }} data-tip="Άλλαξε υπηρεσίες ανάμεσα σε δύο στρατιώτες: πάτα μια υπηρεσία, μετά την άλλη">${tramp ? '✓ ' : ''}Ανταλλαγή υπηρεσιών</button>
      ${tramp && html`<span className="note" style=${{ margin: 0 }}>${first ? 'Τώρα πάτα το δεύτερο κελί (άλλη υπηρεσία, ή κενό κελί της ίδιας μέρας).' : 'Πάτα μια υπηρεσία, μετά την άλλη.'}</span>`}
      <span style=${{ flex: 1 }}></span>
      <${Button} variant="outline" disabled=${!!xl || !base.rows.length} why=${!base.rows.length ? 'Δεν υπάρχουν στρατιώτες' : undefined} onClick=${() => exportXl(false)} data-tip="Νέο Excel: ένα φύλλο ανά ουλαμό">${xl === 'xl' ? 'Δημιουργία…' : 'Βγάλε Excel'}<//>
      <${Button} variant="outline" disabled=${!!xl || !base.rows.length} why=${!base.rows.length ? 'Δεν υπάρχουν στρατιώτες' : undefined} onClick=${() => exportXl(true)} data-tip="Άνοιγμα της εκτύπωσης (A4 οριζόντια)">${xl === 'print' ? 'Άνοιγμα…' : 'Εκτύπωση'}<//>
    </div>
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
    ${sw.node}
  </div>`;
}
