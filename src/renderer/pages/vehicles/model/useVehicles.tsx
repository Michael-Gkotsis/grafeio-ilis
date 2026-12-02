// State of the «Οχήματα» screen: category, KPI filter, search, the selected vehicle, the open dialog, the Excel.
// Purpose: `useVehicles` gives `VehiclesScreen` the rows (vehicles of the register), the counts on top, and the
//   actions «Excel / Εκτύπωση» and «add the default vehicle categories».
// Does NOT: draw anything (ui/) or hold the rules (core/assets/vehicles.ts) or write the Excel (main).
// Owner layer: renderer/pages/vehicles. Why: ported from main (screens/vehicles.ts VehiclesScreen, #348). `vsel` (the
//   link from a person sheet) is read once and cleared from the route.
// Covering test: test/screens-assets.test.ts, test/vehicles.test.ts.
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { assetCfgOf, defaultCats, registry, type AssetRow } from '../../../../core/assets/assets';
import { vehicleRows, vehicleView } from '../../../../core/assets/vehicles';
import { useNav, useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import { useArrowNav } from '../../../widgets/registry-kit';
import { useVehicleExport } from './useVehicleExport';
import { passesFilter, vehKpis, type VehicleFilter } from './view';

/** Row height of the table, also used to keep the selected row in view. */
export const ROW_H = 34;
/** Height of the table head. */
export const HEAD_H = 34;

/** Which tab of the card is open. */
export type VehicleTab = 'info' | 'fuel' | 'hist';

/** Which dialog is open: the dialog and the vehicle it works on (`edit` without a row = a new vehicle). */
export interface VehicleDialog {
  t: 'edit' | 'fuel' | 'km' | 'maint' | 'immobile' | 'repair' | 'driver' | 'assign';
  row?: AssetRow;
}

/** The hook. */
export function useVehicles() {
  const { state, today, run } = useStore();
  const nav = useNav();
  const toast = useToast();
  const { xl, exportXl } = useVehicleExport();
  const cfg = useMemo(() => assetCfgOf(state.settings), [state.settings]);
  const [cat, setCat] = useState('');
  const [filter, setFilter] = useState<VehicleFilter>('');
  const [q, setQ] = useState('');
  const dq = useDeferredValue(q);
  const [sel, setSel] = useState<string | null>(nav.params.vsel || null);
  const [ptab, setPtab] = useState<VehicleTab>('info');
  const [dlg, setDlg] = useState<VehicleDialog | null>(null);
  // Once, from the link of a person sheet.
  useEffect(() => {
    if (nav.params.vsel != null) nav.set({ vsel: null });
  }, []);
  const all = useMemo(() => registry(state), [state.people, state.cadreList, state.assets, state.settings]);
  const vrows = useMemo(() => vehicleRows(state, all), [all]);
  const kpis = useMemo(
    () => vehKpis(vrows, state.assetLog, today, cfg.warnDays),
    [vrows, state.assetLog, today, cfg.warnDays],
  );
  const rows = useMemo(
    () =>
      vehicleView(state, { cat: cat || undefined, q: dq }, all).filter((r) =>
        passesFilter(filter, r, state.assetLog, today, cfg.warnDays),
      ),
    [all, cat, dq, filter, state.assetLog, today, cfg.warnDays],
  );
  const vcats = useMemo(() => cfg.cats.filter((c) => c.kind === 'vehicle'), [cfg]);
  const cur = sel ? vrows.find((r) => r.key === sel) || null : null;
  const { body, curIn } = useArrowNav(rows, cur?.key, setSel, ROW_H, HEAD_H);
  // Old settings (phase 4) have no vehicle categories: the default ones are added.
  const addCats = async () => {
    const have = new Set(cfg.cats.map((c) => c.id));
    const add = defaultCats(state.settings.lists).filter((c) => c.kind === 'vehicle' && !have.has(c.id));
    const settings = { assets: { ...cfg, cats: [...cfg.cats, ...add] } };
    if (await run({ t: 'setSettings', settings, text: 'κατηγορίες οχημάτων' }, false))
      toast({ text: 'Προστέθηκαν οι κατηγορίες οχημάτων' });
  };
  const clear = () => {
    setQ('');
    setCat('');
    setFilter('');
  };
  return {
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
    ptab,
    setPtab,
    dlg,
    setDlg,
    xl,
    vrows,
    rows,
    kpis,
    body,
    curIn,
    nav,
    vcats,
    cur,
    exportXl,
    addCats,
    clear,
  };
}

/** Everything `VehiclesScreen` reads from the hook. */
export type VehiclesModel = ReturnType<typeof useVehicles>;
