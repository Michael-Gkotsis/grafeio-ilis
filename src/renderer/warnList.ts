// Λίστα «Χωρίς άλλη επιλογή»: μία γραμμή ανά θέση (κωδικός θέσης, ποιος με έντονα, αιτία από κάτω).
// Με groupByDay, επικεφαλίδα ανά μέρα όταν οι γραμμές έχουν «dd/mm» μπροστά (μήνας, παλιές εγγραφές του Ιστορικού).
import { useMemo, useState } from 'react';
import { html, cx } from './ui';
import { useStore } from './store';
import { postsOf } from '../shared/rules';
import { warnParts, dayLabel, splitFill, labelMap, type WarnPart } from './fillWarn';
import type { ISODate } from '../shared/dates';

interface Props { items: (string | WarnPart)[]; labelToCode?: Map<string, string>; groupByDay?: boolean; since?: ISODate; className?: string; onPick?: (p: WarnPart, i: number) => void }
export function WarnList({ items, labelToCode, groupByDay, since, className, onPick }: Props) {
  const parts = items.map(x => (typeof x === 'string' ? warnParts(x, labelToCode) : x));
  const rows: any[] = []; let last = '';
  parts.forEach((w, i) => {
    if (groupByDay && w.day && w.day !== last) { last = w.day; rows.push(html`<li key=${'d' + i} className="wl__day">${since ? dayLabel(w.day, since) : w.day}</li>`); }
    const inner = html`${w.seat ? html`<span className="wl__k">${w.seat}</span>` : html`<span className="wl__k is-none" aria-hidden="true">!</span>`}<span className="wl__t">${w.who ? html`<b>${w.who}</b>` : ''}<span className="wl__y">${w.why}</span></span>`;
    rows.push(onPick ? html`<li key=${i}><button type="button" className="wl__row" onClick=${() => onPick(w, i)}>${inner}</button></li>` : html`<li key=${i} className="wl__row">${inner}</li>`);
  });
  return html`<ul className=${cx('wl', className)}>${rows}</ul>`;
}

// Κείμενο ενέργειας του Ιστορικού: η κεφαλή έντονα και, αν έχει «Χωρίς άλλη επιλογή», κουμπί που ανοίγει τη λίστα (και για παλιές εγγραφές).
// compact: μόνο η κεφαλή και το πλήθος (Σήμερα › «Από το προηγούμενο άνοιγμα»)
export function FillText({ text, day, compact, bold, after }: { text: string; day: ISODate; compact?: boolean; bold?: boolean; after?: any }) {
  const { state } = useStore(); const [open, setOpen] = useState(false);
  const { head, items } = useMemo(() => splitFill(text), [text]);
  const labels = useMemo(() => (items.length ? labelMap(postsOf(state.settings)) : undefined), [items.length, state.settings]);
  const h = bold ? html`<b>${head}</b>` : html`${head}`;
  if (!items.length) return html`${h} ${after}`;
  const lbl = '⚠ ' + items.length + ' χωρίς άλλη επιλογή';
  if (compact) return html`${h} <span className="histwarn is-static">${lbl}</span>`;
  return html`${h} ${after}<div><button type="button" className="histwarn" aria-expanded=${open} onClick=${() => setOpen(!open)}>${lbl + (open ? ' ▾' : ' ▸')}</button></div>
    ${open && html`<${WarnList} items=${items} labelToCode=${labels} groupByDay=${items.some(x => /^\d{2}\/\d{2}[ :]/.test(x))} since=${day}/>`}`;
}
