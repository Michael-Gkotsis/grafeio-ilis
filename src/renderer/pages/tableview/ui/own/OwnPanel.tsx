// The panel «Δικός μου υπολογισμός», in the place of the four questions.
//
// Purpose: `OwnPanel` = the lines (or the line of keys), the name and result, how it shows; folded the rest.
// Does NOT: keep the draft (model/useOwnCol.ts).
// Owner layer: renderer/pages/tableview.
// Why: the table stays in view and shows the calculation as it is made.
// Covering test: test/tableview-own-screen.test.ts.
import { useId } from 'react';
import { MAX_NAME, MAX_SAY } from '../../../../../core/tableview';
import { Button } from '../../../../shared/ui';
import { toKeys } from '../../model/ownDraft';
import { type OwnColModel, useOwnCol } from '../../model/useOwnCol';
import type { Shown } from '../../model/useTable';
import type { TableviewModel } from '../../model/useTableview';
import { Panel } from '../Panel';
import { FormulaLine } from './FormulaLine';
import { Look } from './Look';
import { PaperLines } from './PaperLines';
import { Trial } from './Trial';

export function Name({
  own,
}: {
  own: { draft: { name: string }; nameError: string; change: (next: { name: string }) => void };
}) {
  const id = useId();
  return (
    <>
      <label className="tv__lbl tv__own-lbl" htmlFor={id}>
        Όνομα
      </label>
      <input
        id={id}
        className="ui-input tv__own-name"
        maxLength={MAX_NAME}
        value={own.draft.name}
        aria-invalid={!!own.nameError}
        onChange={(e) => own.change({ name: e.target.value })}
      />
      {own.nameError && (
        <p className="tv__own-bad" role="alert">
          {own.nameError}
        </p>
      )}
    </>
  );
}

/** «=»: the name of the calculation and its number in the first row. */
function Result({ own }: { own: OwnColModel }) {
  return (
    <div className="tv__paper-eq">
      <span aria-hidden="true">=</span>
      <input
        className="ui-input tv__own-name"
        aria-label="Όνομα"
        placeholder="Όνομα"
        maxLength={MAX_NAME}
        value={own.draft.name}
        aria-invalid={!!own.nameError}
        onChange={(e) => own.change({ name: e.target.value })}
      />
      <span className="tv__paper-n tv__paper-n--result">{own.trial[0]?.result ?? ''}</span>
      {own.nameError && (
        <p className="tv__own-bad" role="alert">
          {own.nameError}
        </p>
      )}
    </div>
  );
}

function What({ own }: { own: OwnColModel }) {
  if (own.draft.mode === 'paper') return <PaperLines own={own} />;
  return (
    <>
      <FormulaLine
        line={own.draft.line}
        onChange={(line) => own.change({ line })}
        terms={own.terms}
        texts={own.texts}
        label="Ο τύπος"
        bad={own.error?.at}
      />
      {own.error && (
        <p className="tv__own-bad" role="alert">
          {own.error.error}
        </p>
      )}
    </>
  );
}

export function Say({ own }: { own: { draft: { say: string }; change: (next: { say: string }) => void } }) {
  const id = useId();
  return (
    <>
      <label className="tv__lbl tv__own-lbl" htmlFor={id}>
        Τι σημαίνει, με δικά σου λόγια
      </label>
      <textarea
        id={id}
        className="ui-input tv__own-say"
        rows={2}
        maxLength={MAX_SAY}
        value={own.draft.say}
        onChange={(e) => own.change({ say: e.target.value })}
      />
    </>
  );
}

/** Props of `OwnPanel`. */
export interface OwnPanelProps {
  m: TableviewModel;
  shown: Shown | null;
  id?: string;
  from?: string;
}

/** The panel. */
export function OwnPanel({ m, shown, id, from }: OwnPanelProps) {
  const own = useOwnCol(m, shown, { id, from });
  return (
    <Panel
      title="Δικός μου υπολογισμός"
      className="tv__panel--setup tv__panel--own"
      onClose={own.cancel}
      foot={
        <>
          {(own.room || own.broken) && <p className="tv__own-bad">{own.room || own.broken}</p>}
          <Button onClick={own.save} disabled={!own.ready} why={own.why}>
            Βάλ' το στον πίνακα
          </Button>
          <Button variant="outline" onClick={own.cancel}>
            Άκυρο
          </Button>
        </>
      }
    >
      <What own={own} />
      <Result own={own} />
      <Look own={own}>
        <Trial lines={own.trial} />
        <Say own={own} />
      </Look>
      {own.draft.mode === 'paper' && (
        <button type="button" className="tv__link tv__paper-more" onClick={() => own.set(toKeys)}>
          Πιο σύνθετος τύπος…
        </button>
      )}
    </Panel>
  );
}
