// The state of «Συμπλήρωση σε πίνακα…»: the rows and columns shown, the typed cells, the active cell and the save.
//
// Purpose: `useOwnTable(who)` for ui/OwnTableDialog.tsx.
// Does NOT: hold the rules (model/table.ts), handle the keys (model/useTableKeys.ts) or draw.
// Owner layer: renderer/features/own-fields.
// Covering test: test/own-fields-many.test.ts.
import { useCallback, useMemo, useState } from 'react';
import type { OwnField } from '../../../../core/model/ownField';
import { canEdit, fieldsFor } from '../../../../core/people/ownFields';
import { useDeskNames } from '../../../entities/own-field';
import { useStore } from '../../../shared/model';
import {
  type Cursor,
  type Draft,
  editText,
  fillAll,
  filterRows,
  type RowFilter,
  setCellRaw,
  tableChanges,
  tableCmd,
  tableRows,
  type TableRow,
} from './table';

/**
 * The active cell. `live` = the user writes in it (← → stay inside), `open` = its list or panel is open, `free` = a list
 * cell where «Άλλο…» was picked, `before` = what it held when it became active (Esc puts it back).
 */
export interface ActiveCell extends Cursor {
  live: boolean;
  open: boolean;
  free: boolean;
  before: string | undefined;
}

// Rows, columns and filter: what of the office the table shows.
function useShown(who: 'p' | 'c') {
  const { state } = useStore();
  const { desk, names } = useDeskNames();
  const [filter, setFilter] = useState<RowFilter>({ q: '', room: null, empty: false });
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const fields = useMemo(() => fieldsFor(state, who), [state.ownFields, who]);
  const mine = useMemo(() => fields.filter((f) => canEdit(f, desk)), [fields, desk]);
  const cols = useMemo(() => mine.filter((f) => !hidden.has(f.id)), [mine, hidden]);
  const all = useMemo(() => tableRows(state, who), [state.people, state.cadreList, state.settings.lists, who]);
  const rows = useMemo(() => filterRows(all, filter, cols), [all, filter, cols]);
  const others = useMemo(() => fields.filter((f) => !canEdit(f, desk)), [fields, desk]);
  return { state, desk, names, mine, others, cols, all, rows, filter, setFilter, hidden, setHidden };
}

export function useOwnTable(who: 'p' | 'c') {
  const shown = useShown(who);
  const { mine, rows, cols, desk } = shown;
  const { run } = useStore();
  const [draft, setDraft] = useState<Draft>({});
  const [cur, setCur] = useState<ActiveCell | null>(null);
  const [note, setNote] = useState('');
  const changes = useMemo(() => tableChanges(mine, draft), [mine, draft]);
  const write = useCallback((f: OwnField, ref: string, raw: string) => setDraft((d) => setCellRaw(d, f, ref, raw)), []);
  const at = cur && rows[cur.r] && cols[cur.c] ? { row: rows[cur.r], f: cols[cur.c] } : null;
  /** Makes a cell of what is shown the active one. */
  const go = (to: Cursor | null, more: Partial<ActiveCell> = {}) => {
    if (!to) return setCur(null);
    const ref = rows[to.r]?.ref;
    const before = ref ? draft[ref]?.[cols[to.c]?.id] : undefined;
    setCur({ r: to.r, c: to.c, live: false, open: false, free: false, before, ...more });
  };
  /** A change of filter or columns: the cell the cursor was on may be another person now. */
  const reshow = (change: () => void) => {
    setCur(null);
    setNote('');
    change();
  };
  const fill = (f: OwnField, raw: string, onlyEmpty: boolean) => {
    const put = fillAll(draft, f, rows, raw, onlyEmpty);
    setDraft(put.draft);
    setNote(`Άλλαξαν ${put.count === 1 ? '1 τιμή' : put.count + ' τιμές'}`);
  };
  const save = async (): Promise<boolean> => {
    const cmd = tableCmd(changes.rows, desk);
    return !!cmd && !!(await run(cmd, false));
  };
  const dirty = Object.keys(draft).length > 0;
  const rawOf = (f: OwnField, row: TableRow): string => draft[row.ref]?.[f.id] ?? editText(f, row.ref);
  return {
    ...shown,
    draft,
    setDraft,
    cur,
    setCur,
    at,
    go,
    reshow,
    write,
    rawOf,
    fill,
    note,
    setNote,
    changes,
    save,
    dirty,
  };
}

export type OwnTableModel = ReturnType<typeof useOwnTable>;
