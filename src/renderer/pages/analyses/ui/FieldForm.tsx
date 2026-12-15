// The left card of «Δικό μου πεδίο»: the name, where it is calculated, the formula, the terms, and how it shows.
//
// Purpose: `FieldForm` puts «Όνομα», «Υπολογίζεται» (Για κάθε άτομο / Για το σύνολο, κάθε μέρα), the formula box with its keys,
//   «Με λόγια» (or the reason the row is not whole yet), the list of terms and `FieldLook` together.
// Does NOT: hold the draft (model/useFieldPage.ts) or run the formula.
// Owner layer: renderer/pages/analyses. Why: mockup s4.
// Covering test: test/analyses-own-field-screen.test.ts.
import { Card, Segmented } from '../../../shared/ui';
import type { FieldPage } from '../model/useFieldPage';
import { FieldItems } from './FieldItems';
import { FieldLook } from './FieldLook';
import { FormulaBox, FormulaKeys } from './FormulaBox';

/** The card. */
export function FieldForm({ f }: { f: FieldPage }) {
  const { draft, set } = f;
  return (
    <Card>
      <div className="an__form">
        <label className="an__form-label" htmlFor="an-field-name">
          Όνομα
        </label>
        <input
          id="an-field-name"
          className="ui-input an__form-name"
          value={draft.name}
          onChange={(e) => set({ name: e.target.value })}
        />
        <span className="an__form-label">Υπολογίζεται</span>
        <Segmented
          label="Υπολογίζεται"
          value={draft.per}
          onChange={(per) => set({ per })}
          items={[
            { value: 'person', label: 'Για κάθε άτομο' },
            { value: 'total', label: 'Για το σύνολο, κάθε μέρα' },
          ]}
        />
      </div>
      <FormulaBox tokens={draft.tokens} />
      <FormulaKeys press={f.press} back={f.back} empty={draft.tokens.length === 0} />
      <p className="an__words" role="status">
        {f.parsed.ok ? (
          <>
            <span>Με λόγια: </span>
            {f.words}
          </>
        ) : (
          f.parsed.reason
        )}
      </p>
      <FieldItems choices={f.choices} search={f.search} setSearch={f.setSearch} press={f.press} />
      <FieldLook draft={draft} set={set} />
    </Card>
  );
}
