// Day columns of the register: vehicles and materials (today only; the register keeps no history).
//
// Purpose: `registerColumns(settings)` = all vehicles, maintenance due and past, a column for each vehicle kind, and the
//   pieces of material (all, charged, not charged, each kind).
// Does NOT: decide what is due (`vehKpis` / `vehMaint`, as the page «Οχήματα») or who holds a piece (`registry`).
// Owner layer: core/tableview (pure).
// Why: every number of the pages «Οχήματα» and «Υλικά» can stand in a table.
// Covering test: test/day-numbers-equality.test.ts.
import { assetCfgOf, registry, type AssetRow } from '../assets/assets';
import { vehKpis } from '../assets/vehicleKpis';
import { vehicleRows, vehMaint } from '../assets/vehicles';
import { upperKey } from '../lib/text';
import type { AssetCat } from '../model/assets';
import type { Settings } from '../model/settings';
import { nowNum, type Spec } from './colHelpers';
import { PAGE } from './columnsMeta';
import type { ColDef } from './colDef';
import type { DayCtx } from './ctx';

const rows = (c: DayCtx): AssetRow[] => c.c.once('register', () => registry(c.c.s));
const vehicles = (c: DayCtx): AssetRow[] => c.c.once('vehicles', () => vehicleRows(c.c.s, rows(c)));
const materials = (c: DayCtx): AssetRow[] =>
  c.c.once('materials', () => rows(c).filter((r) => r.cat?.kind === 'material' && !r.a.gone));
const pieces = (l: AssetRow[]): number => l.reduce((t, r) => t + (r.a.qty || 1), 0);
const held = (r: AssetRow): boolean => r.a.holder?.k === 'person' || r.a.holder?.k === 'cadre';

const VEH = { section: 'Οχήματα', page: PAGE.vehicles } as const;
const MAT = { section: 'Υλικά', page: PAGE.weapons } as const;

const veh = (id: string, name: string, means: string, how: string, f: (c: DayCtx) => number): ColDef =>
  nowNum({ ...VEH, id, name, means, how }, f);
const mat = (id: string, name: string, means: string, how: string, f: (c: DayCtx) => number): ColDef =>
  nowNum({ ...MAT, id, name, means, how }, f);

/** The kinds of one sort of category, each name once. */
const kindsOf = (cats: AssetCat[], kind: AssetCat['kind']): { key: string; name: string }[] =>
  [...new Map(cats.filter((c) => c.kind === kind).map((c) => [upperKey(c.name), c.name]))].map(([key, name]) => ({
    key,
    name,
  }));

const ofKind = (l: AssetRow[], key: string): AssetRow[] => l.filter((r) => upperKey(r.cat?.name || '') === key);

const familyCol = (x: Spec, f: (c: DayCtx) => number): ColDef => nowNum(x, f);

export function registerColumns(st: Settings): ColDef[] {
  const cfg = assetCfgOf(st);
  const n = cfg.warnDays;
  return [
    veh('veh.all', 'Οχήματα (όλα)', 'Όλα τα οχήματα του Μητρώου', 'Όσα έχουν καρτέλα', (c) => vehicles(c).length),
    veh(
      'veh.due',
      'Οχήματα με συντήρηση σε ≤' + n + ' μέρες',
      'Τα οχήματα που θέλουν συντήρηση σύντομα ή την έχουν περάσει',
      'Ο αριθμός «Συντήρηση» της σελίδας «Οχήματα»: με ημερομηνία ή με χιλιόμετρα',
      (c) => vehKpis(vehicles(c), c.c.s.assetLog, c.c.when.today, n).due,
    ),
    veh(
      'veh.overdue',
      'Οχήματα με συντήρηση που πέρασε',
      'Τα οχήματα με συντήρηση που έπρεπε να είχε γίνει',
      'Με ημερομηνία ή με χιλιόμετρα, όπως η σελίδα «Οχήματα»',
      (c) => vehicles(c).filter((r) => vehMaint(r.a, r.cat, c.c.when.today, n).st === 'overdue').length,
    ),
    ...kindsOf(cfg.cats, 'vehicle').map((k) =>
      familyCol(
        {
          ...VEH,
          id: 'veh.k:' + k.key,
          name: 'Οχήματα: ' + k.name,
          means: 'Τα οχήματα του είδους «' + k.name + '»',
          how: 'Από το Μητρώο, με κάθε κατάσταση',
          family: { id: 'veh.k', label: 'Οχήματα ανά είδος' },
        },
        (c) => ofKind(vehicles(c), k.key).length,
      ),
    ),
    mat('mat.all', 'Υλικά (τεμάχια)', 'Όλα τα τεμάχια υλικού του Μητρώου', 'Η ποσότητα κάθε γραμμής', (c) =>
      pieces(materials(c)),
    ),
    mat(
      'mat.held',
      'Υλικά χρεωμένα (τεμάχια)',
      'Τα τεμάχια που έχει χρεωμένα ένας στρατιώτης ή ένα στέλεχος',
      'Η ποσότητα των γραμμών με κάτοχο άτομο',
      (c) => pieces(materials(c).filter(held)),
    ),
    mat(
      'mat.free',
      'Υλικά αχρέωτα (τεμάχια)',
      'Τα τεμάχια που δεν τα έχει κανείς',
      'Η ποσότητα των γραμμών χωρίς κάτοχο',
      (c) => pieces(materials(c).filter((r) => !r.a.holder)),
    ),
    ...kindsOf(cfg.cats, 'material').map((k) =>
      familyCol(
        {
          ...MAT,
          id: 'mat.k:' + k.key,
          name: 'Υλικά: ' + k.name + ' (τεμάχια)',
          means: 'Τα τεμάχια του είδους «' + k.name + '»',
          how: 'Η ποσότητα κάθε γραμμής',
          family: { id: 'mat.k', label: 'Υλικά ανά είδος' },
        },
        (c) => pieces(ofKind(materials(c), k.key)),
      ),
    ),
  ];
}
