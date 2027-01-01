// The state of the «Υπηρεσίες του μήνα με το χέρι» dialog: month, search, the draft of the cells, zero and save.
// Purpose: `useDutyHand(ym0, onClose)`.
// Does NOT: draw (ui/DutyHandDialog.tsx, ui/HandRow.tsx) or decide what a cell is worth (model/handView.ts).
// Owner layer: renderer/pages/guard. Why: port of main #420 (@decision Michael 27/11). The draft and the changed cells
//   stay in refs, so a key press does not draw the whole grid again (Atom, 150+ rows); `gen` draws the grid again only
//   after a month change or «Μηδένισε τον μήνα».
// Covering test: test/duty-hand.test.ts.
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { searchPeople } from '../../../entities/person';
import { useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import {
  activeCols,
  handCols,
  handMonths,
  handNum,
  handRows,
  handSave,
  initialOf,
  zeroDraft,
  monthName,
  type HandDraft,
  type HandRowData,
} from './handView';

// Ctrl+F goes to the name field of the dialog (the global one searches the screen behind it).
function useFindKey(field: RefObject<HTMLInputElement>) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || (e.key !== 'f' && e.key !== 'F')) return;
      e.preventDefault();
      e.stopPropagation();
      field.current?.focus();
      field.current?.select();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [field]);
}

/** Everything the dialog shows and does. */
export function useDutyHand(ym0: string, onClose: () => void) {
  const { state, run, today } = useStore();
  const toast = useToast();
  const [ym, setYm] = useState(ym0);
  const [q, setQ] = useState('');
  const [dirty, setDirty] = useState(false);
  const [gen, setGen] = useState(0);
  const draft = useRef<HandDraft>(new Map());
  const changed = useRef<Set<string>>(new Set());
  const search = useRef<HTMLInputElement>(null);
  useFindKey(search);
  const active = useMemo(() => activeCols(state), [state]);
  const cols = useMemo(() => handCols(state, active, ym), [state, active, ym]);
  const rows = useMemo(() => handRows(state, ym), [state, ym]);
  const shown = useMemo(() => {
    if (!q.trim()) return rows;
    const ids = new Set(
      searchPeople(
        rows.map((r) => r.p),
        q,
        state.settings,
        state.ownFields,
      ).map((p) => p.id),
    );
    return rows.filter((r) => ids.has(r.p.id));
  }, [rows, q, state.ownFields]);
  const rowOf = useMemo(() => new Map<number, HandRowData>(rows.map((r) => [r.p.id, r])), [rows]);
  const months = useMemo(() => handMonths(state, [today.slice(0, 7), ym0, ym]), [state, today, ym0, ym]);

  // A cell that is back to its first value does not count as a change.
  const onEdit = (id: string, t: string) => {
    const r = rowOf.get(Number(id.slice(0, id.indexOf(':'))));
    const was = r ? initialOf(r, id.slice(id.indexOf(':') + 1)) : 0;
    if (handNum(t) === was) changed.current.delete(id);
    else changed.current.add(id);
    setDirty(changed.current.size > 0);
  };
  const onMonth = (v: string) => {
    if (dirty) return;
    setYm(v);
    draft.current.clear();
    changed.current.clear();
    setGen((g) => g + 1);
  };
  // «Μηδένισε τον μήνα»: every cell shows only what the app has (the extra goes); it still needs «Αποθήκευση».
  const zero = () => {
    zeroDraft(rows, cols, draft.current, changed.current);
    setDirty(changed.current.size > 0);
    setGen((g) => g + 1);
  };
  const save = async () => {
    // a past month is saved as on its last day: what the app has after it does not exist
    const on = ym < today.slice(0, 7) ? ym + '-31' : today;
    const out = handSave(state, ym, on, rowOf, cols, draft.current, changed.current);
    if (await run({ t: 'setDutyHand', ym, rows: out }, false)) {
      onClose();
      toast({ text: 'Αποθηκεύτηκαν οι υπηρεσίες με το χέρι, ' + monthName(ym) });
    }
  };
  return {
    ym,
    q,
    setQ,
    dirty,
    gen,
    draft: draft.current,
    search,
    active,
    cols,
    shown,
    months,
    onEdit,
    onMonth,
    zero,
    save,
  };
}

/** What {@link useDutyHand} returns. */
export type DutyHand = ReturnType<typeof useDutyHand>;
