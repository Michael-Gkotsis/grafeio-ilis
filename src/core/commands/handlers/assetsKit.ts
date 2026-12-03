// Shared helpers of the register commands: find the record a command works on, put it back, write the history line.
//
// Purpose: `target` (the real record, or the virtual row that becomes a record with the first change), `putAsset`,
//   `assetEvent` and `assetLabel`.
// Does NOT: run a command (assets.ts, assetsVeh.ts) or know the screen.
// Owner layer: core/commands (pure: no fs, no Electron, no React); imports core/assets and core/model.
// Why: ported from main (#346–#348). Every change of the register is a command (undo) and writes an event to the
//   history of the record.
// Covering tests: test/assets.test.ts, test/vehicles.test.ts.
import type { ISODate } from '../../lib/dates';
import { cleanAsset, registry } from '../../assets/assets';
import type { Asset, AssetEvent } from '../../model/assets';
import type { AppState } from '../../model/state';
import type { Ctx } from '../types';

/** The name of a record in the history: type and number. */
export const assetLabel = (a: Asset): string => [a.type, a.no].filter(Boolean).join(' ');

/** One new event of the history of a record. */
export const assetEvent = (
  ctx: Ctx,
  aid: string,
  date: ISODate,
  what: AssetEvent['what'],
  text?: string,
  more?: Pick<AssetEvent, 'litres' | 'km'>,
): AssetEvent => ({ id: 'e' + ctx.newId(), aid, date, what, ...(text ? { text } : {}), ...(more || {}) });

/**
 * The record a command changes: the real one, or the virtual row (`base`, from the people list) that becomes a record now
 * (same number, holder, type, rack). `cur` is set only for a real record.
 */
export function assetTarget(
  s: AppState,
  c: { id: string; base?: Asset },
  ctx: Ctx,
): { cur: Asset | undefined; a0: Asset; linkOf: () => ReturnType<typeof registry>[number]['link'] } {
  const cur = (s.assets || []).find((x) => x.id === c.id);
  if (!cur && !(c.base && c.base.id === c.id)) throw new Error('Δεν βρέθηκε η εγγραφή');
  return {
    cur,
    a0: cur || cleanAsset({ ...c.base! }, 'a' + ctx.newId()),
    linkOf: () => registry(s).find((r) => r.key === c.id)?.link,
  };
}

/** The state with the record `a` put back (replaced, or added when it was virtual) and, if given, one more event. */
export function putAsset(s: AppState, cur: Asset | undefined, a: Asset, e?: AssetEvent): AppState {
  const list = s.assets || [];
  return {
    ...s,
    assets: cur ? list.map((y) => (y.id === cur.id ? a : y)) : [...list, a],
    assetLog: e ? [...(s.assetLog || []), e] : s.assetLog,
  };
}
