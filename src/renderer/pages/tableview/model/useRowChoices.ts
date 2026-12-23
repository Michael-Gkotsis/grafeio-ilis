// The rows a formula of an own row can name.
//
// Purpose: `useRowChoices` = every row of the table, also the ones the line filters and «Κρύψε» took out.
// Does NOT: pick or compute anything.
// Owner layer: renderer/pages/tableview.
// Why: the engine makes an own row from all the rows, so the window must offer them all; the shown answer has not.
// Covering test: test/tableview-own-row-screen.test.ts.
import { useEffect, useState } from 'react';
import { fmtDayName, type TableDef } from '../../../../core/tableview';
import { useStore } from '../../../shared/model';
import type { TableviewModel } from './useTableview';

/** One row to choose: its key and its name. */
export interface RowChoice {
  id: string;
  name: string;
}

/** The table with every row it can have. */
function everyRow(def: TableDef): TableDef {
  const { ownRows: _own, hide: _hide, rows: _rows, ...all } = def;
  return all;
}

export function useRowChoices(m: TableviewModel): RowChoice[] {
  const { state, today } = useStore();
  const [rows, setRows] = useState<RowChoice[]>([]);
  const def = everyRow(m.def);
  const key = JSON.stringify(def);
  useEffect(() => {
    let current = true;
    const ask = async () => {
      const r = await window.api.tableRun(m.scope, def, { today, now: 0 }).catch(() => null);
      if (!current || !r?.ok) return;
      const day = def.row.by === 'day';
      setRows(r.rows.map((x) => ({ id: x.key, name: day ? fmtDayName(x.key) : x.label })));
    };
    void ask();
    return () => {
      current = false;
    };
  }, [state, m.scope, key, today]);
  return rows;
}
