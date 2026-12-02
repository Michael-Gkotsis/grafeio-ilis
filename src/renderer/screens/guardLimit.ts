// biome-ignore-all format: htm template markup, kept as in the other htm screens
// The limit of duties in the screen «Υπηρεσίες»: the «Όριο» column of the duty check and the section of the rules dialog.
//
// Purpose: `limitInfo` (the count against the limit of a person), `limCell` / `limVal` / `LIM_TIP` (the column), `LimitRules`
//   (the section «Όριο υπηρεσιών» of the rules dialog).
// Does NOT: count or judge (core/duty/dutyLimit.ts) or save the rules (the dialog does).
// Owner layer: renderer/screens (htm, not moved yet). Why: ported from main (#378, screens/guard.ts); guard.ts is over its size limit, so
//   the new markup lives here.
// Covering test: test/duty-limit.test.ts, test/screens-main.test.ts.
import type { ChangeEvent } from 'react';
import { dutyLimitInfo, type LimitInfo } from '../../core/duty/dutyLimit';
import type { Rules } from '../../core/model/dutyRules';
import { html } from '../ui';
import { Select } from '../select';

export { dutyLimitInfo as limitInfo };

/** The tip of the column header. */
export const LIM_TIP = 'Υπηρεσίες από το όριο (στρατιώτες: όριο υπηρεσιών στους Κανόνες ή δικό του· στελέχη: όριο του μήνα). Πάνω από το όριο με κίτρινο';

/** The sort value of the column: how far under (negative) or over (positive) the limit; no limit goes last. */
export const limVal = (lim: LimitInfo | null): number => (lim ? lim.n - Number(lim.limit.split('+')[0]) : -1e9);

/** One cell of the column. */
export const limCell = (lim: LimitInfo | null) => html`<span className=${'num lim' + (lim?.over ? ' is-over' : '')} data-tip=${lim ? (lim.per === 'month' ? 'Υπηρεσίες τον μήνα' : 'Υπηρεσίες συνολικά') + ' από το όριο' + (lim.over ? ': ΠΑΝΩ από το όριο' : '') : undefined}>${lim ? lim.txt : '·'}</span>`;

/** The section «Όριο υπηρεσιών» of the rules dialog: `r` is the draft, `set` changes one key (undefined = default). */
export function LimitRules({ r, set }: { r: Partial<Rules>; set: (k: string, v: unknown) => void }) {
  return html`<section className="rl-grp"><h3>Όριο υπηρεσιών</h3>
      <div className="rl-two">
        <div className="field"><label className="field__label" htmlFor="rdmax">Στρατιώτες: το πολύ (υπηρεσίες)</label><input id="rdmax" type="number" min="1" max="999" className="ui-input" style=${{ maxWidth: '120px' }} placeholder="χωρίς όριο" value=${r.dutyMax ?? ''} onChange=${(e: ChangeEvent<HTMLInputElement>) => set('dutyMax', e.target.value ? Math.max(1, Math.min(999, Math.floor(+e.target.value) || 1)) : undefined)}/></div>
        <div className="field"><label className="field__label" htmlFor="rdper">Μετρά</label>
          <${Select} id="rdper" className="ui-input" disabled=${!r.dutyMax} value=${r.dutyMaxPer === 'month' ? 'month' : 'all'} onChange=${(e: ChangeEvent<HTMLSelectElement>) => set('dutyMaxPer', e.target.value === 'month' ? 'month' : undefined)}><option value="all">Συνολικά</option><option value="month">Τον μήνα</option><//></div>
      </div>
      <span className="note">Όποιος φτάσει το όριο δεν μπαίνει από την αυτόματη συμπλήρωση όσο υπάρχουν άλλοι, ώστε οι υπόλοιποι να τον φτάσουν. Αν δεν υπάρχει άλλος, μπαίνει όποιος είναι λιγότερο πάνω από το όριο, με ειδοποίηση. Με το χέρι ζητά επιβεβαίωση. «Συνολικά» μετρά όσες υπηρεσίες ξέρει η εφαρμογή (όπως «Όλοι οι μήνες» στον Έλεγχο υπηρεσιών, και από Excel)· «Τον μήνα» τον μήνα της μέρας. Δικό του όριο ανά στρατιώτη: στην καρτέλα του › Διόρθωση στοιχείων. Κενό = χωρίς όριο.</span>
    </section>`;
}
