// State of the «Οχήματα» screen: kind, count filter, search, the selected vehicle, the open dialog, the Excel.
// Purpose: `useVehicles` gives `VehiclesScreen` the rows (vehicles of the register), the counts on top, and the
//   actions «Excel / Εκτύπωση» and «add the default vehicle categories».
// Does NOT: draw anything (ui/) or hold the rules (core/assets/vehicles.ts) or write the Excel (main).
// Owner layer: renderer/pages/vehicles. `cat` is the kind of «Όλα τα είδη» (`''` = all). Why: ported from main
//   (screens/vehicles.ts VehiclesScreen, #348). `vsel` (the link from a person sheet) is read once and cleared from the route.
// Covering test: test/screens-assets.test.ts, test/vehicles.test.ts.
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { assetCfgOf, defaultCats, registry, type AssetRow } from '../../../../core/assets/assets';
import { vehicleRows, vehicleView } from '../../../../core/assets/vehicles';
import type { AssetCfg } from '../../../../core/model/assets';
import { useNav, useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import { useArrowNav } from '../../../widgets/registry-kit';
import { useVehicleList } from './useVehicleList';
import { useVehicleExport } from './useVehicleExport';
import { passesFilter, vehKpis, type VehicleFilter } from './view';

/** Row height of a vehicle line and of the column titles (vehicleList.css). */
const ROW_H = 44;
const HEAD_H = 36;

/** Which dialog is open: the dialog and the vehicle it works on (`edit` without a row = a new vehicle). */
export interface VehicleDialog {
  t: 'edit' | 'fuel' | 'km' | 'maint' | 'immobile' | 'repair' | 'driver' | 'assign';
  row?: AssetRow;
}

/** Old settings (phase 4) have no vehicle categories: the default ones are added. */
function useAddVehicleCats(cfg: AssetCfg) {
  const { state, run } = useStore();
  const toast = useToast();
  return async () => {
    const have = new Set(cfg.cats.map((c) => c.id));
    const add = defaultCats(state.settings.lists).filter((c) => c.kind === 'vehicle' && !have.has(c.id));
    const settings = { assets: { ...cfg, cats: [...cfg.cats, ...add] } };
    if (await run({ t: 'setSettings', settings, text: 'κατηγορίες οχημάτων' }, false))
      toast({ text: 'Προστέθηκαν οι κατηγορίες οχημάτων' });
  };
}

/** The hook. */
export function useVehicles() {
  const { state, today } = useStore();
  const nav = useNav();
  const { xl, exportXl } = useVehicleExport();
  const cfg = useMemo(() => assetCfgOf(state.settings), [state.settings]);
  const [cat, setCat] = useState('');
  const [filter, setFilter] = useState<VehicleFilter>('');
  const [q, setQ] = useState('');
  const dq = useDeferredValue(q);
  const [sel, setSel] = useState<string | null>(nav.params.vsel || null);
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
      vehicleView(state, { q: dq, cat }, all).filter((r) =>
        passesFilter(filter, r, state.assetLog, today, cfg.warnDays),
      ),
    [all, dq, cat, filter, state.assetLog, today, cfg.warnDays],
  );
  const vcats = useMemo(() => cfg.cats.filter((c) => c.kind === 'vehicle'), [cfg]);
  const cur = sel ? vrows.find((r) => r.key === sel) || null : null;
  const list = useVehicleList({
    shown: rows,
    all: vrows,
    cats: vcats,
    kind: cat,
    narrowed: !!filter || !!dq.trim(),
    today,
    warn: cfg.warnDays,
  });
  // ↑/↓; the list itself keeps the chosen row in view (the bands make the rows not evenly spaced)
  useArrowNav(list.drawn, cur?.key, setSel, ROW_H, HEAD_H);
  const addCats = useAddVehicleCats(cfg);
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
    dlg,
    setDlg,
    xl,
    vrows,
    rows,
    kpis,
    list,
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
