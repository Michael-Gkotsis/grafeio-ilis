// «Ανταλλαγή υπηρεσιών» (Michael, 1/12, 7b): το παράθυρο που δείχνει τι αλλάζει (ποιος πάει πού, αργίες/ΣΚ, κανόνες) και κάνει την εντολή swapDuties.
// Το ανοίγουν το Ημερολόγιο μήνα (δύο κελιά) και οι Θέσεις («Ανταλλαγή με άλλη μέρα…»: διαλέγεις μέρα και άτομο). Η λογική είναι στο shared/swapDuties.ts.
import { useCallback, useMemo, useState } from 'react';
import { html, Alert, Button, Dialog, useToast } from './ui';
import { useStore } from './store';
import { DateField, PersonPicker } from './common';
import { useDutyOnce } from './dutyOnce';
import { rkShort } from './rankName';
import { dm, dow, type ISODate } from '../shared/dates';
import { postTxt, shortName, type Person } from '../shared/domain';
import { onceKeyOfCadre, onceKeyOfPid } from '../shared/dutyOnce';
import { calSeats } from '../shared/monthCal';
import { activePeople, postBy } from '../shared/rules';
import { swapPlan, type SwapCell, type SwapSeat } from '../shared/swapDuties';
import { MONTHS } from '../shared/dates';

const seatTxt = (x: SwapSeat | null) => (x ? dow(x.date) + ' ' + dm(x.date) + ' · ' + postTxt(x.post) : 'τίποτα (κενό κελί)');

