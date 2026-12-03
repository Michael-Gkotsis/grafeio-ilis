// Ημερολόγιο μήνα: υπηρεσία από το ημερολόγιο (Michael, 1/12). Ίδια εντολή και ίδιοι έλεγχοι με τις Θέσεις (assign): Ιστορικό, αναίρεση,
// «Ίδια άτομα για X μέρες», «Μετρά για 1», κλείδωμα περασμένης μέρας. Παράθυρα: θέση μιας μέρας, ίδια θέση για πολλές μέρες (εντολή assignDays,
// μία αναίρεση), άλλος άνθρωπος στη θέση. Η λογική (θέσεις με έλεγχο, σχέδιο ημερών) είναι στο shared/monthCal.ts.
import { useMemo, useState } from 'react';
import { html, Alert, Button, Dialog, Why, cx, useToast } from './ui';
import { useStore } from './store';
import { PersonPicker } from './common';
import { Select } from './select';
import { useDutyOnce } from './dutyOnce';
import { rkShort } from './rankName';
import { dm, dow, type ISODate } from '../shared/dates';
import { postTxt, shortName, type AppState, type Person } from '../shared/domain';
import { onceKeyOfPid } from '../shared/dutyOnce';
import { calSeats, daysDefault, daysPlan, inStrength, seatEffect, seatGroups, seatHours, type SeatChoice } from '../shared/monthCal';
import { guardUnavailable, isHol, nextFor, pickPeople, postBy, postsOn, seatMap, stayPos } from '../shared/rules';

type SeatAsk = { pid: number; date: ISODate; move?: string };   // move: η θέση που αφήνει («Άλλη θέση…»)
type DaysAsk = { pid: number; dates: ISODate[] };
type ReplAsk = { date: ISODate; k: string };
type Args = { date: ISODate; k: string; pid: number; reason?: string; move?: string; toEnd?: boolean };

// στη θέση μπορεί να είναι και στέλεχος ή διαγραμμένος (όπως οι Θέσεις: seatMap + pickPeople)
const nmOf = (s: AppState, id: number | null) => { const p = id == null ? undefined : seatMap(s).get(id) || pickPeople(s).find(x => x.id === id); return p ? rkShort(p) : '?'; };
const dayTxt = (d: ISODate) => dow(d) + ' ' + dm(d);

