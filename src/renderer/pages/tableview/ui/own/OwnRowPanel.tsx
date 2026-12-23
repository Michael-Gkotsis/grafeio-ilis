// The window that changes an own row (made by an older version), in the place of «Ρύθμιση του πίνακα».
//
// Purpose: `OwnRowPanel` = name, what it computes, from which rows, the trial and the user's own sentence.
// Does NOT: keep the draft (model/useOwnRow.ts).
// Owner layer: renderer/pages/tableview.
// Why: the table stays in view and shows the row as it is made.
// Covering test: test/tableview-own-row-screen.test.ts.
import { OVERLAP_NOTE } from '../../../../../core/tableview';
import { Button } from '../../../../shared/ui';
import { ROW_KINDS, withRowKind } from '../../model/rowDraft';
import { type OwnRowModel, useOwnRow } from '../../model/useOwnRow';
import type { Shown } from '../../model/useTable';
import type { TableviewModel } from '../../model/useTableview';
import { Panel } from '../Panel';
import { FormulaLine } from './FormulaLine';
import { Name, Say } from './OwnPanel';
import { RowPicks } from './RowPicks';
import { Trial } from './Trial';

function Kinds({ own }: { own: OwnRowModel }) {
  return (
    <>
      <h3 className="tv__lbl">Τι υπολογίζει</h3>
      <div className="tv__own-kinds">
        {ROW_KINDS.map((k) => (
          <button
            key={k.id}
            type="button"
            className="tv__own-kind"
            aria-pressed={own.draft.kind === k.id}
            onClick={() => own.set((d) => withRowKind(d, k.id))}
          >
            {k.label}
          </button>
        ))}
      </div>
    </>
  );
}

function What({ own }: { own: OwnRowModel }) {
  if (own.draft.kind !== 'free') return <RowPicks own={own} />;
  const column = own.word === 'στήλη';
  const terms = own.choices.map((c) => ({ ...c, section: '' }));
  return (
    <>
      <FormulaLine
        line={own.draft.line}
        onChange={(line) => own.change({ line })}
        terms={terms}
        texts={terms}
        rows={{
          add: column ? '+ Στήλη…' : '+ Γραμμή…',
          find: column ? 'Βρες στήλη…' : 'Βρες γραμμή…',
          none: column ? 'Καμία στήλη' : 'Καμία γραμμή',
        }}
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

/** Props of `OwnRowPanel`. */
export interface OwnRowPanelProps {
  m: TableviewModel;
  shown: Shown | null;
  id: string;
}

/** The window. */
export function OwnRowPanel({ m, shown, id }: OwnRowPanelProps) {
  const own = useOwnRow(m, shown, id);
  return (
    <Panel
      title={'Δική μου ' + own.word}
      className="tv__panel--setup tv__panel--own"
      onClose={own.cancel}
      back="Ποιους"
      foot={
        <>
          {own.broken && <p className="tv__own-bad">{own.broken}</p>}
          <Button onClick={own.save} disabled={!own.ready} why={own.why}>
            {own.word === 'στήλη' ? 'Αποθήκευση στήλης' : 'Αποθήκευση γραμμής'}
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
      <Trial lines={own.trial} title="Δοκιμή" />
      {own.overlap && <p className="tv__note">{OVERLAP_NOTE}</p>}
      <Say own={own} />
    </Panel>
  );
}
