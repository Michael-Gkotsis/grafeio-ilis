// The reader of the stored κατόψεις of the weapons room (kv «weaponPlans»).
//
// Purpose: `readWeaponPlans`: never throws; drops junk and repeats and clamps sizes and rack numbers.
// Does NOT: judge the places (commands) or match weapons (places.ts).
// Owner layer: core/armory (pure: no fs, no Electron, no React).
// Why: the data is additive, so a newer version may have written pieces and fields this one does not know: they are kept.
// Covering test: test/weapon-plan.test.ts.
import type { RackItem, WeaponPlan } from '../model/weaponPlan';
import { normRack } from '../weapons/weaponKeys';

/** The limits of a room: a side in cm, the number of pieces, places of a side and the first number. */
export const WEAPON_LIMITS = { min: 150, max: 3000, items: 200, per: 100, from: 999 } as const;

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const clamp = (n: number, min: number, max: number): number => Math.min(max, Math.max(min, Math.round(n)));

/** The rack fields of a piece that are right. */
function rackFields(raw: Record<string, unknown>): Partial<RackItem> {
  const { rack, sides, per, from } = raw;
  const letter = typeof rack === 'string' ? normRack(rack) : '';
  return {
    ...(letter && { rack: letter }),
    ...((sides === 1 || sides === 2) && { sides }),
    ...(isNum(per) && { per: clamp(per, 1, WEAPON_LIMITS.per) }),
    ...(isNum(from) && { from: clamp(from, 1, WEAPON_LIMITS.from) }),
  };
}

/** One piece, or null when it has no id, kind or size. */
function readItem(raw: unknown): RackItem | null {
  if (!isObj(raw)) return null;
  const { id, k, x, y, w, h, r, no, label, rack, sides, per, from, ...rest } = raw;
  if (typeof id !== 'string' || !id || typeof k !== 'string' || !k) return null;
  if (!isNum(x) || !isNum(y) || !isNum(w) || !isNum(h)) return null;
  return {
    ...rest,
    id,
    k,
    x: clamp(x, 0, WEAPON_LIMITS.max),
    y: clamp(y, 0, WEAPON_LIMITS.max),
    w: clamp(w, 1, WEAPON_LIMITS.max),
    h: clamp(h, 1, WEAPON_LIMITS.max),
    ...((r === 90 || r === 180 || r === 270) && { r }),
    ...(typeof no === 'string' && no.trim() && { no: no.trim() }),
    ...(typeof label === 'string' && label && { label }),
    ...rackFields({ rack, sides, per, from }),
  };
}

/** One room, or null when it has no id or size. */
function readPlan(raw: unknown): WeaponPlan | null {
  if (!isObj(raw)) return null;
  const { id, name, w, h, items, ...rest } = raw;
  if (typeof id !== 'string' || !id || !isNum(w) || !isNum(h)) return null;
  const seen = new Set<string>();
  const list = (Array.isArray(items) ? items : []).flatMap((x) => {
    const it = readItem(x);
    if (!it || seen.has(it.id)) return [];
    seen.add(it.id);
    return [it];
  });
  return {
    ...rest,
    id,
    name: typeof name === 'string' ? name.trim() : '',
    w: clamp(w, WEAPON_LIMITS.min, WEAPON_LIMITS.max),
    h: clamp(h, WEAPON_LIMITS.min, WEAPON_LIMITS.max),
    items: list.slice(0, WEAPON_LIMITS.items),
  };
}

/** The rooms of the stored value: never throws. A repeated id is dropped (the first stays). */
export function readWeaponPlans(x: unknown): WeaponPlan[] {
  if (!Array.isArray(x)) return [];
  const ids = new Set<string>();
  return x.flatMap((raw) => {
    const p = readPlan(raw);
    if (!p || ids.has(p.id)) return [];
    ids.add(p.id);
    return [p];
  });
}