// ---- μία μέρα: οι θέσεις της μέρας με έλεγχο για τον στρατιώτη ----
function SeatDialog({ ask, onClose, onGo }: { ask: SeatAsk; onClose: () => void; onGo: (a: Args) => void }) {
  const { state, today } = useStore(); const { pid, date } = ask;
  const [onlyEmpty, setOnlyEmpty] = useState(true); const [pick, setPick] = useState<string | null>(null); const [reason, setReason] = useState(''); const [unlock, setUnlock] = useState(false);
  const other = calSeats(state, pid, date, date)[0]?.k;   // η θέση που έχει ήδη εκείνη τη μέρα
  const [mv, setMv] = useState(!!ask.move);
  const moveK = ask.move || (mv ? other : undefined);
  const groups = useMemo(() => seatGroups(state, date, pid, moveK), [state, date, pid, moveK]);
  const p = state.people.find(x => x.id === pid)!;
  const sel: SeatChoice | undefined = groups.flatMap(g => g.seats).find(x => x.post.k === pick);
  const eff = useMemo(() => (sel && sel.state !== 'here' ? seatEffect(state, pid, date, sel.post.k, moveK) : null), [state, pid, date, sel?.post.k, moveK]);
  const past = date < today;
  const need = !sel ? 'Διάλεξε θέση' : sel.state === 'warn' && !reason.trim() ? 'Λείπει: Αιτία' : past && !unlock ? 'Περασμένη μέρα: ξεκλείδωσέ την πρώτα' : '';
  const names = (id: number | null) => nmOf(state, id);
  const go = (toEnd?: boolean) => { if (sel) onGo({ date, k: sel.post.k, pid, ...(sel.state === 'warn' && reason.trim() ? { reason: reason.trim() } : {}), ...(moveK ? { move: moveK } : {}), ...(toEnd !== undefined ? { toEnd } : {}) }); };
  const shown = groups.map(g => ({ ...g, seats: g.seats.filter(x => !onlyEmpty || !x.holder) })).filter(g => g.seats.length);
  return html`<${Dialog} size="lg" title=${(ask.move ? 'Άλλη θέση: ' : 'Υπηρεσία: ') + rkShort(p) + ' · ' + dayTxt(date)} onClose=${onClose}
    footer=${html`<${Why} text=${need}/><${Button} variant="outline" onClick=${onClose}>Άκυρο<//><${Button} disabled=${!!need} why=${need} data-autofocus="" onClick=${() => go()}>${sel ? 'Βάλ\' τον στο ' + sel.post.short : 'Βάλ\' τον'}<//>`}>
    <div className="cd__bar">
      <label className="check"><input type="checkbox" className="ui-check" checked=${onlyEmpty} onChange=${(e: any) => setOnlyEmpty(e.target.checked)}/><span>Μόνο κενές</span></label>
      ${!ask.move && other && html`<label className="check"><input type="checkbox" className="ui-check" checked=${mv} onChange=${(e: any) => { setMv(e.target.checked); setPick(null); }}/><span>Μετακίνησέ τον από ${postTxt(postBy(state, other)!)}</span></label>`}
      ${eff && html`<span className="cd__mon">Μήνας: ${eff.kind} ${eff.kb} → ${eff.ka} · Σύν. ${eff.tb} → ${eff.ta}</span>`}
    </div>
    <div className="cd__list" role="listbox" aria-label="Θέσεις της μέρας">
      ${shown.length === 0 ? html`<p className="note">Δεν υπάρχει κενή θέση αυτή τη μέρα. Ξετσέκαρε «Μόνο κενές» για να δεις και τις γεμάτες.</p>` : shown.map(g => html`<div key=${g.block.id} className="cd__grp">
        <h3 className="cd__hd">${g.block.name}<small> · ${g.block.armed ? 'ένοπλη' : g.block.only === 'unarmed' && g.block.who !== 'cadre' ? 'αυστηρά άοπλη' : 'άοπλη'}${g.block.stay ? ' · ίδια άτομα ' + g.block.stay.days + ' μέρες' + (stayPos(g.block.stay, date) ? ' · μέρα ' + stayPos(g.block.stay, date)!.n + ' από ' + g.block.stay.days : '') : ''}</small></h3>
        ${g.seats.map(x => html`<button key=${x.post.k} type="button" role="option" aria-selected=${pick === x.post.k} disabled=${x.state === 'here'} className=${cx('cd__seat', pick === x.post.k && 'is-sel', x.state === 'warn' && 'is-wr')} onClick=${() => setPick(x.post.k)}>
          <b className="cd__code">${x.post.short}</b><span className="cd__what">${x.post.label}<small>${seatHours(x.post)}</small></span>
          <span className="cd__who">${x.holder ? html`<span className="cd__held">${names(x.holder)}</span>` : html`<span className="kenh-tag">Κενή</span>`}</span>
          <span className=${cx('cd__st', x.state === 'warn' && 'is-wr')}>${x.state === 'ok' ? html`✓ μπορεί${x.note ? html` <small>⚠ ${x.note}</small>` : ''}` : x.state === 'here' ? 'Είναι ήδη εδώ' : html`⚠ ${x.why}`}</span></button>`)}
      </div>`)}
    </div>
    ${sel && sel.state === 'warn' && html`<div className="field cd__why"><label className="field__label" htmlFor="cd-why">Αιτία (απαραίτητη, γράφεται στο Ιστορικό) *</label><input id="cd-why" className="ui-input" placeholder="π.χ. αλλαγή με συνάδελφο, εντολή λοχία" value=${reason} onChange=${(e: any) => setReason(e.target.value)}/></div>`}
    ${sel && sel.holder && sel.state !== 'here' && html`<p className="note">Ο ${names(sel.holder)} βγαίνει από τη θέση ${sel.post.short}.</p>`}
    ${past && html`<${Alert} tone="info"><label className="check"><input type="checkbox" className="ui-check" checked=${unlock} onChange=${(e: any) => setUnlock(e.target.checked)}/><span>Περασμένη μέρα: ξεκλείδωσέ την για διόρθωση (όπως στις Θέσεις)</span></label><//>`}
  <//>`;
}

