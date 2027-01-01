// Έντυπα › form page, step «Ποιοι μπαίνουν» of one table: the sentence that says who goes in, the rows of its kind,
// from where and for which day, the conditions in use as rows with «+ Πρόσθεσε όρο», how many (all, the first, a
// draw), and «Περισσότερες επιλογές». `sub` = a table 2, 3… (no day, no draw). The list of the people is in the
// paper pane (ui/PagePreview.tsx, tab «Ποιοι μπαίνουν»).
// Purpose: `StepPick`.
// Does NOT: decide who is in (model/usePick.ts, core/reports) or keep the choices (model/stepPick.ts).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts; Έντυπα redesign step D (plan
//   `designs/entypa-ux-2026-12-05/sxedio.md` section 4.3) shows only what is in use.
// Covering test: test/reports-pick-step.test.ts, test/rep-page.test.ts, test/eke.test.ts.
import { pickText } from '../../../../../shared/reports';
import { Segmented, Select } from '../../../../shared/ui';
import { pickSay } from '../../model/pickRows';
import { setFrom, useStepPick, type StepPickModel, type StepPickProps } from '../../model/stepPick';
import { addRow, addView, condRows, extraRows } from './PickConds';
import { ownLines } from './PickOwn';
import { kindRows } from './PickKind';
import { groupsPart, howMany, morePart, randomOpts } from './PickParts';

// «Από» / «Στρατιώτες» and «Για ποια μέρα»
function fromRow(k: StepPickModel) {
  const { r, upd, pk, linked, people, views, fromVal, sub } = k;
  return (
    <div className="repick__from">
      {linked ? (
        <div className="field">
          <label className="field__label" htmlFor="p-from">
            Στρατιώτες
          </label>
          <Select
            id="p-from"
            className="ui-select"
            value={pk.view ? 'v:' + pk.view : 'all'}
            onChange={(e) => setFrom(k, e.target.value)}
          >
            <option value="all">Όλοι σε δύναμη</option>
            {views.map((v) => (
              <option key={v.id} value={'v:' + v.id}>
                {'Λίστα: '}
                {v.name}
              </option>
            ))}
          </Select>
        </div>
      ) : people ? (
        <div className="field">
          <label className="field__label" htmlFor="p-from">
            Ξεκινάς από
          </label>
          <Select id="p-from" className="ui-select" value={fromVal} onChange={(e) => setFrom(k, e.target.value)}>
            <option value="all">Όλοι σε δύναμη</option>
            <option value="inactive">Εκτός δύναμης</option>
            {views.map((v) => (
              <option key={v.id} value={'v:' + v.id}>
                {'Λίστα: '}
                {v.name}
              </option>
            ))}
          </Select>
        </div>
      ) : (
        <div className="field">
          <label className="field__label" htmlFor="p-from">
            Ξεκινάς από
          </label>
          <Select id="p-from" className="ui-select" value={fromVal} onChange={(e) => setFrom(k, e.target.value)}>
            <option value="all">Όλα τα στελέχη</option>
            <option value="present">Παρόντα τη μέρα (χωρίς κατάσταση)</option>
          </Select>
        </div>
      )}
      {!sub && (
        <div className="field repick__day">
          <span className="field__label">Για ποια μέρα</span>
          <Segmented
            small={true}
            value={r.day}
            onChange={(day) => upd({ day })}
            items={[
              { value: 'today', label: 'Σήμερα' },
              { value: 'tomorrow', label: 'Αύριο' },
              { value: 'ask', label: 'Ρώτα κάθε φορά' },
            ]}
          />
        </div>
      )}
    </div>
  );
}

// who goes in, in words, and how many now
function sayBox({ r, p, state, sub }: StepPickModel) {
  const text = pickText(r, state);
  return (
    <div className="repick__say">
      <p>{text.charAt(0).toUpperCase() + text.slice(1)}.</p>
      <p className="repick__cnt">
        {pickSay({ kind: r.kind, pick: r.pick, day: r.day, pass: p.pool.length, rows: p.rows.length, sub })}
      </p>
    </div>
  );
}

// the conditions: one group as rows, or the groups (Ή) with the conditions for all of them below
function condsPart(k: StepPickModel) {
  const { multi, people, gs } = k;
  const rows = [...extraRows(k), ...ownLines(k)];
  if (multi)
    return (
      <div className="repick__conds">
        <span className="field__label">
          {'Μόνο όσοι… '}
          <small className="muted">(μπαίνει όποιος περνά μία από τις ομάδες)</small>
        </span>
        {groupsPart(k)}
        {rows.length > 0 && (
          <>
            <span className="field__label rep-gall">Για όλες τις ομάδες</span>
            <div className="repick__box">{rows}</div>
          </>
        )}
      </div>
    );
  const used = people && gs[0] ? gs[0].need.length + gs[0].not.length : 0;
  const add = addRow(k, 0, !used && !rows.length);
  if (!people && !rows.length && !add) return null;
  return (
    <div className="repick__conds">
      <span className="field__label">
        {'Μόνο όσοι… '}
        <small className="muted">(μπαίνει όποιος τα έχει όλα)</small>
      </span>
      <div className="repick__box">
        {people && condRows(k, 0)}
        {rows}
        {add}
      </div>
    </div>
  );
}

/** «Ποιοι μπαίνουν» of one table. `onDraw` = the user chose a draw (the page shows the list of the people). */
export function StepPick(props: StepPickProps & { onDraw?: () => void }) {
  const k = useStepPick(props);
  const { pk, counted, adding } = k;
  if (adding != null) return addView(k, adding);
  return (
    <div className="repick stack">
      {sayBox(k)}
      {kindRows(k)}
      {fromRow(k)}
      {condsPart(k)}
      {counted && howMany(k, props.onDraw)}
      {counted && pk.mode === 'random' && randomOpts(k)}
      {morePart(k)}
    </div>
  );
}
