// «Συμπλήρωση μήνα…» (Υπηρεσίες › Θέσεις): διάλεξε διάστημα, δες την πρόοδο, «Σταμάτα», και στο τέλος η περίληψη.
// Τα βήματα τρέχουν εδώ, μία μέρα τη φορά, με παύση ανάμεσα (η οθόνη μένει ζωντανή, η μπάρα και το «Σταμάτα» δουλεύουν).
// Στο τέλος (ή στο «Σταμάτα») στέλνεται ΜΙΑ εντολή fillMonth: μία αναίρεση για όλα. Η λογική είναι στο shared/monthFill.ts.
import { useMemo, useRef, useState } from 'react';
import { html, cx, Alert, Button, Dialog, useToast } from '../ui';
import { WarnList } from '../warnList';
import { labelMap, warnKinds } from '../fillWarn';
import { DateField } from '../common';
import { useStore } from '../store';
import { dayName, dm, dow, type ISODate } from '../../shared/dates';
import { MONTHS } from '../../shared/dates';
import type { AppState } from '../../shared/domain';
import { postsOf } from '../../shared/rules';
import { emptySeats, fillStep, monthDays, monthRange, MONTH_MAX, type MonthKind } from '../../shared/monthFill';

const pause = () => new Promise<void>(r => setTimeout(r, 0));
interface Done { date: ISODate; n: number; empty: number; warn: string[] }
const plural = (n: number, one: string, many: string) => n + ' ' + (n === 1 ? one : many);

