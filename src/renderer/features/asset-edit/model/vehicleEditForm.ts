// The data of the «Νέο όχημα» form.
// Purpose: `VehicleForm` (the form as typed), `formOf` (record → form), `withNext` (the proposed next maintenance) and
//   `vehicleOf` (form → record to save).
// Does NOT: draw anything (ui/VehicleEditDialog.tsx) or run the command.
// Owner layer: renderer/features/asset-edit. Why: ported from main (screens/vehicles.ts VehicleEditDialog, #348, redesign #383). The
//   «km on» date is set only when the reading changes, so an old reading keeps its own date.
// Covering test: test/screens-assets.test.ts, test/vehicles.test.ts, test/oximata-redesign.test.ts, test/vehicle-due.test.ts.
import { accsToText, type AssetRow } from '../../../../core/assets/assets';
import { proposedNext } from '../../../../core/assets/vehicleDue';
import type { Asset, AssetCat } from '../../../../core/model/assets';
import { accsOf, numOr } from './assetForm';

/** The form as typed: everything is text until it is saved. */
export interface VehicleForm {
  cat: string;
  type: string;
  plate: string;
  km: string;
  every: string;
  last: string;
  next: string;
  lastKm: string;
  nextKm: string;
  /** The usual accessories ticked, with a quantity. */
  accs: { name: string; qty: number }[];
  note: string;
  extra: Record<string, string>;
}
export type VehicleTextKey = Exclude<keyof VehicleForm, 'extra' | 'accs'>;

const textOf = (n: number | undefined): string => (n != null ? String(n) : '');

export const formOf = (a0: Asset | undefined, first: string): VehicleForm => ({
  cat: a0?.cat || first,
  type: a0?.type || '',
  plate: a0?.plate || a0?.no || '',
  km: textOf(a0?.km),
  every: String(a0?.maint?.every || ''),
  last: a0?.maint?.last || '',
  next: a0?.maint?.next || '',
  lastKm: textOf(a0?.maint?.lastKm),
  nextKm: textOf(a0?.maint?.nextKm),
  accs: a0 ? accsOf(a0) : [],
  note: a0?.note || '',
  extra: { ...(a0?.extra || {}) },
});

/** What the form filled in itself in the two «Επόμενη» fields. */
export interface AutoNext {
  next: string;
  nextKm: string;
}

/** Nothing filled in yet. */
export const NO_AUTO: AutoNext = { next: '', nextKm: '' };

/**
 * Fills «Επόμενη (ημερομηνία)» and «Επόμενη στα χλμ» from the last maintenance and «κάθε», as a proposal the user sees.
 * A field the user wrote or cleared is left alone: only an empty field, or one that still holds the earlier proposal, is
 * written.
 * @see test/vehicle-due.test.ts
 */
export function withNext(f: VehicleForm, c: AssetCat | undefined, auto: AutoNext): { f: VehicleForm; auto: AutoNext } {
  const every = Math.floor(Number(f.every));
  const maint = { last: f.last || undefined, lastKm: numOr(f.lastKm), every: every > 0 ? every : undefined };
  const p = proposedNext({ maint }, c);
  const proposed: AutoNext = { next: p.next || '', nextKm: p.nextKm != null ? String(p.nextKm) : '' };
  const free = (k: keyof AutoNext) => f[k] === auto[k] && (!!auto[k] || !!proposed[k]);
  const next = free('next') ? proposed.next : f.next;
  const nextKm = free('nextKm') ? proposed.nextKm : f.nextKm;
  return {
    f: { ...f, next, nextKm },
    auto: { next: free('next') ? proposed.next : auto.next, nextKm: free('nextKm') ? proposed.nextKm : auto.nextKm },
  };
}

/**
 * The record to save from the form (keeps the holder, the driver and the state of the old record). The accessories are
 * written as a list and the text `acc` (what the Excel writes) follows; when the user did not touch them (`accTouched`
 * false) they stay as they were.
 */
export function vehicleOf(
  f: VehicleForm,
  row: AssetRow | undefined,
  today: string,
  accTouched = false,
): Omit<Asset, 'id'> & { id?: string } {
  const a0 = row?.a;
  const km = numOr(f.km);
  const every = Math.floor(Number(f.every));
  const maint = {
    ...(a0?.maint || {}),
    last: f.last || undefined,
    next: f.next || undefined,
    every: every > 0 ? every : undefined,
    lastKm: numOr(f.lastKm),
    nextKm: numOr(f.nextKm),
  };
  const asset: Omit<Asset, 'id'> & { id?: string } = {
    ...(a0 || {}),
    cat: f.cat,
    type: f.type,
    no: f.plate,
    plate: f.plate.trim(),
    km,
    maint,
    ...(accTouched ? { accs: f.accs, acc: accsToText(f.accs) } : {}),
    note: f.note,
    extra: f.extra,
    state: a0?.state || 'ok',
    holder: a0?.holder,
    driver: a0?.driver,
  };
  if (row?.key) asset.id = row.key;
  else delete asset.id;
  if (km !== a0?.km) {
    if (km != null) asset.kmOn = today;
    else delete asset.kmOn;
  }
  return asset;
}