function Body({ a, b, setB, pick }: { a: SwapCell; b: SwapCell | null; setB: (c: SwapCell | null) => void; pick: boolean }) {
  const { state, today } = useStore();
  const [date, setDate] = useState<ISODate>(a.date); const [pid, setPid] = useState<number | null>(null);
  const people = useMemo(() => activePeople(state).filter(p => p.id !== a.pid), [state, a.pid]);
  const choose = (d: ISODate, q: number | null) => {
    setDate(d); setPid(q);
    if (!q || !d) { setB(null); return; }
    const k = calSeats(state, q, d, d)[0]?.k; setB({ pid: q, date: d, ...(k ? { k } : {}) });
  };
  const pm = useMemo(() => new Map(state.people.map(p => [p.id, p])), [state.people]);
  const who = (id: number) => (pm.get(id) ? shortName(pm.get(id)!) : '?');
  const plan = useMemo(() => (b ? swapPlan(state, a, b, today) : null), [state, a, b, today]);
  const bk = b && b.k ? calSeats(state, b.pid, b.date, b.date).length : 0;   // 2 υπηρεσίες την ίδια μέρα: διαλέγεται η πρώτη
  return html`<div>
    ${pick && html`<div className="swp__pick">
      <div className="field"><label className="field__label" htmlFor="sw-d">Με ποια μέρα</label><${DateField} id="sw-d" value=${date} onChange=${(e: any) => choose(e.target.value, pid)}/></div>
      <div className="field"><label className="field__label" htmlFor="sw-p">Με ποιον στρατιώτη</label><${PersonPicker} id="sw-p" autoFocus=${true} placeholder="Επώνυμο, όνομα ή ΑΣΜ…" date=${date} people=${people} onChange=${(id: number) => choose(date, id)}/></div>
      ${b && html`<p className="note swp__has">${who(b.pid)} ${dow(b.date)} ${dm(b.date)}: ${b.k ? 'έχει υπηρεσία ' + (postBy(state, b.k) ? postTxt(postBy(state, b.k)!) : b.k) + (bk > 1 ? ' (και άλλη μία)' : '') : 'δεν έχει υπηρεσία' + (date !== a.date ? ' (κενό κελί: γίνεται ανταλλαγή μόνο την ίδια μέρα)' : '')}</p>`}
    </div>`}
    ${plan && plan.hard && html`<${Alert} tone="bad"><span>${plan.hard}</span><//>`}
    ${plan && !plan.hard && html`<div className="swp">
      <div className="swp__mv">${plan.moves.map(m => html`<div key=${m.pid}><b>${who(m.pid)}</b><br/><small>είχε</small> ${seatTxt(m.from)}<br/><small>παίρνει</small> <b>${seatTxt(m.to)}</b></div>`)}</div>
      <ul className="swp__ls">
        ${plan.soft.length === 0 ? html`<li><span className="swp__ok">✓</span> Κανείς δεν έχει άδεια, ιατρικό, έξοδο ή κανόνα που να εμποδίζει</li>` : plan.soft.map((x, i) => html`<li key=${'s' + i}><span className="swp__w">⚠</span> ${x}</li>`)}
        ${plan.hol.every(h => h.before === h.after) ? html`<li><span className="swp__ok">✓</span> ΣΚ/αργίες: δεν αλλάζουν</li>` : plan.hol.filter(h => h.before !== h.after).map(h => html`<li key=${'h' + h.pid}><span className="swp__w">⚠</span> ΣΚ/αργία: ${who(h.pid)} ${h.after > h.before ? '+' : '−'}${Math.abs(h.after - h.before)} ${Math.abs(h.after - h.before) === 1 ? 'αργία' : 'αργίες'} (${h.before} → ${h.after})</li>`)}
        ${plan.stay.map((x, i) => html`<li key=${'st' + i}><span className="swp__w">⚠</span> ${x}</li>`)}
        ${plan.month.length === 0 ? html`<li><span className="swp__ok">✓</span> Τα σύνολα του μήνα μένουν ίδια</li>` : plan.month.map(x => html`<li key=${'m' + x.pid + x.ym}><span className="swp__w">⚠</span> Υπηρεσίες ${MONTHS[+x.ym.slice(5, 7) - 1].toLowerCase()}: ${who(x.pid)} ${x.before} → ${x.after}</li>`)}
      </ul>
    </div>`}
  </div>`;
}

// ο διακόπτης: open(a, b?) ανοίγει το παράθυρο· χωρίς b (Θέσεις) διαλέγεις μέρα και άτομο· το node μπαίνει πάντα στην οθόνη (κρατά και την ερώτηση «Μετρά για 1»)
export function useSwapDuties() {
  const { state, today, run, undoMark } = useStore(); const toast = useToast(); const once = useDutyOnce();
  const [ask, setAsk] = useState<{ a: SwapCell; pick: boolean } | null>(null);
  const [b, setB] = useState<SwapCell | null>(null); const [why, setWhy] = useState(''); const [unlock, setUnlock] = useState(false); const [busy, setBusy] = useState(false);
  // unlocked: η μέρα έχει ήδη ξεκλειδωθεί στις Θέσεις (μένει ξεκλείδωτη και εδώ)
  const open = useCallback((a: SwapCell, other?: SwapCell, unlocked?: boolean) => { setAsk({ a, pick: !other }); setB(other || null); setWhy(''); setUnlock(!!unlocked); }, []);
  const close = () => setAsk(null);
  const plan = ask && b ? swapPlan(state, ask.a, b, today) : null;
  const need = !!plan && (!!plan.hard || (plan.soft.length > 0 && !why.trim()) || (plan.past.length > 0 && !unlock));
  const go = async () => {
    if (!ask || !b || !plan || busy) return; setBusy(true);
    try {
      const ns = await run({ t: 'swapDuties', a: ask.a, b, ...(why.trim() ? { force: why.trim() } : {}), ...(unlock ? { unlock: true } : {}) }, false);
      if (!ns) return;
      close();
      const pm = new Map(state.people.map(p => [p.id, p])); const names = plan.moves.map(m => (pm.get(m.pid) ? rkShort(pm.get(m.pid)!) : '?'));
      toast({ text: 'Ανταλλαγή υπηρεσιών: ' + names.join(' ↔ '), actions: [undoMark()] });
      once.ask(state, ns, [...new Set(plan.moves.flatMap(m => [m.from?.date, m.to?.date]).filter((d): d is ISODate => !!d))], plan.moves.map(m => { const p = pm.get(m.pid) as Person | undefined; return p?.cid ? onceKeyOfCadre(p.cid) : onceKeyOfPid(m.pid); }));
    } finally { setBusy(false); }
  };
  const node = html`<div style=${{ display: 'contents' }}>
    ${ask && html`<${Dialog} title="Ανταλλαγή υπηρεσιών" onClose=${close}
      footer=${html`<${Button} variant="outline" onClick=${close}>Άκυρο<//><${Button} data-autofocus="" disabled=${!plan || need || busy} why=${!plan ? 'Διάλεξε με ποιον' : plan.hard ? undefined : plan.soft.length > 0 && !why.trim() ? 'Γράψε τον λόγο' : plan.past.length > 0 && !unlock ? 'Ξεκλείδωσε τη μέρα που πέρασε' : undefined} onClick=${go}>Κάνε την ανταλλαγή<//>`}>
      <${Body} a=${ask.a} b=${b} setB=${setB} pick=${ask.pick}/>
      ${plan && !plan.hard && html`<div className="swp__why">
        ${plan.past.length > 0 && html`<${Alert} tone="info"><label className="check"><input type="checkbox" checked=${unlock} onChange=${(e: any) => setUnlock(e.target.checked)}/><span>Περασμένη μέρα (${plan.past.map(dm).join(', ')}): ξεκλείδωσέ την για διόρθωση</span></label><//>`}
        <div className="field"><label className="field__label" htmlFor="sw-why">${plan.soft.length ? 'Λόγος (απαραίτητος, σπάει κανόνας· μπαίνει στο Ιστορικό)' : 'Λόγος (προαιρετικά, μπαίνει στο Ιστορικό)'}</label><input id="sw-why" className="ui-input" value=${why} onChange=${(e: any) => setWhy(e.target.value)}/></div>
      </div>`}<//>`}
    ${once.dialog}</div>`;
  return { open, node };
}