export function MonthFillDialog({ onClose, onDone }: { onClose: () => void; onDone: (before: AppState, after: AppState, dates: ISODate[]) => void }) {
  const { state, today, run, undoMark } = useStore(); const toast = useToast();
  const [kind, setKind] = useState<MonthKind>('rest');
  const [from, setFrom] = useState<ISODate>(today); const [to, setTo] = useState<ISODate>(today);
  const [phase, setPhase] = useState<'pick' | 'run' | 'done'>('pick');
  const [done, setDone] = useState<Done[]>([]); const [total, setTotal] = useState(0); const [left, setLeft] = useState<number | null>(null);
  const [stopped, setStopped] = useState(false);
  const stop = useRef(false);
  const rest = useMemo(() => monthRange(state, 'rest', today), [state, today]);
  const next = useMemo(() => monthRange(state, 'next', today), [state, today]);
  const own = useMemo(() => monthRange(state, 'own', today, { from, to }), [state, today, from, to]);
  const cur = kind === 'rest' ? rest : kind === 'next' ? next : own;
  const nextM = MONTHS[+next.from.slice(5, 7) - 1] + ' ' + next.from.slice(0, 4);
  const seats = cur.dates.reduce((a, d) => a + emptySeats(state, d), 0);
  const opt = (k: MonthKind, title: string, sub: string) => html`<label className=${cx('mfopt', kind === k && 'is-on')}><input type="radio" name="mfk" checked=${kind === k} onChange=${() => setKind(k)}/><span><b>${title}</b><small>${sub}</small></span></label>`;
  const span = (r: { from: ISODate; to: ISODate; days: number }) => dow(r.from) + ' ' + dm(r.from) + ' – ' + dow(r.to) + ' ' + dm(r.to) + ' · ' + plural(r.days, 'μέρα', 'μέρες');

  const start = async () => {
    const dates = cur.dates; if (!dates.length || cur.error) return;
    stop.current = false; setPhase('run'); setDone([]); setTotal(dates.length); setLeft(null);
    let st = state; const filled: ISODate[] = []; const list: Done[] = []; const t0 = Date.now();
    for (const d of dates) {
      if (stop.current) break;
      const r = fillStep(st, d); st = r.state; filled.push(d); list.push({ date: d, n: r.n, empty: r.empty, warn: r.warn });
      setDone([...list]); setLeft(Math.round((Date.now() - t0) / list.length * (dates.length - list.length) / 1000));
      await pause();
    }
    setStopped(stop.current && filled.length < dates.length);
    const { days, cadreList } = monthDays(state, st, filled);
    if (days.length) {
      // οι προειδοποιήσεις κάθε μέρας (μόνιμο άτομο, όριο, αργία…) με την ημερομηνία, όπως στην απλή αυτόματη συμπλήρωση
      const warn = list.flatMap(x => x.warn.map(w => dm(x.date) + ' ' + w));
      const ns = await run({ t: 'fillMonth', days, ...(cadreList ? { cadreList } : {}), ...(warn.length ? { warn } : {}) }, false);
      if (ns) { onDone(state, ns, filled); toast({ text: 'Συμπληρώθηκαν ' + plural(days.length, 'μέρα', 'μέρες') + '. Όλο μαζί αναιρείται με μία αναίρεση.', actions: [undoMark()] }); }
    }
    setPhase('done');
  };

  if (phase === 'pick') return html`<${Dialog} title="Αυτόματη συμπλήρωση πολλών ημερών" onClose=${onClose}
    footer=${html`<${Button} variant="outline" onClick=${onClose}>Άκυρο<//><${Button} data-autofocus="" disabled=${!cur.dates.length || !!cur.error} onClick=${start}>${cur.dates.length ? 'Συμπλήρωσε ' + plural(cur.dates.length, 'μέρα', 'μέρες') : 'Συμπλήρωση'}<//>`}>
    <div className="mfopts">
      ${opt('rest', 'Υπόλοιπο του μήνα', rest.dates.length ? span(rest) : 'Δεν έμειναν κενές θέσεις ως το τέλος του μήνα')}
      ${opt('next', 'Όλος ο επόμενος μήνας (' + nextM + ')', span(next))}
      ${opt('own', 'Δικό μου διάστημα', 'από – έως, ως ' + MONTH_MAX + ' μέρες')}
    </div>
    ${kind === 'own' && html`<div className="mfown"><div className="field"><label className="field__label" htmlFor="mf-from">Από</label><${DateField} id="mf-from" className="ui-input" min=${today} value=${from} onChange=${(e: any) => { const f = e.target.value; if (f) { setFrom(f); if (to < f) setTo(f); } }}/><span className="field__help">${dayName(from, today)}</span></div>
      <div className="field"><label className="field__label" htmlFor="mf-to">Έως</label><${DateField} id="mf-to" className="ui-input" min=${from} value=${to} onChange=${(e: any) => { const t = e.target.value; if (t) setTo(t < from ? from : t); }}/><span className="field__help">${dayName(to, today)}</span></div></div>`}
    ${cur.error ? html`<p className="note is-warn" role="status">${cur.error}</p>` : html`<p style=${{ margin: '12px 0 0' }}>Γεμίζουν μόνο οι <b>κενές θέσεις</b>: ${seats} θέσεις σε ${plural(cur.dates.length, 'μέρα', 'μέρες')}. Όσες έχεις βάλει με το χέρι μένουν και οι περασμένες μέρες δεν αλλάζουν.</p>`}
    <p style=${{ margin: '8px 0' }}>Μία μέρα μετά την άλλη, με όλους τους κανόνες (ανάπαυση, νούμερα, ΣΚ, όρια).</p>
    <${Alert} tone="warn"><span><b>Βάλε πρώτα ό,τι ξέρεις:</b> άδειες, εξόδους, εξαιρέσεις. Άδεια ή έξοδος που μπαίνει μετά βγάζει τον στρατιώτη από την υπηρεσία της μέρας και η θέση μένει κενή.</span><//><//>`;

  const n = done.reduce((a, x) => a + x.n, 0); const emp = done.filter(x => x.empty); const { forced: wl, empty: we } = warnKinds(done.flatMap(x => x.warn.map(w => dm(x.date) + ' ' + w)));
  const labels = labelMap(postsOf(state.settings)); const emptyN = emp.reduce((a, x) => a + x.empty, 0);
  const run_ = phase === 'run'; const last = done[done.length - 1];
  const pct = total ? Math.round(done.length / total * 100) : 0;
  const rows = html`<ul className="mflist">${[...done].reverse().slice(0, run_ ? 4 : 400).map(x => html`<li key=${x.date}><span aria-hidden="true">✓</span> ${dow(x.date)} ${dm(x.date)}: ${plural(x.n, 'θέση', 'θέσεις')}${x.empty ? ', ' + plural(x.empty, 'κενή', 'κενές') + ' (κανείς δεν επιτρέπεται)' : ''}</li>`)}</ul>`;
  return html`<${Dialog} title=${run_ ? 'Συμπλήρωση… ' + done.length + ' από ' + total + ' μέρες' : stopped ? 'Σταμάτησε στις ' + done.length + ' από ' + total + ' μέρες' : 'Η συμπλήρωση τελείωσε'} onClose=${run_ ? () => { stop.current = true; } : onClose} closeOnOverlay=${false}
    footer=${run_ ? html`<${Button} variant="outline" data-autofocus="" onClick=${() => { stop.current = true; }}>Σταμάτα<//>` : html`<${Button} data-autofocus="" onClick=${onClose}>Κλείσε<//>`}>
    <div className="updbar" role="progressbar" aria-valuemin=${0} aria-valuemax=${100} aria-valuenow=${pct}><i style=${{ width: pct + '%' }}></i></div>
    ${run_ ? html`<p style=${{ margin: '0 0 8px' }}>${last ? html`Τώρα: <b>${dow(last.date)} ${dm(last.date)}</b> · ` : ''}${plural(n, 'θέση γεμάτη', 'θέσεις γεμάτες')} ως εδώ${left != null ? ' · περίπου ' + (left < 1 ? 'λιγότερο από ένα δευτερόλεπτο' : left + ' δευτερόλεπτα') + ' ακόμα' : ''}</p>`
      : html`<div className="mfsum"><div><b>${done.length}</b><span>μέρες</span></div><div><b>${n}</b><span>θέσεις γεμάτες</span></div><div><b>${emptyN}</b><span>κενές</span></div>${wl.length > 0 && html`<div className="is-warn"><b>${wl.length}</b><span>χωρίς άλλη επιλογή</span></div>`}</div>${stopped ? html`<p style=${{ margin: '0 0 8px' }}>Οι υπόλοιπες μέρες έμειναν όπως ήταν.</p>` : ''}${emp.length ? html`<p className="note is-warn" style=${{ margin: '0 0 8px' }}>Κενές θέσεις: ${emp.map(x => dow(x.date) + ' ' + dm(x.date) + ' (' + x.empty + ')').join(', ')}. Κανείς δεν επιτρεπόταν εκεί με τους κανόνες.</p>` : ''}`}
    ${!run_ && wl.length ? html`<div className="mfwh"><h3>⚠ Χωρίς άλλη επιλογή ${wl.length}</h3><span>Μπήκαν γιατί κανείς άλλος δεν ήταν ελεύθερος</span></div>
      <${WarnList} items=${wl} labelToCode=${labels} groupByDay=${true} since=${done[0]?.date}/>` : ''}
    ${!run_ && we.length ? html`<div className="mfwh"><h3>Γιατί έμειναν κενές ${we.length}</h3><span>Μόνο αυτοί μπορούσαν να μπουν και ήταν ήδη σε άλλη θέση</span></div>
      <${WarnList} items=${we} labelToCode=${labels} groupByDay=${true} since=${done[0]?.date}/>` : ''}
    ${run_ ? rows : html`<details className="mfdays"><summary>Μέρα προς μέρα (${done.length})</summary>${rows}</details>`}
    <p className="note" style=${{ margin: '8px 0 0' }}>${run_ ? 'Με «Σταμάτα» μένουν οι μέρες που γέμισαν. Όλο μαζί αναιρείται με μία αναίρεση.' : 'Όλο μαζί αναιρείται με μία αναίρεση.'}</p><//>`;
}
