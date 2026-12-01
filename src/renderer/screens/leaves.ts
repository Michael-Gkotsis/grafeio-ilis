// Μενού ΗΚΑΙ › Άδειες (Michael, 18/10): κανονικές, τιμητικές και αναρρωτικές, ποιος λείπει και πότε γυρνά
import { RkName } from '../rankName';
import { HK } from '../../shared/unit';
import { useDeferredValue, useMemo, useState } from 'react';
import { html, Badge, Button, PageHeader, Segmented } from '../ui';
import { useNav, useStore } from '../store';
import { isShown } from '../shown';
import { LeaveEndDialog, LeaveTimesDialog, StatusFixDialog, leaveStarted } from './people';
import { TYPES, fullName, type Status } from '../../shared/domain';
import { awayNow, personMap } from '../../shared/rules';
import { useNowMin } from '../clock';
import { badgeLbl, statusLbl } from '../../shared/ranks';
import { hasTimes, lvStart, preOf, timesTxt } from '../../shared/hours';
import { addDays, dayName, daysBetween, dm, dow } from '../../shared/dates';
import { normGreek } from '../../shared/text';

const isLeave = (s: Status) => TYPES[s.type].cat === 'abs';

export function LeavesTab() {
  const { state, today } = useStore(); const nav = useNav();
  const pm = useMemo(() => personMap(state.people), [state.people]);
  const view: string = nav.params.leaveTab === 'back' ? 'back' : 'now';
  const [q, setQ] = useState(''); const dq = useDeferredValue(q);
  const [times, setTimes] = useState<Status | null>(null);
  const [end, setEnd] = useState<Status | null>(null);
  const [fix, setFix] = useState<Status | null>(null);
  const since = addDays(today, -14);
  // γύρισε σήμερα και πέρασε η ώρα επιστροφής: πάει στους «Γύρισαν» (Michael, 20/10)
  const now = useNowMin(); const away = (s: Status) => awayNow(s, today, now);
  // όσοι λείπουν τώρα και, χωριστά, όσοι φεύγουν τις επόμενες μέρες (το «6» δεν είναι 6 απόντες σήμερα, Michael 22/10)
  const [nNow, nSoon] = useMemo(() => { let a = 0, b = 0; for (const s of state.statuses) if (isLeave(s) && away(s) && pm.has(s.pid)) { if (s.from > today) b++; else a++; } return [a, b]; }, [state.statuses, today, pm, now]);   // eslint-disable-line react-hooks/exhaustive-deps
  const list = useMemo(() => {
    const qq = normGreek(dq.trim());
    const ok = (s: Status) => pm.has(s.pid) && (!qq || normGreek(fullName(pm.get(s.pid)!) + ' ' + statusLbl(s, state.settings.lists) + ' ' + TYPES[s.type].long + ' ' + (s.kind || '') + ' ' + (s.dest || '') + ' ' + (s.note || '')).includes(qq));
    // τώρα: όσοι λείπουν πρώτα (κατά επιστροφή), μετά όσοι φεύγουν (κατά αναχώρηση)
    if (view === 'now') return state.statuses.filter(s => isLeave(s) && away(s) && ok(s)).sort((a, b) => (a.from > today ? 1 : 0) - (b.from > today ? 1 : 0) || (a.from > today ? a.from.localeCompare(b.from) : a.to.localeCompare(b.to)));
    return state.statuses.filter(s => isLeave(s) && !away(s) && s.to >= since && ok(s)).sort((a, b) => b.to.localeCompare(a.to) || (b.toTime || '').localeCompare(a.toTime || ''));
  }, [state.statuses, view, today, dq, pm, state.settings.lists, now]);   // eslint-disable-line react-hooks/exhaustive-deps
  const when = (s: Status) => {
    if (s.to === today && !away(s)) return 'γύρισε σήμερα';
    if (s.to < today) { const d = daysBetween(s.to, today) - 1; return d === 1 ? 'γύρισε χθες' : 'γύρισε πριν από ' + d + ' ημ.'; }
    if (s.from > today) return 'φεύγει ' + dayName(s.from, today).toLowerCase();
    if (s.open) return 'χωρίς λήξη';
    const n = daysBetween(today, s.to) - 1; return n === 0 ? 'τελευταία μέρα σήμερα' : n === 1 ? 'τελευταία μέρα αύριο' : 'λείπει ακόμα ' + (n + 1) + ' ημ.';
  };
  return html`<div>
    <${PageHeader} title="Άδειες" sub="Κανονικές, τιμητικές και αναρρωτικές· γράφονται στην ${HK()} και στη Δύναμη.">
      ${isShown(state.settings, 'hkai', 'req') && html`<${Button} variant="outline" onClick=${() => nav.set({ hkTab: 'req' })}>Αιτήσεις<//>`}<${Button} onClick=${() => nav.declare({ cat: 'abs' })}>+ Άδεια<//><//>
    <div style=${{ marginBottom: '12px' }}><${Segmented} value=${view} onChange=${(v: string) => nav.set({ leaveTab: v })} items=${[{ value: 'now', label: 'Τώρα (' + nNow + (nSoon ? ' + ' + nSoon + ' φεύγουν' : '') + ')', tip: nNow + ' σε άδεια τώρα' + (nSoon ? ' και ' + nSoon + ' που φεύγουν τις επόμενες μέρες (δεν μετρούν ακόμα στους απόντες)' : '') }, { value: 'back', label: 'Έληξαν', tip: 'Όσοι γύρισαν τις τελευταίες 14 μέρες' }]}/></div>
    <div className="toolbar"><input type="search" className="ui-input" aria-label="Αναζήτηση" placeholder="Όνομα, είδος άδειας, κατεύθυνση ή σημείωση · Ctrl+F" value=${q} onChange=${(e: any) => setQ(e.target.value)}/>${dq.trim() && html`<span className="toolbar__count">${list.length} ${list.length === 1 ? 'βρέθηκε' : 'βρέθηκαν'}</span>`}</div>
    <div className="ui-card">${list.length ? html`<ul className="rec">${list.map(s => { const t = TYPES[s.type]; const p = pm.get(s.pid)!; const pre = preOf(s); const tt = timesTxt(pre ? { ...s, fromTime: undefined } : s); return html`<li key=${s.id}>
      <div><button type="button" className="linkish who" onClick=${() => nav.openPerson(s.pid)}><${RkName} p=${p} fn=${fullName}/></button> <${Badge} tone=${t.tone} data-tip=${t.long}>${badgeLbl(s, state.settings.lists)}<//>
        <small>${dow(lvStart(s))} ${dm(lvStart(s))} – ${s.open ? '…' : dow(s.to) + ' ' + dm(s.to)}${pre ? ' · προαναχώρηση ' + dow(pre.date) + ' ' + dm(pre.date) + (pre.time ? ' ' + pre.time : '') : ''} · ${when(s)}${tt ? ' · ' + tt : ''}${s.dest ? ' · → ' + s.dest : ''}${s.req ? ' · από αίτηση' : ''}${s.note ? ' · ' + s.note : ''}</small></div>
      ${view === 'now' && hasTimes(s.type) && html`<${Button} size="sm" variant="ghost" onClick=${() => setTimes(s)} data-tip="Ώρα αναχώρησης την πρώτη μέρα, ώρα επιστροφής την τελευταία και κατεύθυνση" data-tip-side="left">Ώρες και κατεύθυνση…<//>`}
      ${view === 'now' && html`<${Button} size="sm" variant="ghost" onClick=${() => setFix(s)} data-tip="Μπήκε λάθος; Άλλαξε είδος, ημερομηνίες, ώρες και κατεύθυνση" data-tip-side="left">Διόρθωση…<//>`}
      ${view === 'now' && (leaveStarted(s, today) ? html`<${Button} size="sm" variant="ghost" onClick=${() => setEnd(s)} data-tip="Γύρισε νωρίτερα: η άδεια τελειώνει τη μέρα και ώρα που λες" data-tip-side="left">Λήξη νωρίτερα…<//>` : html`<${Button} size="sm" variant="ghost" onClick=${() => setEnd(s)} data-tip="Δεν θα φύγει: η άδεια φεύγει ολόκληρη" data-tip-side="left">Ακύρωση…<//>`)}
    </li>`; })}</ul>` : html`<div className="empty">${view === 'now' ? 'Κανείς σε άδεια τώρα ή στις επόμενες μέρες.' : 'Κανείς δεν γύρισε από άδεια τις τελευταίες 14 μέρες.'}</div>`}</div>
    ${times && html`<${LeaveTimesDialog} st=${times} onClose=${() => setTimes(null)}/>`}
    ${fix && html`<${StatusFixDialog} st=${fix} onClose=${() => setFix(null)}/>`}
    ${end && html`<${LeaveEndDialog} st=${end} onClose=${() => setEnd(null)}/>`}
  </div>`;
}
