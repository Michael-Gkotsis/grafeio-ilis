// Έντυπα › value tables: «Στιγμή μέτρησης», the moment the counts of every value table of the form are taken.
// No choice = as the Δύναμη of the day.
// Purpose: `AtPick`.
// Does NOT: decide who is out or present at that moment (core/reports/valueAt.ts).
// Owner layer: renderer/pages/reports. Why: moved from screens/valueEditor.ts; htm became TSX with the same markup.
// Covering test: test/values.test.ts, test/rep-page.test.ts.
import { useState } from 'react';
import { normTime } from '../../../../../shared/hours';
import { hkMin, outMinOn } from '../../../../../shared/rules';
import { HK } from '../../../../../shared/unit';
import { AT_CUSTOM, hhmm, type VAt } from '../../../../../shared/values';
import { fnShown } from '../../../../shared/lib/functions';
import { useStore } from '../../../../shared/model';
import { Select, TimeField } from '../../../../shared/ui';

/** Props of `AtPick`: the saved moment (nothing, 'hkai', 'out', 'now' or HH:MM) and the way to change it. */
export interface AtPickProps {
  at: VAt;
  set: (at: VAt) => void;
}

/** The list «Στιγμή μέτρησης» and, for «Συγκεκριμένη ώρα…», the time field. */
export function AtPick({ at, set }: AtPickProps) {
  const { state, today } = useStore();
  const hkai = fnShown(state.settings, 'hkai');
  const outs = fnShown(state.settings, 'outs');
  const v = at == null ? '' : AT_CUSTOM.test(at) ? '#c' : at;
  const [txt, setTxt] = useState(at && AT_CUSTOM.test(at) ? at : ''); // the time as typed (valid only as HH:MM)
  return (
    <div className="rep-opts repvals__at">
      <label className="field__label" htmlFor="vt-at">
        Στιγμή μέτρησης
      </label>
      <Select
        id="vt-at"
        className="ui-select"
        value={v}
        onChange={(e) => {
          const x = e.target.value;
          if (x === '#c') setTxt(hhmm(hkMin(state.rules)));
          set(x === '' ? undefined : x === '#c' ? hhmm(hkMin(state.rules)) : x);
        }}
      >
        <option value="">Όπως η Δύναμη της μέρας</option>
        {(hkai || v === 'hkai') && (
          <option value="hkai">
            {'Ώρα '}
            {hkai ? HK() : ''}
            {hkai ? ' (' : '('}
            {hhmm(hkMin(state.rules))})
          </option>
        )}
        {(outs || v === 'out') && (
          <option value="out">
            {'Ώρα εξόδου της μέρας (σήμερα '}
            {hhmm(outMinOn(state, today))})
          </option>
        )}
        <option value="now">Τώρα (την ώρα που βγαίνει)</option>
        <option value="#c">Συγκεκριμένη ώρα…</option>
      </Select>
      {v === '#c' && (
        <TimeField
          id="vt-time"
          label="Ώρα"
          value={txt}
          onChange={(x) => {
            setTxt(x);
            const n = normTime(x);
            if (n && AT_CUSTOM.test(n)) set(n);
          }}
        />
      )}
      <span className="field__help">
        {'Ισχύει για όλους τους πίνακες με αριθμούς του εντύπου· καθορίζει ποιος είναι ' +
          (outs ? 'εξοδούχος, ΔΝ ή ' : '') +
          'παρών εκείνη την ώρα.'}
      </span>
    </div>
  );
}