// ---- πολλές μέρες: ίδια θέση κάθε μέρα, έλεγχος μέρα-μέρα ----
function DaysDialog({ ask, onClose, onGo }: { ask: DaysAsk; onClose: () => void; onGo: (pid: number, k: string, dates: ISODate[], reason: string) => void }) {
  const { state, today } = useStore(); const { pid, dates } = ask;
  const p = state.people.find(x => x.id === pid)!;
  const seats = useMemo(() => { const m = new Map<string, { post: any; block: string }>(); for (const d of dates) for (const x of postsOn(state.settings, d)) if (!m.has(x.k)) m.set(x.k, { post: x, block: x.block }); return [...m.values()].map(v => v.post); }, [state.settings, dates]);
  const [k, setK] = useState<string>(seats[0]?.k || '');
  const [warnToo, setWarnToo] = useState(false);
  const [off, setOff] = useState<Record<string, boolean | undefined>>({});   // ό,τι άλλαξε ο χρήστης με το χέρι: true = τικαρισμένη, false = όχι
  const [reason, setReason] = useState(''); const [unlock, setUnlock] = useState(false);
  const base = useMemo(() => daysDefault(state, pid, k, dates, warnToo), [state, pid, k, dates, warnToo]);
  const on = useMemo(() => { const s = new Set(base); for (const d of dates) { if (off[d] === true) s.add(d); else if (off[d] === false) s.delete(d); } return s; }, [base, off, dates]);
  const plan = useMemo(() => daysPlan(state, pid, k, dates, on), [state, pid, k, dates, on]);
  const post = postBy(state, k); const names = (id: number | null) => nmOf(state, id);
  const rows = plan.filter(r => on.has(r.date));
  const warnDays = rows.filter(r => r.state === 'warn'); const pastDays = rows.filter(r => r.date < today);
  const need = !rows.length ? 'Διάλεξε μέρες' : warnDays.length && !reason.trim() ? 'Λείπει: Αιτία' : pastDays.length && !unlock ? 'Περασμένη μέρα: ξεκλείδωσέ την πρώτα' : '';
  const cnt = rows.length;
  return html`<${Dialog} size="lg" title=${'Υπηρεσία: ' + rkShort(p) + ' · ' + dm(dates[0]) + ' – ' + dm(dates[dates.length - 1]) + ' · ' + dates.length + (dates.length === 1 ? ' μέρα' : ' μέρες')} onClose=${onClose}
    footer=${html`<${Why} text=${need}/><${Button} variant="outline" onClick=${onClose}>Άκυρο<//><${Button} disabled=${!!need} why=${need} data-autofocus="" onClick=${() => onGo(pid, k, [...on], reason.trim())}>${'Βάλ\' τον σε ' + cnt + (cnt === 1 ? ' μέρα' : ' μέρες')}<//>`}>
    <div className="cd__bar">
      <label className="field__label" htmlFor="cd-seat" style=${{ margin: 0 }}>Θέση (ίδια κάθε μέρα)</label>
      <${Select} id="cd-seat" className="ui-select" value=${k} onChange=${(e: any) => { setK(e.target.value); setOff({}); }}>${seats.map((x: any) => html`<option key=${x.k} value=${x.k}>${x.label + ' · ' + x.short}</option>`)}<//>
      <label className="check"><input type="checkbox" className="ui-check" checked=${!warnToo} onChange=${(e: any) => { setWarnToo(!e.target.checked); setOff({}); }}/><span>Μόνο μέρες που μπορεί</span></label>
    </div>
    <table className="cd__days"><thead><tr><th></th><th>Μέρα</th><th>${post ? post.short : ''} τώρα</th><th>Για τον ${shortName(p)}</th></tr></thead><tbody>
      ${plan.map(r => html`<tr key=${r.date} className=${cx(!on.has(r.date) && 'is-off')}>
        <td><input type="checkbox" className="ui-check" aria-label=${'Μέρα ' + dm(r.date)} checked=${on.has(r.date)} disabled=${r.state === 'no'} onChange=${(e: any) => setOff({ ...off, [r.date]: e.target.checked })}/></td>
        <td>${dayTxt(r.date)}${isHol(state.settings, r.date) ? ' · ΣΚ/αργία' : ''}</td>
        <td>${r.holder ? html`<span className="cd__held">${names(r.holder)}</span>` : html`<span className="kenh-tag">Κενή</span>`}</td>
        <td className=${cx(r.state === 'warn' && 'is-wr', r.state === 'no' && 'is-no')}>${r.state === 'ok' ? html`✓ μπορεί${r.note ? html` <small>⚠ ${r.note}</small>` : ''}` : r.state === 'warn' ? '⚠ ' + r.why : '✗ ' + r.why}</td></tr>`)}
    </tbody></table>
    ${warnDays.length > 0 && html`<div className="field cd__why"><label className="field__label" htmlFor="cd-why">${'Αιτία (απαραίτητη για ' + warnDays.map(r => dayTxt(r.date)).join(', ') + '· γράφεται στο Ιστορικό) *'}</label><input id="cd-why" className="ui-input" value=${reason} onChange=${(e: any) => setReason(e.target.value)}/></div>`}
    ${rows.some(r => r.holder) && html`<p className="note">Όσες μέρες έχουν ήδη κάποιον και τις τικάρεις, ο άλλος βγαίνει από τη θέση.</p>`}
    ${pastDays.length > 0 && html`<${Alert} tone="info"><label className="check"><input type="checkbox" className="ui-check" checked=${unlock} onChange=${(e: any) => setUnlock(e.target.checked)}/><span>Περασμένη μέρα (${pastDays.map(r => dm(r.date)).join(', ')}): ξεκλείδωσέ την για διόρθωση</span></label><//>`}
  <//>`;
}

