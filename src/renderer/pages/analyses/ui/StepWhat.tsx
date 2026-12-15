// Step 1 «Τι μετράς»: the sources, then the operation (and the number field when it needs one).
//
// Purpose: `StepWhat` changes the source through `pressSource` (what the new source took away is said in a note) and the
//   operation through `withOp` / `withNumField` of edit.ts.
// Does NOT: run the question or know the words of the sources (words.ts).
// Owner layer: renderer/pages/analyses. Covering test: test/analyses-screen.test.ts.
import { useState } from 'react';
import { Select } from '../../../shared/ui';
import { numFieldOf, withNumField, withOp } from '../model/edit';
import { pressSource } from '../model/sourcePress';
import { opChoices, whatChoices } from '../model/steps';
import type { AnalysisModel } from '../model/useAnalysis';
import { numberFields, type OpId } from '../model/words';
import { StepRows } from './StepRows';

/** The step. */
export function StepWhat({ m }: { m: AnalysisModel }) {
  const { q, setQ, all } = m;
  const [note, setNote] = useState<string | null>(null);
  const field = numFieldOf(q.measure);
  const num = numberFields(q.source);
  const pick = (key: string) => {
    const p = pressSource(q, key as typeof q.source, all);
    setNote(p.note);
    setQ(p.q);
  };
  return (
    <>
      <h2 className="an__step-title">1. Τι μετράς</h2>
      <StepRows label="Τι μετράς" rows={whatChoices(q)} onPick={pick} two />
      {note && (
        <p className="an__note" role="status">
          {note}
        </p>
      )}
      <h3 className="an__step-sub">Τι θα υπολογίσω;</h3>
      <StepRows
        label="Πράξη"
        rows={opChoices(q)}
        onPick={(key) => setQ((x) => ({ ...x, measure: withOp(x.measure, key as OpId, x.source) }))}
      >
        {field && num.length > 0 && (
          <Select
            className="ui-select an__field-sel"
            aria-label="Αριθμητικό πεδίο"
            value={field}
            onChange={(e) => setQ((x) => ({ ...x, measure: withNumField(x.measure, e.target.value) }))}
          >
            {num.map((f) => (
              <option key={f.key} value={f.key}>
                {f.label}
              </option>
            ))}
          </Select>
        )}
      </StepRows>
    </>
  );
}
