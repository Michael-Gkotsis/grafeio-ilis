// «Γραμμές του εντύπου» of the screen «Χάρτης…»: copy rows of the form, delete rows, undo of the last row change.
//
// Purpose: `RowsBox` (under «Τι γράφει εδώ η εφαρμογή;») offers «Αντίγραψε» and «Σβήσε» for the rows of the selected
//   cells and, when rows wait as a copy, «Βάλ' το κάτω από τη γραμμή…»; `RowsNote` (the panel with no selection) says how
//   many rows left and entered so far, with «Αναίρεση» of the last change and «Αποθήκευση αντιγράφου ως…» (step 4b,
//   GrowBox.tsx).
// Does NOT: change the form or the draft: it calls the actions it gets (model/useRows.ts asks main for the new picture).
// Owner layer: renderer/features/cell-map.
// Why: ported from main (#588, src/renderer/screens/cellMapRows.ts). A unit adds a duty or a state list by a copy of rows
//   that look like it, and takes out a duty it does not have; the changes are made on the file the app writes, never on
//   the unit's file, and the texts say so.
// Covering test: test/cell-map-rows.test.ts (render and the dialog flow in jsdom).
import { useState } from 'react';
import { MAX_GROW, MAX_OP_ROWS, MAX_OPS, type RowOp } from '../../../../core/excel-in/cellMap';
import { rowsText, selRows, type AheadSvc } from '../../../../core/excel-in/cellMapEdit';
import { Alert, Button, Select, type ValueEvent } from '../../../shared/ui';
import { opsText, type RowsProps } from '../model/rows';
import { CopyBtn } from './GrowBox';
import { RowsAsk } from './RowsAsk';

const BUSY = 'Αλλάζει το έντυπο…';

/** Why the row buttons are closed for a selection of `n` rows; empty = open. */
function whyFull(rows: RowsProps, n: number): string {
  if (rows.ops.length >= MAX_OPS) return 'Το έντυπο έχει ήδη ' + MAX_OPS + ' αλλαγές γραμμών';
  return n > MAX_OP_ROWS ? 'Ως ' + MAX_OP_ROWS + ' γραμμές τη φορά' : '';
}

/**
 * The copy of a «new service» (services form): how many times, and for which service. The copy then has `times` (always,
 * so its texts must be answered) and `svc`; the Εξοδούχοι file keeps the plain copy.
 */
function copyOp(rows: RowsProps, clip: { r: number; n: number }, to: number, outs?: boolean): RowOp {
  if (outs || !rows.onTimes) return { t: 'copy', r: clip.r, n: clip.n, to };
  return { t: 'copy', r: clip.r, n: clip.n, to, times: rows.times || 1, ...(rows.svc ? { svc: rows.svc } : {}) };
}

/** «Πόσες φορές» and «Για την υπηρεσία» of the copy action. */
function CopyFields({ rows }: { rows: RowsProps }) {
  return (
    <span className="cmap__copyfields">
      <label className="field__label" htmlFor="cm-times">
        Πόσες φορές
      </label>
      <input
        id="cm-times"
        className="ui-input cmap__times"
        type="number"
        min={1}
        max={MAX_GROW}
        value={rows.times || 1}
        onChange={(e) => rows.onTimes?.(Number(e.target.value))}
      />
      <label className="field__label" htmlFor="cm-svc">
        Για την υπηρεσία
      </label>
      <Select
        id="cm-svc"
        className="ui-input"
        value={rows.svc || ''}
        onChange={(e: ValueEvent) => rows.onSvc?.(e.target.value)}
      >
        <option value="">Καμία (θα απαντήσω εγώ)</option>
        {(rows.svcs || []).map((svc) => (
          <option key={svc.value} value={svc.value}>
            {svc.label}
          </option>
        ))}
      </Select>
    </span>
  );
}

/** The copy that waits: where it goes («below row `to`») or «Άκυρο». It never goes between the rows it copies. */
function ClipBar({ rows, to, full, outs }: { rows: RowsProps; to: number; full: string; outs?: boolean }) {
  const clip = rows.clip;
  if (!clip) return null;
  const inside = to >= clip.r && to < clip.r + clip.n - 1;
  const op = copyOp(rows, clip, to, outs);
  const many = op.t === 'copy' && op.n * (op.times || 1) > MAX_OP_ROWS ? 'Ως ' + MAX_OP_ROWS + ' γραμμές τη φορά' : '';
  return (
    <Alert tone="warn">
      <span>
        Αντίγραφο: {rowsText(clip, 'η γραμμή ', 'οι γραμμές ')}. Πάτα ένα κελί στη γραμμή κάτω από την οποία θα μπει.
      </span>
      {!outs && rows.onTimes && <CopyFields rows={rows} />}
      <Button
        size="sm"
        disabled={rows.busy || inside || !!full || !!many}
        why={
          inside ? 'Το αντίγραφο δεν μπαίνει ανάμεσα στις γραμμές του' : full || many || (rows.busy ? BUSY : undefined)
        }
        onClick={() => rows.onOp(op)}
      >
        Βάλ' το κάτω από τη γραμμή {to}
      </Button>
      <Button size="sm" variant="ghost" onClick={() => rows.onClip(null)}>
        Άκυρο
      </Button>
    </Alert>
  );
}