// ---- άλλος άνθρωπος στη θέση (όπως η «Αλλαγή» των Θέσεων) ----
function ReplDialog({ ask, onClose, onGo }: { ask: ReplAsk; onClose: () => void; onGo: (a: Args) => void }) {
  const { state, today } = useStore(); const { date, k } = ask; const post = postBy(state, k)!; const was = (state.guards[date] || {})[k];
  const [blk, setBlk] = useState<{ p: Person; why: string } | null>(null); const [reason, setReason] = useState(''); const [unlock, setUnlock] = useState(false); const [mv, setMv] = useState(false);
  const other = blk ? calSeats(state, blk.p.id, date, date).find(x => x.k !== k)?.k : undefined;
  const past = date < today;
  const go = (pid: number, why?: string, move?: string) => onGo({ date, k, pid, ...(why ? { reason: why } : {}), ...(move ? { move } : {}) });
  const need = past && !unlock ? 'Περασμένη μέρα: ξεκλείδωσέ την πρώτα' : '';
  return html`<${Dialog} title=${'Βάλε άλλον στη θέση ' + post.short + ' · ' + dayTxt(date)} description=${was ? 'Τώρα: ' + nmOf(state, was) : undefined} onClose=${onClose}
    footer=${html`<${Button} variant="outline" onClick=${onClose}>Άκυρο<//>${blk && html`<${Why} text=${need || (!reason.trim() && 'Λείπει: Αιτία')}/><${Button} disabled=${!reason.trim() || !!need} why=${need || 'Λείπει: Αιτία'} onClick=${() => go(blk.p.id, reason.trim(), mv ? other : undefined)}>Βάλ' τον<//>`}`}>
    <${PersonPicker} id="cd-p" autoFocus=${true} placeholder=${was ? 'Αντί για ' + nmOf(state, was) + '…' : 'Διάλεξε άτομο…'} date=${date} people=${pickPeople(state).filter(q => q.id !== was)}
      unavailable=${(q: Person) => guardUnavailable(state, date, q.id, k)} onBlocked=${(q: Person, why: string) => setBlk({ p: q, why })} onChange=${(id: number) => { if (!(past && !unlock)) go(id); else setBlk({ p: pickPeople(state).find(q => q.id === id)!, why: '' }); }}/>
    ${blk && html`<div style=${{ marginTop: '12px' }}><${Alert} tone="warn"><span><b>${rkShort(blk.p)}</b>: ${blk.why || 'Περασμένη μέρα'}</span><//>
      <div className="field"><label className="field__label" htmlFor="cd-why">Αιτία (απαραίτητη, γράφεται στο Ιστορικό) *</label><input id="cd-why" className="ui-input" data-autofocus="" value=${reason} onChange=${(e: any) => setReason(e.target.value)}/></div>
      ${other && html`<label className="check"><input type="checkbox" className="ui-check" checked=${mv} onChange=${(e: any) => setMv(e.target.checked)}/><span>Μετακίνησέ τον από ${postTxt(postBy(state, other)!)}</span></label>`}</div>`}
    ${past && html`<div style=${{ marginTop: '12px' }}><${Alert} tone="info"><label className="check"><input type="checkbox" className="ui-check" checked=${unlock} onChange=${(e: any) => setUnlock(e.target.checked)}/><span>Περασμένη μέρα: ξεκλείδωσέ την για διόρθωση</span></label><//></div>`}
  <//>`;
}

