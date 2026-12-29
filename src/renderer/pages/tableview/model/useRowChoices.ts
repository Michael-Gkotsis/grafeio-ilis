// The rows a formula of an own row can name.
//
// Purpose: `useRowChoices` = every row of the table, also the ones the line filters and «Κρύψε» took out.
// Does NOT: pick or compute anything.
// Owner layer: renderer/pages/tableview.
// Why: the engine makes an own row from all the rows, so the window must offer them all; the shown answer has not.
// Covering test: test/tableview-own-row-screen.test.ts.
import { useEffect, useState } from 'react';
import { fmtDayName, type TableDef, type TRow } from '../../../../core/tableview';
import { useOrg, useStore } from '../../../shared/model';
import { skipKinds } from './shownCols';
import type { OwnHost } from './useTableview';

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

/** «1η Διμοιρία (1ος Λόχος)»: two offices under other offices may have the same name. */
function choicesOf(def: TableDef, rows: readonly TRow[]): RowChoice[] {
  const row = def.row;
  if (row.by === 'day')
    return rows.map((r) => ({
      id: r.key,
      name: row.step ? [r.label, r.sub].filter(Boolean).join(' ') : fmtDayName(r.key),
    }));
  const names = new Map(rows.map((r) => [r.key, r.label]));
  return rows.map((r) => ({ id: r.key, name: r.up ? r.label + ' (' + names.get(r.up) + ')' : r.label }));
}

export function useRowChoices(m: OwnHost): RowChoice[] {
  const { state, today } = useStore();
  const { org } = useOrg();
  const [rows, setRows] = useState<RowChoice[]>([]);
  const def = everyRow(m.def);
  const key = JSON.stringify(def);
  useEffect(() => {
    let current = true;
    const ask = async () => {
      const r = await window.api
        .tableRun(m.scope, def, { today, now: 0, ...skipKinds(state.settings) })
        .catch(() => null);
      if (!current || !r?.ok) return;
      setRows(choicesOf(def, r.rows));
    };
    void ask();
    return () => {
      current = false;
    };
  }, [state, m.scope, key, today, org]);
  return rows;
}
