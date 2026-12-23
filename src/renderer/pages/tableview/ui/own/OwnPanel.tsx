// The window «Δική μου στήλη», in the place of «Ρύθμιση του πίνακα».
//
// Purpose: `OwnPanel` = name, what it computes, how it shows, the trial and the user's own sentence.
// Does NOT: keep the draft (model/useOwnCol.ts).
// Owner layer: renderer/pages/tableview.
// Why: the table stays in view and shows the column as it is made.
// Covering test: test/tableview-own-screen.test.ts.
import { useId } from 'react';
import { MAX_NAME, MAX_SAY } from '../../../../../core/tableview';
import { Button } from '../../../../shared/ui';
import { KINDS, withKind } from '../../model/ownDraft';
import { type OwnColModel, useOwnCol } from '../../model/useOwnCol';
import type { Shown } from '../../model/useTable';
import type { TableviewModel } from '../../model/useTableview';
import { Panel } from '../Panel';
import { FormulaLine } from './FormulaLine';
import { Look } from './Look';
import { Picks } from './Picks';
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

function Kinds({ own }: { own: OwnColModel }) {
  return (
    <>
      <h3 className="tv__lbl">Τι υπολογίζει</h3>
      <div className="tv__own-kinds">
        {KINDS.map((k) => (
          <button
            key={k.id}
            type="button"
            className="tv__own-kind"
            aria-pressed={own.draft.kind === k.id}
            onClick={() => own.set((d) => withKind(d, k.id))}
          >
            {k.label}
          </button>
        ))}
      </div>
    </>
  );
}

function What({ own }: { own: OwnColModel }) {
  if (own.draft.kind !== 'free') return <Picks own={own} />;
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

/** The window. */
export function OwnPanel({ m, shown, id, from }: OwnPanelProps) {
  const own = useOwnCol(m, shown, { id, from });
  return (
    <Panel
      title="Δική μου στήλη"
      className="tv__panel--setup tv__panel--own"
      onClose={own.cancel}
      back="Στήλες"
      foot={
        <>
          {(own.room || own.broken) && <p className="tv__own-bad">{own.room || own.broken}</p>}
          <Button onClick={own.save} disabled={!own.ready} why={own.why}>
            Αποθήκευση στήλης
          </Button>
          <Button variant="outline" onClick={own.cancel}>
            Άκυρο
          </Button>
        </>
      }
    >
      <Name own={own} />
      <Kinds own={own} />
      <What own={own} />
      <Look own={own} />
      <Trial lines={own.trial} />
      <Say own={own} />
    </Panel>
  );
}
