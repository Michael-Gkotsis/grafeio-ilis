// Step 1 «Τι μετράς»: the ready sources, the user's own fields, then the operation (and the number field when it needs one).
//
// Purpose: `StepWhat` changes the source through `pressSource` (what the new source took away is said in a note) and the
//   operation through `withOp` / `withNumField` of edit.ts. Under «ΔΙΚΑ ΜΟΥ» an own field (`ownRows`) becomes the measure
//   (`applyOwnPick`) and «+ Υπολόγισε κάτι νέο…» opens the page «Δικό μου πεδίο». With an own field picked the operation list
//   is replaced by a line with «Άλλαξε το πεδίο».
// Does NOT: run the question or know the words of the sources (words.ts).
// Owner layer: renderer/pages/analyses. Covering tests: test/analyses-screen.test.ts, test/analyses-own-field-screen.test.ts.
import { useState } from 'react';
import { Button, Select } from '../../../shared/ui';
import { useStore, Writable } from '../../../shared/model';
import { numFieldOf, withNumField, withOp } from '../model/edit';
import { applyOwnPick, fieldsOf, isOwnPick, OWN_ROW, ownRows, pickedField } from '../model/fieldPick';
import { pressSource } from '../model/sourcePress';
import { opChoices, whatChoices } from '../model/steps';
import type { AnalysisModel } from '../model/useAnalysis';
import { numberFields, type OpId } from '../model/words';
import { StepRows } from './StepRows';

/** The rows of the user's own fields and the way to a new one. */
function OwnPart({ m }: { m: AnalysisModel }) {
  const { state } = useStore();
  const fields = fieldsOf(state.anaDefs ?? []);
  const pick = (key: string) => {
    const d = fields.find((f) => OWN_ROW + f.id === key);
    if (d) m.setQ(applyOwnPick(m.q, d));
  };
  return (
    <>
      <h3 className="an__step-sub">Δικά μου</h3>
      <StepRows label="Δικά μου πεδία" rows={ownRows(fields, m.q)} onPick={pick}>
        <Writable>
          <button type="button" className="an__opt an__opt--new" onClick={() => m.toField(null)}>
            <span className="an__opt-text">+ Υπολόγισε κάτι νέο… (+ − × ÷ %)</span>
            <small className="an__opt-note">ανοίγει το «Δικό μου πεδίο»</small>
          </button>
        </Writable>
      </StepRows>
    </>
  );
}

/** The step. */
export function StepWhat({ m }: { m: AnalysisModel }) {
  const { q, setQ, all } = m;
  const [note, setNote] = useState<string | null>(null);
  const field = numFieldOf(q.measure);
  const num = numberFields(q.source);
  const own = isOwnPick(q);
  const { state } = useStore();
  const mine = pickedField(fieldsOf(state.anaDefs ?? []), q);
  const pick = (key: string) => {
    // a ready source after an own field starts a plain count: the own measure belongs to its own sources
    if (own) {
      setNote(null);
      return setQ({ source: key as typeof q.source, range: q.range, measure: { kind: 'count' } });
    }
    const p = pressSource(q, key as typeof q.source, all);
    setNote(p.note);
    setQ(p.q);
  };
  return (
    <>
      <h2 className="an__step-title">1. Τι μετράς</h2>
      <h3 className="an__step-sub">Έτοιμα</h3>
      <StepRows label="Τι μετράς" rows={whatChoices(q)} onPick={pick} two />
      {note && (
        <p className="an__note" role="status">
          {note}
        </p>
      )}
      <OwnPart m={m} />
      {own ? (
        <p className="an__note">
          Μετράς δικό σου πεδίο.{' '}
          {mine && (
            <Button variant="outline" size="sm" onClick={() => m.toField(mine.id)}>
              Άλλαξε το πεδίο
            </Button>
          )}
        </p>
      ) : (
        <>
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
      )}
    </>
  );
}
