// Έντυπα › form page, «Στήλες»: «Για ποιες μέρες» of a column that counts over days.
//
// Purpose: `ColPeriod`.
// Does NOT: count (core/reports/recResolve.ts reads `ColOpts.per`). A table of records has the days of its table
//   (ui/steps/StepRec.tsx), not of each column.
// Owner layer: renderer/pages/reports. Why: the words are those of the choice of a table of «Αναλύσεις» on a form.
// Covering test: test/rec-cols.test.ts.
import type { ColOpts } from '../../../../../core/model/reportTypes';
import { paperChoices, periodKey, periodOfKey } from '../../../../../core/tableview/paperPeriod';
import { useStore } from '../../../../shared/model';
import { Select } from '../../../../shared/ui';

/** Props of `ColPeriod`: the options of the column `n` (from 1) and the way to change them. */
export interface ColPeriodProps {
  n: number;
  o?: ColOpts;
  set: (o: ColOpts | undefined) => void;
}

/** The choice of days; «the month of the paper» is stored as nothing. */
export function ColPeriod({ n, o, set }: ColPeriodProps) {
  const { state } = useStore();
  const per = o?.per ?? { k: 'month' as const };
  const pick = (key: string) => {
    const next = periodOfKey(key, per);
    if (!next) return;
    const { per: _per, ...rest } = o ?? {};
    const out = next.k === 'month' ? rest : { ...rest, per: next };
    set(Object.keys(out).length ? out : undefined);
  };
  return (
    <div className="repcols__f repcols__f--all">
      <span className="field__label">Για ποιες μέρες</span>
      <Select
        className="ui-select"
        aria-label={'Μέρες στήλης ' + n}
        value={periodKey(per)}
        onChange={(e) => pick(e.target.value)}
      >
        {paperChoices(per, !!state.settings.essos?.from).map((x) => (
          <option key={x.value} value={x.value}>
            {x.label}
          </option>
        ))}
      </Select>
    </div>
  );
}
