// Έντυπα › form page: the tables of a form as buttons (Michael, 22/10): «1 · Στρατιώτες», «2 · Καταστάσεις»…, the
// tables with numbers «Αριθμοί 1»…, «+ Πίνακας» and «+ Πίνακας με αριθμούς» (step 3); and the tabs of step 4 when the form has 2+
// tables («1 · Στρατιώτες 57»; each table has its own filters).
// Purpose: `TableTabs`, `PickTabs`.
// Does NOT: add or delete a table (the callbacks do).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts; htm became TSX with the same markup.
// Covering test: test/rep-page.test.ts, test/reports-tables.test.ts.
import type { RepTable, Report } from '../../../../shared/reports';
import type { ValueTable } from '../../../../shared/values';
import { Button, Icon } from '../../../shared/ui';
import { kindLbl } from '../model/text';

/** Props of `TableTabs`. With no `onAdd` the buttons only choose a table (and nothing shows for a one-table form). */
export interface TableTabsProps {
  r: Report;
  /** The title of the first table of a form the app makes. */
  t1?: string;
  ti: number;
  setTi: (i: number) => void;
  onAdd?: () => void;
  addTip?: string;
  vals?: ValueTable[];
  /** The open value table (-1 = none). */
  vi?: number;
  setVi?: (i: number) => void;
  onAddVal?: () => void;
  onDel?: (id: string) => void;
  onDelVal?: (i: number) => void;
}

/** The row «Πίνακες» of the form. */
export function TableTabs({
  r,
  t1,
  ti,
  setTi,
  onAdd,
  addTip,
  vals,
  vi = -1,
  setVi,
  onAddVal,
  onDel,
  onDelVal,
}: TableTabsProps) {
  const more: RepTable[] = r.more || [];
  const vs: ValueTable[] = onAddVal ? vals || [] : [];
  if (!more.length && !onAdd) return null;
  const pick = (i: number) => {
    setTi(i);
    setVi?.(-1);
  };
  return (
    // biome-ignore lint/a11y/useSemanticElements: frozen DOM, the same markup and keys as before the move
    <div className="rep-tables" role="group" aria-label="Πίνακες του εντύπου">
      <span className="field__label">Πίνακες</span>
      <button type="button" className="ui-chip ui-chip--sm" aria-pressed={ti === 0 && vi < 0} onClick={() => pick(0)}>
        {'1 · '}
        {t1?.trim() ? t1.trim().slice(0, 18) : kindLbl(r.kind)}
      </button>
      {more.map((t, i) => (
        <span key={t.id} className="rep-chipx">
          <button
            type="button"
            className="ui-chip ui-chip--sm"
            aria-pressed={ti === i + 1 && vi < 0}
            onClick={() => pick(i + 1)}
          >
            {i + 2}
            {' · '}
            {t.title ? t.title.slice(0, 18) : kindLbl(t.kind)}
          </button>
          {onAdd && onDel && (
            <button
              type="button"
              className="rep-chipx__x"
              aria-label={'Σβήσε τον πίνακα ' + (i + 2)}
              data-tip={'Σβήσε τον πίνακα ' + (i + 2)}
              onClick={() => onDel(t.id)}
            >
              {Icon.x}
            </button>
          )}
        </span>
      ))}
      {onAdd && (
        <Button
          size="sm"
          variant="outline"
          disabled={more.length >= 5}
          why="Ως 6 πίνακες"
          data-tip={addTip}
          onClick={onAdd}
        >
          + Πίνακας
        </Button>
      )}
      {vs.map((v, i) => (
        <span key={v.id} className="rep-chipx ui-chip--gap">
          <button
            type="button"
            className="ui-chip ui-chip--sm"
            aria-pressed={vi === i}
            data-tip="Πίνακας με αριθμούς: κείμενο και αριθμός ανά γραμμή, στο τέλος του εντύπου"
            onClick={() => setVi?.(i)}
          >
            {'Αριθμοί '}
            {i + 1}
            {v.title ? ' · ' + v.title.slice(0, 14) : ''}
          </button>
          {onDelVal && (
            <button
              type="button"
              className="rep-chipx__x"
              aria-label="Σβήσε τον πίνακα με αριθμούς"
              data-tip="Σβήσε τον πίνακα με αριθμούς"
              onClick={() => onDelVal(i)}
            >
              {Icon.x}
            </button>
          )}
        </span>
      ))}
      {onAddVal && (
        <Button
          size="sm"
          variant="outline"
          disabled={vs.length >= 4}
          why="Ως 4 πίνακες με αριθμούς"
          data-tip="Πίνακας με γραμμές όπως «Παρόντες» ή «Ενεργές άδειες = ΚΑ + Τιμητικές + ΔΝ», με αριθμούς από την εφαρμογή. Μπαίνει στο τέλος του εντύπου, πριν τις υπογραφές."
          onClick={onAddVal}
        >
          + Πίνακας με αριθμούς
        </Button>
      )}
    </div>
  );
}

/** Props of `PickTabs`: the name and the number of rows of each table, and the chosen one. */
export interface PickTabsProps {
  tabs: { name: string; cnt: number }[];
  ti: number;
  setTi: (i: number) => void;
}

/** Step 4 with 2+ tables: one tab per table; the chosen tab joins the panel below it (`.rep-ppanel`). */
export function PickTabs({ tabs, ti, setTi }: PickTabsProps) {
  return (
    <div className="rep-ptabs">
      <span className="field__label">Ποιοι μπαίνουν σε κάθε πίνακα · κάθε πίνακας έχει δικούς του όρους</span>
      <div className="rep-ptabs__l" role="tablist" aria-label="Πίνακες του εντύπου">
        {tabs.map((t, i) => (
          <button
            // biome-ignore lint/suspicious/noArrayIndexKey: frozen DOM, the same markup and keys as before the move
            key={i}
            type="button"
            role="tab"
            aria-selected={ti === i}
            className="rep-ptab"
            onClick={() => setTi(i)}
          >
            <span className="rep-ptab__n">
              {i + 1}
              {' · '}
              {t.name}
            </span>
            <span className="rep-ptab__c">{t.cnt}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
