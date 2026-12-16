// Step 3 «Ποιες γραμμές έχει;» of the wizard «Νέα ΗΚΑΙ»: what a row is, the people of each row today, the empty rows.
//
// Purpose: `StepRows` (mockup C16): «Μία γραμμή για κάθε» Βαθμό / Ομάδα βαθμών / Θάλαμο / Λόχο / Ίλη, the list «Γραμμή | Σήμερα»
//   from `rowCounts`, «Βαθμοί χωρίς άτομα: Δείξε τους / Κρύψε τους» and, for «Ομάδα βαθμών», the groups (`RowGroups`).
// Does NOT: count by itself (core/hkai/hkTable.ts) or judge the groups (`stepProblem`).
// Owner layer: renderer/pages/hkai. Why: PC.6d2.
// Covering test: test/pc6d2-new-hk-ui.test.ts.
import { useMemo } from 'react';
import { useStore } from '../../../../shared/model';
import { Button } from '../../../../shared/ui';
import { NEW_BYS, rowCounts, setBy, setHideEmpty } from '../../model/newHk';
import type { NewHk } from '../../model/useNewHk';
import { RowGroups } from './RowGroups';

/** The step. */
export function StepRows({ m }: { m: NewHk }) {
  const { state, today } = useStore();
  const def = m.draft.def;
  const all = useMemo(() => rowCounts(state, def, today), [state, def, today]);
  const empty = all.filter((r) => r.n === 0).length;
  const shown = def.rows.hideEmpty ? all.filter((r) => r.n > 0) : all;
  return (
    <div className="hknew__step">
      <div className="hknew__field" role="group" aria-label="Μία γραμμή για κάθε">
        <span className="hknew__label">Μία γραμμή για κάθε</span>
        <div className="hknew__choices">
          {NEW_BYS.map(([k, l]) => (
            <button
              key={k}
              type="button"
              className="hknew__chip"
              aria-pressed={def.rows.by === k}
              onClick={() => m.edit((d) => setBy(d, k))}
            >
              {l}
            </button>
          ))}
        </div>
      </div>
      {def.rows.by === 'group' && <RowGroups m={m} />}
      <table className="hknew__list" aria-label="Οι γραμμές και οι άνθρωποι σήμερα">
        <thead>
          <tr className="hknew__tr">
            <th className="hknew__th">Γραμμή</th>
            <th className="hknew__th">Σήμερα</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((r) => (
            <tr key={r.label} className="hknew__tr">
              <td className="hknew__td hknew__td--label">{r.label}</td>
              <td className="hknew__td hknew__td--num">{r.n}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="hknew__empty">
        <span>Γραμμές χωρίς άτομα: {empty}</span>
        <Button size="sm" variant="outline" onClick={() => m.edit((d) => setHideEmpty(d, !d.rows.hideEmpty))}>
          {def.rows.hideEmpty ? 'Δείξε τες' : 'Κρύψε τες'}
        </Button>
      </div>
    </div>
  );
}
