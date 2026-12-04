// «Επόμενη ομάδα» (Michael, 3/12): κάτω από τις θέσεις μιας υπηρεσίας «Ίδια άτομα για X μέρες» φαίνονται οι θέσεις της 1ης μέρας της επόμενης περιόδου,
// με το πόσες μέρες της περιόδου είναι ελεύθερος ο καθένας (rules.ts stayFree). «Αλλαγή…» = άλλος για όλη την περίοδο (η assign με toEnd, μία αναίρεση)·
// «Πρότεινε για τις κενές» = η εντολή stayNext (μία αναίρεση, μόνο κενές θέσεις). Καμία αλλαγή σε Excel/Word.
import { useMemo, useState } from 'react';
import { html, cx, Badge, Button, Dialog, useToast } from '../ui';
import { RkName, rkShort } from '../rankName';
import { useStore } from '../store';
import { addDays, dm, dow, type ISODate } from '../../shared/dates';
import { dutyStats, emptyStat, monthStats, personMap, postsOn, stayFree, stayPick, stayPos, type StayFree } from '../../shared/rules';
import { postTxt, type BlockDef, type Post } from '../../shared/domain';

const dd = (d: ISODate) => dow(d) + ' ' + dm(d);
// Η περίοδος που ξεκινά τη μέρα start: «Παρ 04/12 10:00 → Τρί 08/12 10:00» (με ώρα αλλαγής), αλλιώς ως την τελευταία μέρα
export const periodTxt = (b: BlockDef, start: ISODate) => {
  const days = b.stay!.days, a = b.stay!.at;
  return a ? dd(start) + ' ' + a + ' → ' + dd(addDays(start, days)) + ' ' + a : dd(start) + ' → ' + dd(addDays(start, days - 1));
};
// Η γραμμή κατάστασης ενός ατόμου: ✓ όλες τις μέρες, ⚠ μόνο μέρος (με το πότε φεύγει)
export const freeTxt = (f: StayFree) => (f.n === f.days.length ? (f.hol ? '⚠ ' + f.hol : '✓ ελεύθερος και τις ' + f.days.length + ' μέρες') : '⚠ μόνο ' + f.n + ' από ' + f.days.length + (f.until ? ' · ως ' + f.until : ''));

// Στην επιλογή ατόμου της 1ης μέρας μιας περιόδου: ⚠ για όποιον δεν μένει όλες τις μέρες (στους άλλους δεν γράφει τίποτα)
export const stayHint = (s: Parameters<typeof stayFree>[0], x: Post, date: ISODate, pid: number): string => { const f = stayFree(s, x, date, pid); return f.n < f.days.length ? '⚠ μόνο ' + f.n + ' από ' + f.days.length + ' μέρες' + (f.until ? ' (ως ' + f.until + ')' : '') : ''; };

