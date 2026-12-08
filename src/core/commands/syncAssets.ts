// Μητρώο ↔ Δυναμολόγιο: keeps the weapon register in step with the weapon numbers of the people list.
//
// Purpose: `syncAssets(prev, next, ctx)`: when the weapon number of a person or member changes (Οπλισμός, Excel, card), the
//   real record of the old weapon in the Μητρώο stayed charged to him and the register showed two weapons while the
//   Κατάσταση οπλισμού showed one (sweep 17/11). Now it goes to whoever has that number in the people list, or it becomes
//   uncharged (no rack), with a line in the history. Second weapons (another number) are not touched.
// Does NOT: change the people list or any other part of the state; run on states without a register.
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: one `apply` for every action, so every path that changes a weapon number is covered the same way.
// Covering test: test/sweep-assets.test.ts.
import { assetCfgOf, catOf, holderText } from '../assets/assets';
import type { Asset, AssetHolder } from '../model/assets';
import type { AppState } from '../model/state';
import { weaponKey } from '../weapons/weaponKeys';
import type { Ctx } from './types';

/** Weapon number of each holder, as `p<id>` / `c<id>` → key. */
function keysOf(s: Pick<AppState, 'people' | 'cadreList'>): Map<string, string> {
  const m = new Map<string, string>();
  for (const p of s.people) {
    const k = weaponKey(p.weapon);
    if (k) m.set('p' + p.id, k);
  }
  for (const c of s.cadreList || []) {
    const k = weaponKey(c.weapon);
    if (k) m.set('c' + c.id, k);
  }
  return m;
}

/** Who has each number now in the people list (an active person wins over an inactive one). */
function ownersOf(s: Pick<AppState, 'people' | 'cadreList'>): Map<string, AssetHolder> {
  const now = new Map<string, AssetHolder>();
  for (const p of s.people) {
    const k = weaponKey(p.weapon);
    if (k && (!now.has(k) || p.active)) now.set(k, { k: 'person', pid: p.id });
  }
  for (const c of s.cadreList || []) {
    const k = weaponKey(c.weapon);
    if (k && !now.has(k)) now.set(k, { k: 'cadre', cid: c.id });
  }
  return now;
}

/** The state after the register follows the weapon numbers; the same object when nothing changed. */
export function syncAssets(prev: AppState, next: AppState, ctx: Ctx): AppState {
  if (!next.assets?.length || (prev.people === next.people && prev.cadreList === next.cadreList)) return next;
  const was = keysOf(prev);
  const cur = keysOf(next);
  const now = ownersOf(next);
  const lost = new Set([...was].filter(([h, k]) => cur.get(h) !== k).map(([h, k]) => h + '|' + k));
  if (!lost.size) return next;
  const cfg = assetCfgOf(next.settings);
  let log = next.assetLog || [];
  let changed = false;
  const assets = next.assets.map((a) => {
    const h = a.holder;
    if (
      a.gone ||
      !h ||
      (h.k !== 'person' && h.k !== 'cadre') ||
      (catOf(cfg, a.cat) && catOf(cfg, a.cat)!.kind !== 'weapon')
    )
      return a;
    const k = weaponKey(a.no);
    if (!lost.has((h.k === 'person' ? 'p' + h.pid : 'c' + h.cid) + '|' + k)) return a;
    const to = now.get(k);
    const x: Asset = { ...a };
    delete x.rack;
    delete x.wpos;
    if (to) x.holder = to;
    else delete x.holder;
    changed = true;
    log = [
      ...log,
      {
        id: 'e' + ctx.newId(),
        aid: a.id,
        date: ctx.today,
        what: 'assign',
        text: to
          ? 'χρεώθηκε σε ' + holderText(next, to) + ' (από τον Οπλισμό)'
          : 'έγινε αχρέωτο (άλλαξε ο αριθμός όπλου στον Οπλισμό)',
      },
    ];
    return x;
  });
  return changed ? { ...next, assets, assetLog: log } : next;
}
