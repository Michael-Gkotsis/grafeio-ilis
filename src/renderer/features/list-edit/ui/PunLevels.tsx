// The section «Πόσες μέρες δίνει κάθε διοικητής» under the list «Είδη ποινής».
// Purpose: `PunLevels` draws a row for each level of command with «Άλλαξε», the window of its three numbers and
//   «Όπως το ΦΕΚ». Every press runs ONE command.
// Does NOT: hold the words and checks (model/punLevelsView.ts) or warn (core/statuses/punLevels.ts).
// Owner layer: renderer/features/list-edit. Why: the numbers live next to the penalty kinds (same look as LeaveRules.tsx,
//   which shares leaveRules.css).
// @decision Michael 23/12 (ΦΕΚ proposals 6 and 11)
// Covering test: test/pun-levels.test.ts.
import { Fragment, useState, type ChangeEvent } from 'react';
import type { PunNums, PunTable } from '../../../../core/statuses/punLevels';
import { fnShown } from '../../../shared/lib/functions';
import { FekLink, useStore, Writable } from '../../../shared/model';
import { Button, Dialog, Segmented } from '../../../shared/ui';
import {
  numsOfDraft,
  numText,
  punCmd,
  punCols,
  punDraft,
  punFek,
  punRows,
  punTables,
  punTitle,
  type PunDraft,
  type PunRow,
} from '../model/punLevelsView';

interface PunDialogProps {
  row: PunRow;
  table: PunTable;
  onSave: (nums: PunNums) => void;
  onClose: () => void;
}

/** The window of one level: three numbers. */
export function PunLevelDialog({ row, table, onSave, onClose }: PunDialogProps) {
  const [d, setD] = useState<PunDraft>(() => punDraft(row.nums));
  const res = numsOfDraft(d);
  return (
    <Dialog
      title={punTitle(row.label)}
      description="Πόσες μέρες δίνει το πολύ. Κενό: η εφαρμογή δεν λέει τίποτα. 0: δεν δίνει αυτή την ποινή."
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button disabled={!res.ok} why={res.ok ? undefined : res.error} onClick={() => res.ok && onSave(res.nums)}>
            Αποθήκευση
          </Button>
        </>
      }
    >
      <div className="field-row">
        {punCols(table).map((label, i) => (
          <div className="field lrules__num" key={label}>
            <label className="field__label" htmlFor={'pl-' + i}>
              {label}
            </label>
            <input
              id={'pl-' + i}
              className="ui-input"
              type="number"
              min="0"
              value={d[i]}
              onChange={(e: ChangeEvent<HTMLInputElement>) =>
                setD(d.map((v, j) => (j === i ? e.target.value : v)) as PunDraft)
              }
            />
          </div>
        ))}
      </div>
    </Dialog>
  );
}

/** One level: its row and, when the clerk changed it, the line under it. */
function LevelLine({ r, table, open, back }: { r: PunRow; table: PunTable; open: () => void; back: () => void }) {
  const diff = punFek(r, table);
  return (
    <Fragment>
      <tr>
        <td className="lrules__td">{r.label}</td>
        {r.nums.map((n, i) => (
          <td className="lrules__td" key={punCols(table)[i]}>
            {numText(n)}
          </td>
        ))}
        <td className="lrules__td">
          <Writable>
            <Button size="sm" variant="outline" onClick={open}>
              Άλλαξε
            </Button>
          </Writable>
        </td>
      </tr>
      {diff && (
        <tr>
          <td className="lrules__td" colSpan={5}>
            <span className="lrules__fek">
              {diff}
              <Writable>
                <Button size="sm" variant="link" onClick={back}>
                  Όπως το ΦΕΚ
                </Button>
              </Writable>
            </span>
          </td>
        </tr>
      )}
    </Fragment>
  );
}

/** The switch of the table, the rows and the open window. */
export function PunLevels() {
  const { state, run } = useStore();
  const [table, setTable] = useState<PunTable>('t43');
  const [open, setOpen] = useState<string | null>(null);
  // with the στελέχη closed the second table still holds for an ΕΠΟΠ of the soldiers
  const tables = punTables(fnShown(state.settings, 'cadre'));
  const rows = punRows(state.settings, table);
  const row = rows.find((r) => r.id === open);
  const save = async (r: PunRow, nums: PunNums) => {
    if (await run(punCmd(state.settings, table, r.id, nums), false)) setOpen(null);
  };
  return (
    <section className="lrules" id="st-pun-levels">
      <h3 className="lrules__h">
        Πόσες μέρες δίνει κάθε διοικητής <FekLink id="punLevels" />
      </h3>
      <Segmented value={table} onChange={setTable} items={tables} />
      <table className="lrules__table">
        <thead>
          <tr>
            <th className="lrules__th">Διοικητής</th>
            {punCols(table).map((c) => (
              <th className="lrules__th" key={c}>
                {c}
              </th>
            ))}
            <th className="lrules__th" />
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <LevelLine key={r.id} r={r} table={table} open={() => setOpen(r.id)} back={() => save(r, r.law)} />
          ))}
        </tbody>
      </table>
      <div className="field__help">Με «—» η εφαρμογή δεν λέει τίποτα για τις μέρες.</div>
      {row && (
        <PunLevelDialog
          key={row.id + table}
          row={row}
          table={table}
          onSave={(n) => save(row, n)}
          onClose={() => setOpen(null)}
        />
      )}
    </section>
  );
}
