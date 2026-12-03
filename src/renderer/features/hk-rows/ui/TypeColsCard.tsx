// The «Στήλη ΗΚΑΙ ανά κατάσταση» card: which ΗΚΑΙ column each base status counts in, and the column of the ΣΤΕΠ.
// Purpose: `TypeColsCard` saves `lists.typeCols` (only the statuses the user changed) and `lists.stepCol` at once, with undo.
// Does NOT: count anything (core/people/hkRows.ts `typeHkOf` and core/model/kol.ts `stepColOf` do).
// Owner layer: renderer/features/hk-rows. Why: ported from main (screens/hkcols.ts, #366, 18/11); without a change every
//   status counts where it always did.
// Covering test: test/audit-1811-phase5.test.ts.
import { KOL_COLS, TYPES, kolColsOf, stepColOf, type TypeKey } from '../../../../shared/domain';
import { typeHkChoices, typeHkOf, type UserLists } from '../../../../shared/ranks';
import { HK } from '../../../../shared/unit';
import { useStore } from '../../../shared/model';
import { Card, Select, type ValueEvent } from '../../../shared/ui';

/** The base statuses that have a column to choose, in the order of the card. */
const TYPE_COL_KEYS: TypeKey[] = ['EY', 'PUN', 'NOS', 'LEAVE', 'HON', 'SICK', 'AGN', 'LIP', 'ADK'];

const nameOf = (opts: [string, string][], c: string) => opts.find((x) => x[0] === c)?.[1] || c;

/** One drop-down: the column of a base status; the default is tagged «(προεπιλογή)». */
function typeField(k: TypeKey, lists: UserLists, pickType: (k: TypeKey, col: string) => unknown) {
  const opts = typeHkChoices(k, lists);
  return (
    <div key={k} className="field-row" style={{ alignItems: 'flex-end' }}>
      <div className="field" style={{ flex: '1 1 260px' }}>
        <label className="field__label" htmlFor={'tc-' + k}>
          {k === 'LEAVE' ? 'Κανονική άδεια, ΑΜΔ, ΥΕΘΑ' : TYPES[k].long}
        </label>
        <Select
          id={'tc-' + k}
          className="ui-select"
          value={typeHkOf(k, lists)}
          onChange={(e: ValueEvent) => pickType(k, e.target.value)}
        >
          {opts.map(([c, n]) => (
            <option key={c} value={c}>
              {n}
              {c === TYPES[k].hkai ? ' (προεπιλογή)' : ''}
            </option>
          ))}
        </Select>
      </div>
    </div>
  );
}

/** The card: the ΣΤΕΠ column, then one drop-down per base status. */
export function TypeColsCard() {
  const { state, run } = useStore();
  const lists: UserLists = state.settings.lists || {};
  const set = (patch: Partial<UserLists>, text: string) => {
    const next: UserLists = { ...lists, ...patch };
    if (!next.stepCol) delete next.stepCol;
    if (next.typeCols && !Object.keys(next.typeCols).length) delete next.typeCols;
    return run({ t: 'setSettings', settings: { lists: next }, text: text + ' (' + HK() + ')' }, false);
  };
  const pickType = (k: TypeKey, col: string) => {
    const cur = { ...(lists.typeCols || {}) };
    if (!col || col === TYPES[k].hkai) delete cur[k];
    else cur[k] = col;
    return set(
      { typeCols: cur },
      'στήλη «' + TYPES[k].label + '»: ' + nameOf(typeHkChoices(k, lists), col || TYPES[k].hkai!),
    );
  };
  const stepOpts = kolColsOf(lists);
  return (
    <Card title={'Στήλη ' + HK() + ' ανά κατάσταση'}>
      <p className="note" style={{ marginTop: 0 }}>
        Σε ποια στήλη της {HK()} μετρά κάθε κατάσταση. Αν δεν αλλάξεις τίποτα, μετρά όπως πάντα. Διαλέγεις στήλη από την
        ίδια ομάδα με την προεπιλογή της (κωλυόμενοι ή απόντες), και τις δικές σου στήλες. Οι άδειες δικού σου είδους
        έχουν τη στήλη τους στις Λίστες › Είδη άδειας.
      </p>
      <div className="field-row" style={{ alignItems: 'flex-end' }}>
        <div className="field" style={{ flex: '1 1 260px' }}>
          <label className="field__label" htmlFor="tc-step">
            Στήλη {HK()} για ΣΤΕΠ
          </label>
          <Select
            id="tc-step"
            className="ui-select"
            value={stepColOf(lists, null) || ''}
            onChange={(e: ValueEvent) =>
              set(
                { stepCol: e.target.value || undefined },
                'στήλη για ΣΤΕΠ: ' + (e.target.value ? nameOf(stepOpts, e.target.value) : 'πουθενά'),
              )
            }
          >
            <option value="">Πουθενά</option>
            {stepOpts.map(([k, n]) => (
              <option key={k} value={k}>
                {KOL_COLS.some((x) => x[0] === k) ? n : n + ' (δική σου στήλη)'}
              </option>
            ))}
          </Select>
        </div>
      </div>
      <p className="note" style={{ marginTop: 0 }}>
        «Πουθενά»: ο ΣΤΕΠ είναι κωλυόμενος στη Δύναμη και στο Σήμερα, αλλά δεν μετρά σε στήλη της {HK()}.
      </p>
      {TYPE_COL_KEYS.map((k) => typeField(k, lists, pickType))}
    </Card>
  );
}
