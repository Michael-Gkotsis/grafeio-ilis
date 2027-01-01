// State of the registry tabs «Μητρώο όπλων» and «Υλικό»: the choices, the ticked rows, the open card and dialog.
// Purpose: `useRegistry(mode)` holds category, state filter, types, search text, the selected row, the ticked rows and the
//   open dialog; it moves the selection with ↑/↓ and runs the print and Excel actions.
// Does NOT: draw anything (ui/registry/) or compute the rows (useRegistryRows.ts) or write (the dialogs run the commands).
// Owner layer: renderer/pages/weapons. Why: ported from main (screens/assets.ts RegistryView, #346, #382, Michael 24/11).
//   The links from a person sheet (`acat`, `aq`) are read once, then cleared from the route.
// Covering test: test/oplismos-redesign.test.ts, test/screens-assets.test.ts.
import { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import type { AssetFilter, AssetRow } from '../../../../core/assets/assets';
import { normGreek } from '../../../../core/lib/text';
import { useNav } from '../../../shared/model';
import { useRowH } from '../../../shared/lib/prefs';
import { useArrowNav } from '../../../widgets/registry-kit';
import { useRegistryExport } from './useRegistryExport';
import { useRegistryRows, type RegistryMode, type RegistryRows } from './useRegistryRows';
import { ALL_TYPES, groupNote, typeKeyOf } from './typeRegister';
import { byCategory, linesOf, materialNote, type RegGroup, type RegLine } from './registryLines';
import { useFold, useTypeRegister, type TypeRegister } from './useTypeRegister';
import { ROW_COMPACT, ROW_H } from './layout';

/** Which dialog is open: the dialog and the row(s) it works on (`edit` without a row = a new item). */
export interface RegistryDialog {
  t: 'edit' | 'maint' | 'repair' | 'writeoff' | 'assign' | 'free' | 'gone';
  row?: AssetRow;
  rows?: AssetRow[];
}

/** Height of the table head. */
export const HEAD_H = 32;

const NO_ROWS: AssetRow[] = [];
/** The unit's word for a rack («ΟΠΛΟΒΑΣΤΟ»), as `placeText` writes it. */
const rackWordOf = (cfg: { places: { means?: string; word: string }[] }): string =>
  cfg.places.find((p) => p.means === 'rack')?.word || 'ΟΠΛΟΒΑΣΤΟ';

/** The selected row, the ticked rows and the moves between rows (↑/↓). */
function useSelection(rows: AssetRow[], all: AssetRow[], mode: RegistryMode, rowH: number, lines: RegLine[]) {
  const [sel, setSel] = useState<string | null>(null);
  const [chk, setChk] = useState<Set<string>>(() => new Set());
  // Another tab: nothing is selected or ticked.
  useEffect(() => {
    setSel(null);
    setChk(new Set());
  }, [mode]);
  const cur = sel ? all.find((r) => r.key === sel) || null : null;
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
  const lineOf = useCallback(
    (i: number) => lines.findIndex((l) => l.t === 'row' && l.r.key === rows[i]?.key),
    [lines, rows],
  );
  const { body, curIn, go } = useArrowNav(rows, cur?.key, setSel, rowH, HEAD_H, lineOf);
  const checked = all.filter((r) => chk.has(r.key));
  return { sel, setSel, chk, setChk, clearChecks: () => setChk(new Set()), toggle, checked, cur, curIn, go, body };
}

const NO_GROUPS: RegGroup[] = [];

/** The bands of the tab: racks of the chosen type (weapons) or categories (material), and the lines they give. */
function useBands(mode: RegistryMode, rows: AssetRow[], tr: TypeRegister, outOf: (r: AssetRow) => boolean) {
  const cats = useMemo(() => (mode === 'material' ? byCategory(rows) : NO_GROUPS), [rows, mode]);
  const fold = useFold(cats, 'm', () => true);
  if (mode === 'material')
    return {
      lines: linesOf(cats, fold.isOpen, (g) => materialNote(g.rows)),
      drawn: fold.drawn,
      toggle: fold.toggle as (g: RegGroup) => void,
    };
  return {
    lines: linesOf(tr.groups, tr.isOpen, (g) => groupNote(g.rows.length, g.rows.filter(outOf).length)),
    drawn: tr.drawn,
    toggle: tr.toggle as (g: RegGroup) => void,
  };
}

/** The numbers of «Όλα | Χρεωμένα | Αχρέωτα» for the type shown (material: for the category). */
function segCounts(d: RegistryRows, cat: string, type: string | null): Record<string, number> {
  const count = (filter: AssetFilter) =>
    d
      .view({ cat: cat || undefined, filter })
      .filter((r) => !d.tset.size || d.tset.has(normGreek(r.a.type)))
      .filter((r) => type === null || type === ALL_TYPES || typeKeyOf(r) === type).length;
  return { all: count('all'), held: count('held'), free: count('free') };
}

/** The hook. */
export function useRegistry(mode: RegistryMode) {
  const nav = useNav();
  const [cat, setCat] = useState<string>(nav.params.acat || '');
  const [filter, setFilter] = useState<AssetFilter>('all');
  const [types, setTypes] = useState<string[]>([]);
  const [q, setQ] = useState<string>(nav.params.aq || '');
  const dq = useDeferredValue(q);
  const [dlg, setDlg] = useState<RegistryDialog | null>(null);
  // Once, from the link of a person sheet: the route must not keep the search.
  useEffect(() => {
    if (nav.params.aq != null || nav.params.acat != null || nav.params.afilter != null)
      nav.set({ aq: null, acat: null, afilter: null });
  }, []);
  // Another tab: the choices start again.
  useEffect(() => {
    setCat('');
    setTypes([]);
    // «Σήμερα» opens the register on a filter (`afilter`, read once like `aq`)
    setFilter(nav.params.afilter || 'all');
  }, [mode]);
  const d = useRegistryRows({ mode, cat, filter, types, q: dq });
  // «Μητρώο όπλων» «Ανά τύπο»: the ↑/↓ keys walk the rows that are drawn, in the order of the groups
  const tr = useTypeRegister(mode === 'weapon' ? d.rows : NO_ROWS, rackWordOf(d.cfg), !!dq.trim());
  const bands = useBands(mode, d.rows, tr, (r) => {
    const k = d.now(r).k;
    return k === 'out' || k === 'away';
  });
  const rowH = useRowH(ROW_H, ROW_COMPACT);
  const pick = useSelection(bands.drawn, d.all, mode, rowH, bands.lines);
  const seg = useMemo(
    () => segCounts(d, cat, mode === 'weapon' ? tr.type : null),
    [d.view, d.tset, cat, tr.type, mode],
  );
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
    tr,
    lines: bands.lines,
    toggleBand: bands.toggle,
    rowH,
    seg,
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
    dlg,
    setDlg,
    xl,
    exportXl,
    clear,
  };
}

/** Everything the registry parts read from the hook. */
export type RegistryModel = ReturnType<typeof useRegistry>;
