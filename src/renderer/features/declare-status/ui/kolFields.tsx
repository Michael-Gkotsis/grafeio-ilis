// Step 3 of the declaration: the fields of a ΣΤΕΠ / κωλυόμενος.
// Purpose: `kolFields`, a plain function `whenStep` calls. Does NOT: hold state; it reads `Declare`. A field of a closed
//   function is not drawn and keeps its value in the draft.
// Owner layer: renderer/features/declare-status. Why: split from whenStep.tsx (file size).
// Covering test: test/screens-dialogs-forms.test.ts, test/closed-cards.test.ts.
import type { ChangeEvent } from 'react';
import { KOL_COLS, KOL_NO_COL } from '../../../../shared/domain';
import { OWN_COL_TAG, hkColsOf } from '../../../../shared/ranks';
import { HK } from '../../../../shared/unit';
import { Select } from '../../../shared/ui';
import { tipProps } from '../../../shared/lib/fieldTips';
import { fnShown } from '../../../shared/lib/functions';
import type { Declare } from '../model/useDeclare';

/** The ΗΚΑΙ column of a κωλυόμενος who counts as away. */
function kolColumn(d: Declare) {
  const { cmd, set, state } = d;
  return (
    <div className="field">
      <label className="field__label" htmlFor="dskc" {...tipProps('declare.kolCol')}>
        Στήλη της {HK()} (προαιρετικό)
      </label>
      <Select
        id="dskc"
        className="ui-input"
        value={cmd.hkCol}
        onChange={(e: { target: { value: string } }) => set({ hkCol: e.target.value })}
      >
        <option value={KOL_NO_COL}>Καμία (δεν μπαίνει στην {HK()})</option>
        {KOL_COLS.map(([k, l]) => (
          <option key={k} value={k}>
            {l}
          </option>
        ))}
        {hkColsOf(state.settings.lists)
          .filter((x) => x.grp === 'kol')
          .map((x) => (
            <option key={x.key} value={x.key}>
              {x.name + OWN_COL_TAG}
            </option>
          ))}
      </Select>
    </div>
  );
}

/** The fields of a ΣΤΕΠ / κωλυόμενος declaration. */
export function kolFields(d: Declare) {
  const { cmd, set, isKol, state } = d;
  const hkai = fnShown(state.settings, 'hkai');
  const duty = fnShown(state.settings, 'guard');
  return (
    <>
      {isKol && (
        <>
          <div className="field">
            <label className="field__label" htmlFor="dsn" {...tipProps('declare.kol', state.settings)}>
              {duty ? 'Τι υπηρεσία *' : 'Τι κάνει *'}
            </label>
            <input
              id="dsn"
              className="ui-input"
              data-autofocus
              placeholder={duty ? 'π.χ. Υπηρεσία ΣΤΕΠ' : 'π.χ. ΣΤΕΠ'}
              value={cmd.note}
              onChange={(e: ChangeEvent<HTMLInputElement>) => set({ note: e.target.value })}
            />
            <span className="field__help">Φαίνεται στη Δύναμη, στο Σήμερα και στην καρτέλα του.</span>
          </div>
          <label className="rule">
            <input
              type="checkbox"
              className="ui-check"
              checked={cmd.minus}
              onChange={(e: ChangeEvent<HTMLInputElement>) => set({ minus: e.target.checked })}
            />
            <span>
              <b>Αφαιρείται από τους παρόντες</b>
              <small>
                Μετρά στους κωλυόμενους της Δύναμης{hkai ? ' και, αν διαλέξεις στήλη, της ' + HK() : ''}. Αλλιώς μένει
                παρών, φαίνεται όμως ποιος είναι κωλυόμενος και γιατί.
              </small>
            </span>
          </label>
          {hkai && cmd.minus && kolColumn(d)}
          {fnShown(state.settings, 'outs') && (
            <label className="rule">
              <input
                type="checkbox"
                className="ui-check"
                checked={cmd.noOut}
                onChange={(e: ChangeEvent<HTMLInputElement>) => set({ noOut: e.target.checked })}
              />
              <span>
                <b>Χωρίς έξοδο</b>
                <small>Δεν βγαίνει έξοδο τις μέρες αυτές. Αλλιώς βγαίνει κανονικά.</small>
              </span>
            </label>
          )}
        </>
      )}
    </>
  );
}
