// State of the «Μητρώο» tab of «Οπλισμός»: category, filter, search, the selected item, the open dialog, the Excel.
// Purpose: `useMitroo` gives `MitrooView` the rows of the register (weapons and material, no vehicles) for the chosen
//   category, filter and search, the counts of the chips and the categories, and the Excel/print action.
// Does NOT: draw anything (ui/mitroo/) or hold the rules (core/assets/assets.ts) or write the Excel (main).
// Owner layer: renderer/pages/weapons. Why: ported from main (screens/assets.ts MitrooView, #346). Michael 17/11: the
//   links from a person sheet (`acat`, `aq`) are read once, then cleared from the route.
// Covering test: test/screens-assets.test.ts, test/assets.test.ts.
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import {
  ASSET_FILTERS,
  assetCfgOf,
  assetView,
  catCounts,
  catOf,
  registry,
  type AssetFilter,
  type AssetRow,
} from '../../../../core/assets/assets';
import { nowHM } from '../../../../core/lib/dates';
import { useNav, useStore } from '../../../shared/model';
import { useMitrooExport } from './useMitrooExport';

/** Which dialog is open: the dialog and the row it works on (`edit` without a row = a new item). */
export interface MitrooDialog {
  t: 'edit' | 'maint' | 'repair' | 'writeoff' | 'assign' | 'gone';
  row?: AssetRow;
}

/** The hook. */
export function useMitroo() {
  const { state, today } = useStore();
  const nav = useNav();
  const cfg = useMemo(() => assetCfgOf(state.settings, state), [state.settings, state.people, state.cadreList]);
  const [cat, setCat] = useState<string>(nav.params.acat || '');
  const [filter, setFilter] = useState<AssetFilter>('all');
  const [q, setQ] = useState<string>(nav.params.aq || '');
  const dq = useDeferredValue(q);
  const [sel, setSel] = useState<string | null>(null);
  const [dlg, setDlg] = useState<MitrooDialog | null>(null);
  // Once, from the link of a person sheet: the route must not keep the search.
  useEffect(() => {
    if (nav.params.aq != null || nav.params.acat != null) nav.set({ aq: null, acat: null });
  }, []);
  // `live`: «ΑΠΩΝ» in the place when the weapon is with a duty outside the camp
  const all = useMemo(
    () => registry(state, { day: today, hm: nowHM() }),
    [state.people, state.cadreList, state.assets, state.settings, state.guards, state.dutyLog, state.rules, state.dutyFix, today],
  );
  const kinds = useMemo(() => cfg.cats.filter((c) => c.kind !== 'vehicle'), [cfg]);
  const rows = useMemo(
    () => assetView(state, { cat: cat || undefined, filter, q: dq }, today, all),
    [state.people, state.cadreList, state.assets, state.settings, cat, filter, dq, today, all],
  );
  const counts = useMemo(
    () => catCounts(state, { filter, q: dq }, today, all),
    [all, filter, dq, today, state.settings],
  );
  const chips = useMemo(() => ASSET_FILTERS(cfg.warnDays), [cfg.warnDays]);
  const fcounts = useMemo(
    () =>
      Object.fromEntries(
        chips.map(([k]) => [k, assetView(state, { cat: cat || undefined, filter: k, q: dq }, today, all).length]),
      ),
    [all, cat, dq, today, cfg],
  );
  const { xl, exportXl } = useMitrooExport(cat, filter, dq);
  const total = useMemo(() => [...counts.values()].reduce((a, b) => a + b, 0), [counts]);
  const cur = sel ? all.find((r) => r.key === sel) || null : null;
  const fields = (cat ? catOf(cfg, cat) : undefined)?.fields || [];
  const clear = () => {
    setQ('');
    setFilter('all');
    setCat('');
  };
  return {
    nav,
    state,
    today,
    cfg,
    cat,
    setCat,
    filter,
    setFilter,
    q,
    setQ,
    dq,
    sel,
    setSel,
    dlg,
    setDlg,
    xl,
    all,
    kinds,
    rows,
    counts,
    chips,
    fcounts,
    total,
    cur,
    fields,
    exportXl,
    clear,
  };
}

/** Everything `MitrooView` reads from the hook. */
export type MitrooModel = ReturnType<typeof useMitroo>;