export function StayNextBox({ b, date }: { b: BlockDef; date: ISODate }) {
  const { state, run, today, undoMark } = useStore(); const toast = useToast();
  const ps = b.stay ? stayPos(b.stay, date) : null; const start = ps ? addDays(ps.end, 1) : date;
  const [pick, setPick] = useState<Post | null>(null); const [busy, setBusy] = useState(false);
  const rows = useMemo(() => {
    if (!ps || start < today) return [];
    const g = state.guards[start] || {}; const pm = personMap(state.people);
    return postsOn(state.settings, start).filter(x => x.block === b.id && x.stay).map(x => { const pid = g[x.k]; const p = pid ? pm.get(pid) : undefined; return { x, p, f: pid ? stayFree(state, x, start, pid) : null }; });
  }, [state.guards, state.statuses, state.people, state.caps, state.settings, start, today]);
  if (!ps || !rows.length) return null;
  const emptyN = rows.filter(r => !r.p).length;
  const propose = async () => {
    setBusy(true);
    try { const ns = await run({ t: 'stayNext', date: start, block: b.id }, false); if (ns) toast({ text: 'Επόμενη ομάδα ' + dd(start) + ': γέμισαν οι κενές θέσεις', actions: [undoMark()] }); } finally { setBusy(false); }
  };
  return html`<div className="stnx" role="group" aria-label=${'Επόμενη ομάδα ' + b.name}>
    <div className="stnx__hd"><b>Επόμενη ομάδα</b><span className="muted">· ${periodTxt(b, start)}</span>
      <${Button} size="sm" variant="outline" disabled=${!emptyN || busy} why=${!emptyN ? 'Δεν υπάρχουν κενές θέσεις' : ''} onClick=${propose} data-tip="Γεμίζει μόνο τις κενές θέσεις της επόμενης ομάδας, με τη σειρά δικαιοσύνης (πρώτα όσοι είναι ελεύθεροι όλες τις μέρες). Ό,τι έβαλες μένει.">Πρότεινε για τις κενές<//></div>
    <ul className="posts">${rows.map(({ x, p, f }) => html`<li key=${x.k} className="post">
      <div className="post__pos"><b>${x.short}</b></div>
      <span className="post__who">${p ? html`<span className="post__name"><${RkName} p=${p}/></span>` : html`<span className="kenh-tag">Κενή</span>`}</span>
      <span className="stnx__st">${f ? html`<${Badge} tone=${f.n === f.days.length && !f.hol ? 'ok' : 'warn'}>${freeTxt(f)}<//>` : html`<span className="muted">—</span>`}</span>
      <span className="post__acts"><${Button} variant="ghost" size="sm" onClick=${() => setPick(x)}>Αλλαγή…<//></span></li>`)}</ul>
    ${pick && html`<${StayPick} b=${b} x=${pick} start=${start} onClose=${() => setPick(null)}/>`}
  </div>`;
}

// Το παράθυρο επιλογής: πρώτα όσοι είναι ελεύθεροι όλες τις μέρες, μετά όσοι μένουν μόνο μέρος της περιόδου, και όσοι δεν μπαίνουν
function StayPick({ b, x, start, onClose }: { b: BlockDef; x: Post; start: ISODate; onClose: () => void }) {
  const { state, run, undoMark } = useStore(); const toast = useToast();
  const [sel, setSel] = useState<number | null>(null);
  const pm = useMemo(() => personMap(state.people), [state.people]);
  const pick = useMemo(() => stayPick(state, start, x.k), [state.guards, state.statuses, state.people, state.caps, state.settings, state.rules, start, x.k]);
  const all = dutyStats(state); const ms = useMemo(() => monthStats(all, start.slice(0, 7)), [all, start]);
  const N = b.stay!.days;
  const full = pick.ord.filter(o => o.f.n === N && !o.f.hol), hol = pick.ord.filter(o => o.f.n === N && o.f.hol), part = pick.ord.filter(o => o.f.n < N);
  const info = (pid: number) => { const m = ms.get(pid) || emptyStat(); const l = (all.get(pid) || emptyStat()).last; return 'Μήνας: ' + m.total + (m.total === 1 ? ' υπηρεσία' : ' υπηρεσίες') + ' · τελευταία ' + (l ? dm(l) : '—'); };
  const strip = (f: StayFree) => html`<span className="stnx__days">${f.days.map((d, i) => html`<span key=${d} className=${cx('stnx__d', !f.free[i] && 'is-off')} data-tip=${f.why[i] || 'Ελεύθερος'}>${dow(d)} ${f.free[i] ? '✓' : '✕'}</span>`)}</span>`;
  const row = (pid: number, f: StayFree | null, txt: string, off?: boolean) => { const p = pm.get(pid); if (!p) return null; return html`<li key=${pid}><button type="button" className=${cx('stnx__opt', sel === pid && 'is-on', off && 'is-off')} disabled=${off} aria-pressed=${sel === pid} onClick=${() => setSel(pid)}>
    <span className="stnx__who"><b><${RkName} p=${p}/></b><small>${txt}</small></span>${f && strip(f)}</button></li>`; };
  const grp = (t: string, list: any[]) => list.length > 0 && html`<h3 className="minihd">${t} (${list.length})</h3><ul className="stnx__list">${list}</ul>`;
  const ok = async () => {
    if (sel == null) return; const p = pm.get(sel)!;
    const ns = await run({ t: 'assign', date: start, k: x.k, pid: sel, toEnd: true }, false);
    if (ns) { toast({ text: rkShort(p) + ' σε ' + postTxt(x) + ' για όλη την επόμενη περίοδο', actions: [undoMark()] }); onClose(); }
  };
  const was = (state.guards[start] || {})[x.k];
  return html`<${Dialog} size="lg" title=${'Επόμενη ομάδα · ' + x.short + ' · ' + b.name} description=${'Περίοδος ' + periodTxt(b, start) + ' (' + N + ' μέρες). Πρώτα όσοι είναι ελεύθεροι όλες τις μέρες, με τη σειρά δικαιοσύνης.'} onClose=${onClose}
    footer=${html`<${Button} variant="outline" onClick=${onClose}>Άκυρο<//><${Button} disabled=${sel == null || sel === was} why=${sel == null ? 'Διάλεξε πρώτα άτομο' : 'Είναι ήδη εκεί'} onClick=${ok}>Βάλ' τον για τις ${N} μέρες<//>`}>
    ${!pick.ord.length && html`<p className="note">Κανείς δεν είναι ελεύθερος για αυτή τη θέση. Για ανταλλαγή με κάποιον που έχει ήδη θέση εκείνη τη μέρα, άνοιξε τις Θέσεις της ${dd(start)}.</p>`}
    ${grp('Ελεύθεροι όλες τις ' + N + ' μέρες', full.map(o => row(o.pid, o.f, info(o.pid))))}
    ${grp('Έκαναν αργία πρόσφατα (μόνο αν δεν υπάρχει άλλος)', hol.map(o => row(o.pid, o.f, '⚠ ' + o.f.hol + ' · ' + info(o.pid))))}
    ${grp('Μόνο μέρος της περιόδου (μόνο αν δεν υπάρχει άλλος)', part.map(o => row(o.pid, o.f, '⚠ ' + (o.f.until ? 'μένει ως ' + o.f.until : o.f.n + ' από ' + N + ' μέρες') + ' · ' + info(o.pid))))}
    ${grp('Δεν μπαίνουν', pick.out.map(o => row(o.pid, null, '✕ ' + o.why, true)))}
  <//>`;
}