const HELP_SVC =
  'Νέα υπηρεσία ή νέα λίστα: αντίγραψε τις γραμμές μιας που μοιάζει και βάλε το αντίγραφο όπου θέλεις. Υπηρεσία που δεν έχεις: σβήσε τις γραμμές της.';
const HELP_OUTS =
  'Νέα λίστα: αντίγραψε τις γραμμές μιας που μοιάζει και βάλε το αντίγραφο όπου θέλεις. Λίστα που δεν έχεις: σβήσε τις γραμμές της.';

/**
 * The row actions for the rows of the selected cells `refs`. Nothing when no cell is selected.
 * @param outs the Εξοδούχοι file (it has no services: another help text)
 */
export function RowsBox({ refs, rows, outs }: { refs: string[]; rows: RowsProps; outs?: boolean }) {
  // the question before a delete: which rows it is for, and the services that still have seats there
  const [ask, setAsk] = useState<{ r: number; n: number; list: AheadSvc[] } | null>(null);
  const cur = selRows(refs);
  if (!cur) return null;
  const del = (): void => {
    setAsk(null);
    rows.onOp({ t: 'del', r: cur.r, n: cur.n });
  };
  const askFirst = (): void => {
    const list = rows.ahead?.(cur) || [];
    if (list.length) setAsk({ ...cur, list });
    else del();
  };
  const asked = ask && ask.r === cur.r && ask.n === cur.n ? ask : null;
  const full = whyFull(rows, cur.n);
  const why = full || (rows.busy ? BUSY : undefined);
  return (
    <div className="cmap__rows">
      <h3 className="cmap__h">Γραμμές του εντύπου</h3>
      <p className="tm__help">
        {outs ? HELP_OUTS : HELP_SVC} Αλλάζει μόνο το αρχείο που βγάζει η εφαρμογή, όχι το δικό σου.
      </p>
      <div className="cmap__acts">
        <Button size="sm" variant="outline" disabled={rows.busy || !!full} why={why} onClick={() => rows.onClip(cur)}>
          Αντίγραψε {rowsText(cur)}
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={rows.busy || !!full}
          why={why}
          onClick={askFirst}
        >
          Σβήσε {rowsText(cur)}
        </Button>
      </div>
      {asked && (
        <RowsAsk
          list={asked.list}
          busy={rows.busy}
          onHide={(svc) => {
            setAsk(null);
            rows.onOp({ t: 'hide', r: cur.r, n: cur.n, svc: svc.value });
          }}
          onDelete={del}
          onCancel={() => setAsk(null)}
        />
      )}
      <ClipBar rows={rows} to={cur.r + cur.n - 1} full={full} outs={outs} />
      {rows.busy && (
        <span className="realpv__busy" role="status">
          {BUSY}
        </span>
      )}
    </div>
  );
}

/** How many rows left and entered so far, with the undo of the last row change. Nothing when the rows are as in the file. */
export function RowsNote({ rows }: { rows: RowsProps }) {
  if (!rows.ops.length) return null;
  return (
    <div className="cmap__rows">
      <h3 className="cmap__h">Γραμμές του εντύπου</h3>
      <p className="cmap__rowsum">
        Στο αρχείο που βγάζει η εφαρμογή {opsText(rows.ops)}. Το δικό σου αρχείο δεν αλλάζει.
      </p>
      <div className="cmap__acts">
        <Button
          size="sm"
          variant="outline"
          disabled={rows.busy}
          why={BUSY}
          data-tip="Οι γραμμές γυρίζουν όπως ήταν πριν από την τελευταία αλλαγή"
          onClick={rows.onUndo}
        >
          Αναίρεση τελευταίας αλλαγής γραμμών
        </Button>
        {rows.onCopy && <CopyBtn busy={rows.busy} onCopy={rows.onCopy} />}
        {rows.busy && (
          <span className="realpv__busy" role="status">
            {BUSY}
          </span>
        )}
      </div>
    </div>
  );
}
