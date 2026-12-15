// The data of the «Νέο είδος στο μητρώο» form of a weapon or material.
// Purpose: `AssetForm` (the form as typed), `formOf` (record → form) and `assetOf` (form → record to save).
// Does NOT: draw anything (ui/AssetEditDialog.tsx) or run the command.
// Owner layer: renderer/features/asset-edit. Why: ported from main (screens/assets.ts AssetEditDialog, #346); the form
//   keeps the holder and the state of the old record, which the dialog does not edit.
// Covering test: test/screens-assets.test.ts.
import type { AssetRow } from '../../../../core/assets/assets';
import { accsToText } from '../../../../core/assets/assets';
import type { Asset, AssetCfg } from '../../../../core/model/assets';
import { accsOf } from './assetForm';

/** The form as typed: everything is text until it is saved. */
export interface AssetForm {
  cat: string;
  type: string;
  no: string;
  qty: string;
  place: string;
  rack: string;
  wpos: string;
  fileWord: string;
  warOnly: boolean;
  every: string;
  last: string;
  next: string;
  /** The usual accessories ticked, with a quantity. */
  accs: { name: string; qty: number }[];
  note: string;
  extra: Record<string, string>;
}
export type TextKey = Exclude<keyof AssetForm, 'warOnly' | 'extra' | 'accs'>;

/** The category a new item starts in: the one chosen in the register if it fits the kind, else the first of that kind. */
export const startCat = (cfg: AssetCfg, defCat: string, kind: string): string =>
  cfg.cats.find((c) => c.id === defCat && c.kind === kind)?.id || cfg.cats.find((c) => c.kind === kind)?.id || '';

export const formOf = (a0: Asset | undefined, first: string): AssetForm => ({
  cat: a0?.cat || first,
  type: a0?.type || '',
  no: a0?.no || '',
  qty: String(a0?.qty || ''),
  place: a0?.place || '',
  rack: a0?.rack || '',
  wpos: a0?.wpos || '',
  fileWord: a0?.fileWord || '',
  warOnly: !!a0?.warOnly,
  every: String(a0?.maint?.every || ''),
  last: a0?.maint?.last || '',
  next: a0?.maint?.next || '',
  accs: a0 ? accsOf(a0) : [],
  note: a0?.note || '',
  extra: { ...(a0?.extra || {}) },
});

/**
 * The record to save from the form (keeps the holder and the state of the old record). The accessories are written as a
 * list and the text `acc` (what the Excel writes) follows; when the user did not touch them (`accTouched` false) they stay as they were.
 */
export function assetOf(
  f: AssetForm,
  row: AssetRow | undefined,
  accTouched = false,
): Omit<Asset, 'id'> & { id?: string } {
  const a0 = row?.a;
  const every = Math.floor(Number(f.every));
  const maint = {
    ...(a0?.maint || {}),
    last: f.last || undefined,
    next: f.next || undefined,
    every: every > 0 ? every : undefined,
  };
  return {
    ...(a0 || {}),
    ...(row?.stored ? { id: row.key } : {}),
    cat: f.cat,
    type: f.type,
    no: f.no,
    qty: Math.floor(Number(f.qty)) || undefined,
    place: f.place,
    rack: f.rack,
    wpos: f.wpos,
    fileWord: f.fileWord,
    warOnly: f.warOnly,
    maint,
    ...(accTouched ? { accs: f.accs, acc: accsToText(f.accs) } : {}),
    note: f.note,
    extra: f.extra,
    state: a0?.state || 'ok',
    holder: a0?.holder,
  };
}
