// The limit of duties in the «Υπηρεσίες» screen: the cell of the «Όριο» column and the section of the rules dialog.
// Purpose: `limCell` (one cell of the duty check) and `LimitRules` (the section «Όριο υπηρεσιών» of «Κανόνες»).
// Does NOT: count or judge (core/duty/dutyLimit.ts) or save the rules (the dialog does).
// Owner layer: renderer/pages/guard. Why: moved from screens/guardLimit.ts (port of main #378) with the screen (Phase 6);
//   same markup and text.
// Covering test: test/duty-limit.test.ts, test/screens-main.test.ts.
import type { ChangeEvent } from 'react';
import type { Rules } from '../../../../core/model/dutyRules';
import { Select, type ValueEvent } from '../../../shared/ui';
import type { LimitInfo } from '../model/limit';

/** One cell of the column. */
export const limCell = (lim: LimitInfo | null) => (
  <span
    className={'num lim' + (lim?.over ? ' is-over' : '')}
    data-tip={
      lim
        ? (lim.per === 'month' ? 'Υπηρεσίες τον μήνα' : 'Υπηρεσίες συνολικά') +
          ' από το όριο' +
          (lim.over ? ': ΠΑΝΩ από το όριο' : '')
        : undefined
    }
  >
    {lim ? lim.txt : '·'}
  </span>
);

/** Props of {@link LimitRules}: `r` is the draft, `set` changes one key (undefined = default). */
export interface LimitRulesProps {
  r: Partial<Rules>;
  set: (k: string, v: unknown) => void;
}

/** The section «Όριο υπηρεσιών» of the rules dialog. */
export function LimitRules({ r, set }: LimitRulesProps) {
  return (
    <section className="rl-grp">
      <h3>Όριο υπηρεσιών</h3>
      <div className="rl-two">
        <div className="field">
          <label className="field__label" htmlFor="rdmax">
            Στρατιώτες: το πολύ (υπηρεσίες)
          </label>
          <input
            id="rdmax"
            type="number"
            min="1"
            max="999"
            className="ui-input"
            style={{ maxWidth: '120px' }}
            placeholder="χωρίς όριο"
            value={r.dutyMax ?? ''}
            onChange={(e: ChangeEvent<HTMLInputElement>) =>
              set('dutyMax', e.target.value ? Math.max(1, Math.min(999, Math.floor(+e.target.value) || 1)) : undefined)
            }
          />
        </div>
        <div className="field">
          <label className="field__label" htmlFor="rdper">
            Μετρά
          </label>
          <Select
            id="rdper"
            className="ui-input"
            disabled={!r.dutyMax}
            value={r.dutyMaxPer === 'month' ? 'month' : 'all'}
            onChange={(e: ValueEvent) => set('dutyMaxPer', e.target.value === 'month' ? 'month' : undefined)}
          >
            <option value="all">Συνολικά</option>
            <option value="month">Τον μήνα</option>
          </Select>
        </div>
      </div>
      <span className="note">
        Όποιος φτάσει το όριο δεν μπαίνει από την αυτόματη συμπλήρωση όσο υπάρχουν άλλοι, ώστε οι υπόλοιποι να τον
        φτάσουν. Αν δεν υπάρχει άλλος, μπαίνει όποιος είναι λιγότερο πάνω από το όριο, με ειδοποίηση. Με το χέρι ζητά
        επιβεβαίωση. «Συνολικά» μετρά όσες υπηρεσίες ξέρει η εφαρμογή (όπως «Όλοι οι μήνες» στον Έλεγχο υπηρεσιών, και
        από Excel)· «Τον μήνα» τον μήνα της μέρας. Δικό του όριο ανά στρατιώτη: στην καρτέλα του › Διόρθωση στοιχείων.
        Κενό = χωρίς όριο.
      </span>
    </section>
  );
}
