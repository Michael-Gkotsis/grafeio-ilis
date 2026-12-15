// The list «Πράξη» of the sentence and of the shelves, with «Δικό μου μέγεθος…» and «Τα μεγέθη μου».
//
// Purpose: `OpSelect` is the list of operations; its last option opens `FormulaDialog`; an own measure shows its words in
//   the list with a small «Άλλαξε…» button; the group «Τα μεγέθη μου» offers the own measures of the kept analyses of the
//   same source (nothing is stored for this).
// Does NOT: show the number field of an operation (the sentence and the shelves do) or run the question.
// Owner layer: renderer/pages/analyses. Why: the sentence and the shelves edit the SAME question, so one list serves both.
// Covering test: test/analyses-formula.test.ts, test/analyses-screen.test.ts.
import { useState } from 'react';
import type { FormulaMeasure } from '../../../../core/analytics/types';
import { useStore } from '../../../shared/model';
import { Select } from '../../../shared/ui';
import { withOp } from '../model/edit';
import { FORMULA_NEW, FORMULA_NOW, minePicks } from '../model/formula';
import type { AnalysisModel } from '../model/useAnalysis';
import { formulaWords, opsFor, type OpId } from '../model/words';
import { FormulaDialog } from './FormulaDialog';

/** The list «Πράξη» for the question of `m`. */
export function OpSelect({ m }: { m: AnalysisModel }) {
  const { q, setQ } = m;
  const { state } = useStore();
  const [open, setOpen] = useState(false);
  const own = q.measure.kind === 'formula' ? q.measure : null;
  const mine = minePicks(state.analyses ?? [], q.source);
  const put = (measure: FormulaMeasure) => setQ((x) => ({ ...x, measure }));
  const pick = (v: string) => {
    if (v === FORMULA_NEW) setOpen(true);
    else if (v.startsWith('mine:')) put(mine[Number(v.slice(5))].measure);
    else setQ((x) => ({ ...x, measure: withOp(x.measure, v as OpId, x.source) }));
  };
  return (
    <>
      <Select
        className="ui-select an__pill"
        aria-label="Πράξη"
        value={own ? FORMULA_NOW : q.measure.kind}
        onChange={(e) => pick(e.target.value)}
      >
        {own && <option value={FORMULA_NOW}>{formulaWords(q.source, own)}</option>}
        {opsFor(q.source).map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
        <option value={FORMULA_NEW}>Δικό μου μέγεθος…</option>
        {mine.length > 0 && (
          <optgroup label="Τα μεγέθη μου">
            {mine.map((o) => (
              <option key={o.value} value={o.value}>
                {o.text}
              </option>
            ))}
          </optgroup>
        )}
      </Select>
      {own && (
        <>
          {' '}
          <button type="button" className="an__add" onClick={() => setOpen(true)}>
            Άλλαξε…
          </button>
        </>
      )}
      {open && (
        <FormulaDialog
          m={m}
          onOk={(f) => {
            put(f);
            setOpen(false);
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
