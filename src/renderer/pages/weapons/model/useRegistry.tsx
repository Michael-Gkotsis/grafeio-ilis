// State of the registry tabs «Μητρώο όπλων» and «Υλικό»: the choices, the ticked rows, the open card and dialog.
// Purpose: `useRegistry(mode)` holds category, state filter, types, search text, the selected row, the ticked rows and the
//   open dialog; it moves the selection with ↑/↓ and runs the print and Excel actions.
// Does NOT: draw anything (ui/registry/) or compute the rows (useRegistryRows.ts) or write (the dialogs run the commands).
// Owner layer: renderer/pages/weapons. Why: ported from main (screens/assets.ts RegistryView, #346, #382, Michael 24/11).
//   The links from a person sheet (`acat`, `aq`) are read once, then cleared from the route.
// Covering test: test/oplismos-redesign.test.ts, test/screens-assets.test.ts.
import { useCallback, useDeferredValue, useEffect, useRef, useState } from 'react';
import type { AssetFilter, AssetRow } from '../../../../core/assets/assets';
import { typingText } from '../../../shared/lib/typing';
import { useNav } from '../../../shared/model';
import { useRegistryExport } from './useRegistryExport';
import { useRegistryRows, type RegistryMode } from './useRegistryRows';

/** Which dialog is open: the dialog and the row(s) it works on (`edit` without a row = a new item). */
export interface RegistryDialog {
  t: 'edit' | 'maint' | 'repair' | 'writeoff' | 'assign' | 'gone';
  row?: AssetRow;
  rows?: AssetRow[];
}

/** Row height of the table, also used to keep the selected row in view. */
export const ROW_H = 34;
/** Height of the table head. */
export const HEAD_H = 34;

/** ↑/↓ moves the selection when no field has the focus and no window is open. */
function useArrowKeys(go: (i: number) => void, at: number) {
  const goRef = useRef(go);
  goRef.current = go;
  const atRef = useRef(at);
  atRef.current = at;
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.key !== 'ArrowDown' && e.key !== 'ArrowUp') || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (atRef.current < 0) return;
      if (typingText(document.activeElement) || document.querySelector('.ui-overlay, .wpop, .ui-dd__pop')) return;
      e.preventDefault();
      goRef.current(atRef.current + (e.key === 'ArrowDown' ? 1 : -1));
    };
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, []);
}

/** The selected row, the ticked rows and the moves between rows (↑/↓). */
function useSelection(rows: AssetRow[], all: AssetRow[], mode: RegistryMode) {
  const [sel, setSel] = useState<string | null>(null);
  const [chk, setChk] = useState<Set<string>>(() => new Set());
  const body = useRef<HTMLDivElement>(null);
  // Another tab: nothing is selected or ticked.
  useEffect(() => {
    setSel(null);
    setChk(new Set());
  }, [mode]);
  const cur = sel ? all.find((r) => r.key === sel) || null : null;
  const curIn = cur ? rows.findIndex((r) => r.key === cur.key) : -1;
  const toggle = useCallback(
    (k: string) =>
      setChk((s) => {
        const n = new Set(s);
        if (n.has(k)) n.delete(k);
        else n.add(k);
        return n;
      }),
    [],
  );
  const go = useCallback(
    (i: number) => {
      const r = rows[i];
      if (!r) return;
      setSel(r.key);
      const el = body.current;
      if (!el) return;
      const top = i * ROW_H;
      const vis = el.clientHeight - HEAD_H;
      if (top < el.scrollTop) el.scrollTop = top;
      else if (top + ROW_H > el.scrollTop + vis) el.scrollTop = top + ROW_H - vis;
    },
    [rows],
  );
  useArrowKeys(go, curIn);
  const checked = all.filter((r) => chk.has(r.key));
  return { sel, setSel, chk, setChk, clearChecks: () => setChk(new Set()), toggle, checked, cur, curIn, go, body };
}

/** The hook. */
export function useRegistry(mode: RegistryMode) {
  const nav = useNav();
  const [cat, setCat] = useState<string>(nav.params.acat || '');
  const [filter, setFilter] = useState<AssetFilter>('all');
  const [types, setTypes] = useState<string[]>([]);
  const [q, setQ] = useState<string>(nav.params.aq || '');
  const dq = useDeferredValue(q);
  const [ptab, setPtab] = useState<'info' | 'acc' | 'hist'>('info');
  const [dlg, setDlg] = useState<RegistryDialog | null>(null);
  // Once, from the link of a person sheet: the route must not keep the search.
  useEffect(() => {
    if (nav.params.aq != null || nav.params.acat != null) nav.set({ aq: null, acat: null });
  }, []);
  // Another tab: the choices start again.
  useEffect(() => {
    setCat('');
    setTypes([]);
    setFilter('all');
  }, [mode]);
  const d = useRegistryRows({ mode, cat, filter, types, q: dq });
  const pick = useSelection(d.rows, d.all, mode);
  const shown = d.tset.size ? d.rows.map((r) => r.key) : undefined;
  const { xl, exportXl } = useRegistryExport({ mode, cat, filter, q: dq, shown });
  const clear = () => {
    setQ('');
    setFilter('all');
    setCat('');
    setTypes([]);
  };
  return {
    ...d,
    ...pick,
    nav,
    mode,
    cat,
    setCat,
    filter,
    setFilter,
    types,
    setTypes,
    q,
    setQ,
    dq,
    ptab,
    setPtab,
    dlg,
    setDlg,
    xl,
    exportXl,
    clear,
  };
}

/** Everything the registry parts read from the hook. */
export type RegistryModel = ReturnType<typeof useRegistry>;
