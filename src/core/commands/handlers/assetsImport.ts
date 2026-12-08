// Handler: the import of the weapons file of ANOTHER unit into the register and the people list.
//
// Purpose: `handleImportWeapons` puts the main weapon of a person or member into the people list (only when he has none) and
//   makes new records of the register; what exists already (the same `weaponKey`) is never changed.
// Does NOT: read the file or plan the import (core/excel-in/weaponUnitPlan.ts does) or ask the user.
// Owner layer: core/commands (pure: no fs, no Electron, no React); imports core/assets, core/weapons and core/model.
// Why: ported from main (#373, `importWeapons` in commands.ts). The main weapon stays in Person.weapon/wtype/rack/wpos (one holder,
//   not two truths), so it goes through the same command as the screen «Οπλισμός» (`setWeapons`).
// Covering test: test/weapon-unit.test.ts.
import { cleanAsset, registry } from '../../assets/assets';
import type { WeaponApply } from '../../excel-in/weaponUnitPlan';
import type { AppState } from '../../model/state';
import { normWeapon, weaponKey } from '../../weapons/weaponKeys';
import { run } from '../run';
import type { CommandOf, Ctx, Result } from '../types';
import { assetEvent } from './assetsKit';

/** The main weapon of a person: through `setWeapons`; the type, the rack and the seat only if he has none. */
function primaryOfPerson(st: AppState, p: WeaponApply['primary'][number], pid: number, ctx: Ctx): AppState {
  const x = st.people.find((q) => q.id === pid);
  if (!x || weaponKey(x.weapon)) return st;
  const change = {
    pid,
    weapon: p.weapon,
    ...(p.wtype && !x.wtype ? { wtype: p.wtype } : {}),
    ...(p.rack && !x.rack ? { rack: p.rack } : {}),
    ...(p.wpos && !x.wpos ? { wpos: p.wpos } : {}),
  };
  return run(st, { t: 'setWeapons', changes: [change], what: 'αρχείο οπλισμού' }, ctx).state;
}

/** The main weapon of a member of the cadre: written into his record; the type, the rack and the seat only if he has none. */
function primaryOfCadre(st: AppState, p: WeaponApply['primary'][number], cid: string): AppState {
  const x = st.cadreList.find((q) => q.id === cid);
  if (!x || weaponKey(x.weapon)) return st;
  const put = {
    weapon: p.weapon,
    ...(p.wtype && !x.wtype ? { wtype: normWeapon(p.wtype) } : {}),
    ...(p.rack && !x.rack ? { rack: p.rack } : {}),
    ...(p.wpos && !x.wpos ? { wpos: p.wpos } : {}),
  };
  return { ...st, cadreList: st.cadreList.map((q) => (q === x ? { ...q, ...put } : q)) };
}

/** Handler of `importWeapons`: nothing that exists already changes (the same number is skipped, another main weapon is skipped). */
export function handleImportWeapons(s: AppState, c: CommandOf<'importWeapons'>, ctx: Ctx): Result {
  let st = s;
  let prim = 0;
  let added = 0;
  const list = [...(s.assets || [])];
  const log = [...(s.assetLog || [])];
  const have = new Set(
    registry(s)
      .filter((r) => !r.a.gone)
      .map((r) => weaponKey(r.a.no)),
  );
  for (const p of c.apply.primary) {
    const key = weaponKey(p.weapon);
    if (!key || have.has(key)) continue;
    const next = p.owner.k === 'person' ? primaryOfPerson(st, p, p.owner.pid, ctx) : primaryOfCadre(st, p, p.owner.cid);
    if (next === st) continue;
    st = next;
    have.add(key);
    prim++;
    if (p.rec) {
      // a main weapon with a box, a store, a barrel or a note: a record with the same number joins the row of the people list
      const x = cleanAsset({ ...p.rec, holder: p.owner }, 'a' + ctx.newId());
      list.push(x);
      log.push(assetEvent(ctx, x.id, c.date, 'note', 'καταχωρήθηκε από αρχείο οπλισμού'));
    }
  }
  for (const a of c.apply.assets) {
    const key = weaponKey(a.no);
    if (!key || !a.cat || have.has(key)) continue;
    const x = cleanAsset(a, 'a' + ctx.newId());
    list.push(x);
    have.add(key);
    added++;
    log.push(assetEvent(ctx, x.id, c.date, 'note', 'καταχωρήθηκε από αρχείο οπλισμού'));
  }
  if (!prim && !added) return { state: s, text: '', files: [] };
  return {
    state: { ...st, assets: list, assetLog: log },
    text: `Μητρώο: εισαγωγή από αρχείο οπλισμού ${c.source} (${prim} κύρια όπλα στο Δυναμολόγιο, ${added} νέες εγγραφές)`,
    files: [],
  };
}
