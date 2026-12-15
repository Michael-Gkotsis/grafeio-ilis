// The window «Δικό μου μέγεθος»: two parts and an operation, built from choices (no typing of a formula).
//
// Purpose: `FormulaDialog` edits a draft of an own measure: «Πρώτο», «Πράξη» (÷ σε ποσοστό %, ÷, −, +), «Δεύτερο» and an
//   optional «Όνομα» (the placeholder is the words of the formula). «Εντάξει» gives the measure to the caller; «Άκυρο»
//   gives nothing, so the old measure stays.
// Does NOT: change the question itself (the caller does) or check the measure (the engine does; the window only closes
//   «Εντάξει» when a number operation has no number field).
// Owner layer: renderer/pages/analyses. Covering test: test/analyses-formula.test.ts.
import { useState } from 'react';
import { LABEL_MAX } from '../../../../core/analytics/formula';
import type { Filter, FormulaMeasure } from '../../../../core/analytics/types';
import { Button, Dialog, Select, Why } from '../../../shared/ui';
import {
  draftOf,
  draftWords,
  FORMULA_OPS_WORDS,
  formulaProblem,
  measureOf,
  type FormulaDraft,
  type PartDraft,
} from '../model/formula';
import type { AnalysisModel } from '../model/useAnalysis';
import { FilterDialog } from './FilterDialog';
import { FormulaPart } from './FormulaPart';

type Side = 'a' | 'b';

/** The window; it starts from the measure of the question when that is an own measure. */
export function FormulaDialog({
  m,
  onOk,
  onClose,
}: {
  m: AnalysisModel;
  onOk: (f: FormulaMeasure) => void;
  onClose: () => void;
}) {
  const src = m.q.source;
  const [d, setD] = useState<FormulaDraft>(() => draftOf(m.q.measure));
  const [adding, setAdding] = useState<Side | null>(null);
  const problem = formulaProblem(d, src);
  const setPart = (side: Side) => (p: PartDraft) => setD((x) => ({ ...x, [side]: p }));
  // a second filter on the same field replaces the first, like in the sentence
  const addFilter = (side: Side, f: Filter) =>
    setD((x) => ({ ...x, [side]: { ...x[side], only: [...x[side].only.filter((o) => o.field !== f.field), f] } }));
  return (
    <Dialog
      title="Δικό μου μέγεθος"
      onClose={onClose}
      footer={
        <>
          <Why text={problem} />
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button disabled={!!problem} why={problem ?? undefined} onClick={() => onOk(measureOf(d))}>
            Εντάξει
          </Button>
        </>
      }
    >
      <div className="anf">
        <FormulaPart title="Πρώτο" src={src} part={d.a} onChange={setPart('a')} onAdd={() => setAdding('a')} />
        <section className="anf__part" aria-label="Πράξη">
          <b className="anf__title">Πράξη</b>
          <Select
            className="ui-select an__pill"
            aria-label="Πράξη ανάμεσα"
            value={d.op}
            onChange={(e) => setD((x) => ({ ...x, op: e.target.value as FormulaDraft['op'] }))}
          >
            {FORMULA_OPS_WORDS.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </Select>
        </section>
        <FormulaPart title="Δεύτερο" src={src} part={d.b} onChange={setPart('b')} onAdd={() => setAdding('b')} />
        <label className="anf__name">
          <b className="anf__title">Όνομα</b>
          <input
            className="ui-input"
            aria-label="Όνομα του μεγέθους"
            maxLength={LABEL_MAX}
            placeholder={draftWords(d, src)}
            value={d.label}
            onChange={(e) => setD((x) => ({ ...x, label: e.target.value }))}
          />
        </label>
      </div>
      {adding && <FilterDialog m={m} onClose={() => setAdding(null)} onPick={(f) => addFilter(adding, f)} />}
    </Dialog>
  );
}