// ο διακόπτης των παραθύρων· το node μπαίνει πάντα στην οθόνη
export function useCalDuty() {
  const { state, today, run, undoMark } = useStore(); const toast = useToast(); const once = useDutyOnce();
  const [seat, setSeat] = useState<SeatAsk | null>(null); const [days, setDays] = useState<DaysAsk | null>(null); const [repl, setRepl] = useState<ReplAsk | null>(null);
  const [stay, setStay] = useState<(Args & { left: number }) | null>(null); const [del, setDel] = useState<{ pid: number; date: ISODate; k: string; unlock: boolean } | null>(null);
  const names = (id: number) => nmOf(state, id);
  // μία υπηρεσία: ίδια με το assign των Θέσεων (ρωτά «Ίδια άτομα» όταν χρειάζεται, μετά «Μετρά για 1»)
  const assign = async (a: Args) => {
    const x = postBy(state, a.k)!; const ps = a.toEnd === undefined && x.stay ? stayPos(x.stay, a.date) : null;
    if (ps && ps.n < ps.days && (state.guards[a.date] || {})[a.k] !== a.pid) { setStay({ ...a, left: ps.days - ps.n }); return; }
    const was = (state.guards[a.date] || {})[a.k];
    const ns = await run({ t: 'assign', date: a.date, k: a.k, pid: a.pid, force: a.reason, move: a.move, ...(a.toEnd ? { toEnd: true } : {}) }, false);
    if (!ns) return;
    once.ask(state, ns, [a.date], [onceKeyOfPid(a.pid)]);
    toast({ text: names(a.pid) + (was && was !== a.pid ? ' αντί για ' + names(was) : '') + ' σε ' + postTxt(x) + ' · ' + dayTxt(a.date), actions: [undoMark()] });
  };
  const assignDays = async (pid: number, k: string, dates: ISODate[], reason: string) => {
    const ns = await run({ t: 'assignDays', pid, k, dates, ...(reason ? { force: reason } : {}) }, false);
    if (!ns) return;
    once.ask(state, ns, dates, [onceKeyOfPid(pid)]);
    toast({ text: names(pid) + ' σε ' + postTxt(postBy(state, k)!) + ': ' + dates.length + (dates.length === 1 ? ' μέρα' : ' μέρες'), actions: [undoMark()] });
  };
  // «Βγάλ' τον από την υπηρεσία»: η θέση μένει κενή και προτείνεται ο επόμενος της σειράς δικαιοσύνης
  const remove = async (pid: number, date: ISODate, k: string) => {
    const ns = await run({ t: 'assign', date, k, pid: null }, false); if (!ns) return;
    const x = postBy(state, k)!;
    toast({ text: names(pid) + ' βγήκε από ' + postTxt(x) + ' ' + dm(date) + ' (η θέση μένει κενή)', actions: [{ label: 'Βάλε τον επόμενο', fn: async () => {
      const q = nextFor(ns, date, k, [pid]); if (!q) { toast({ text: 'Δεν υπάρχει άλλος που να επιτρέπεται σε αυτή τη θέση' }); return; }
      const r = await run({ t: 'assign', date, k, pid: q }, false); if (r) { once.ask(ns, r, [date], [onceKeyOfPid(q)]); toast({ text: names(q) + ' σε ' + postTxt(x) + ' ' + dm(date), actions: [undoMark()] }); }
    } }, undoMark()] });
  };
  const askRemove = (pid: number, date: ISODate, k: string) => { if (date < today) setDel({ pid, date, k, unlock: false }); else remove(pid, date, k); };
  const node = html`<div style=${{ display: 'contents' }}>
    ${seat && html`<${SeatDialog} ask=${seat} onClose=${() => setSeat(null)} onGo=${(a: Args) => { setSeat(null); assign(a); }}/>`}
    ${days && html`<${DaysDialog} ask=${days} onClose=${() => setDays(null)} onGo=${(pid: number, k: string, dates: ISODate[], r: string) => { setDays(null); assignDays(pid, k, dates, r); }}/>`}
    ${repl && html`<${ReplDialog} ask=${repl} onClose=${() => setRepl(null)} onGo=${(a: Args) => { setRepl(null); assign(a); }}/>`}
    ${stay && html`<${Dialog} size="sm" title="Αλλαγή μέσα στην περίοδο" description=${'Η υπηρεσία έχει ίδια άτομα για ' + postBy(state, stay.k)!.stay!.days + ' μέρες. Έμειναν ' + stay.left + (stay.left === 1 ? ' μέρα' : ' μέρες') + ' ως το τέλος της περιόδου.'} onClose=${() => setStay(null)}
      footer=${html`<${Button} variant="outline" onClick=${() => setStay(null)}>Άκυρο<//><${Button} variant="outline" onClick=${() => { const a = stay; setStay(null); assign({ ...a, toEnd: false }); }}>Μόνο αυτή τη μέρα<//><${Button} data-autofocus="" onClick=${() => { const a = stay; setStay(null); assign({ ...a, toEnd: true }); }}>Ως το τέλος της περιόδου<//>`}>
      <p style=${{ marginTop: 0 }}>«Ως το τέλος» βάζει τον ίδιο στη θέση και τις επόμενες μέρες της περιόδου που είναι κενές ή τις έχει ο προηγούμενος της ομάδας.</p><//>`}
    ${del && html`<${Dialog} size="sm" role="alertdialog" title=${'Βγάλ\' τον από την υπηρεσία;'} onClose=${() => setDel(null)}
      footer=${html`<${Button} variant="outline" onClick=${() => setDel(null)}>Άκυρο<//><${Button} variant="destructive" disabled=${!del.unlock} why="Περασμένη μέρα: ξεκλείδωσέ την πρώτα" onClick=${() => { const d = del; setDel(null); remove(d.pid, d.date, d.k); }}>Ναι, βγάλ' τον<//>`}>
      <p style=${{ marginTop: 0 }}>${names(del.pid)}: ${postTxt(postBy(state, del.k)!)} ${dayTxt(del.date)}</p>
      <${Alert} tone="info"><label className="check"><input type="checkbox" className="ui-check" checked=${del.unlock} onChange=${(e: any) => setDel({ ...del, unlock: e.target.checked })}/><span>Περασμένη μέρα: ξεκλείδωσέ την για διόρθωση</span></label><//><//>`}
    ${once.dialog}</div>`;
  return {
    node,
    // ένα κελί/πολλά κελιά ενός στρατιώτη: μία μέρα → θέσεις· πολλές → πίνακας ημερών
    put: (pid: number, from: ISODate, to: ISODate, dates: ISODate[]) => { if (from === to) setSeat({ pid, date: from }); else setDays({ pid, dates }); },
    move: (pid: number, date: ISODate, k: string) => setSeat({ pid, date, move: k }),
    replace: (date: ISODate, k: string) => setRepl({ date, k }),
    remove: askRemove
  };
}

// Γιατί δεν γίνεται «Υπηρεσία…» στο διάστημα (null = γίνεται): όλες οι μέρες εκτός δύναμης
export function dutyWhy(state: Parameters<typeof inStrength>[0], p: Person, dates: ISODate[]): string | null {
  if (!dates.some(d => inStrength(state, p, d))) return dates.length === 1 ? 'Εκτός δύναμης αυτή τη μέρα' : 'Εκτός δύναμης αυτές τις μέρες';
  if (!dates.some(d => postsOn(state.settings, d).length)) return 'Δεν υπάρχουν θέσεις υπηρεσιών';
  return null;
}
