// Which weapon is in which place of the weapons room.
//
// Purpose: `armoryOf` = every place of every rack of the κατόψεις with its state and holder, the weapons with no place
//   (`noPlace`), the weapons whose letter or number is on no plan (`off`) and the totals.
// Does NOT: write anything, or decide who may go out (core/weapons).
// Owner layer: core/armory (pure: no fs, no Electron, no React).
// Why: a place is never stored with a weapon. The weapons are the weapon rows of the register (`registry`), so a
//   soldier's, a στέλεχος's and an unassigned weapon all show, and what a weapon does now is `nowReader`, as in the
//   register. Maps are built once.
// Covering test: test/weapon-plan.test.ts, test/weapon-plan-perf.test.ts.
import { holderParts, type AssetRow } from '../assets/assets';
import type { AssetNow } from '../assets/weaponNow';
import type { RackItem, WeaponPlan } from '../model/weaponPlan';
import type { AppState } from '../model/state';
import { rackKey, seatKey, weaponKey } from '../weapons/weaponKeys';
import { isWeaponCat, weaponCats } from '../weapons/weaponInfo';
import { placeNumbers } from './pieces';

/** Who a weapon is charged to. `pid` = the seat id of a soldier or a στέλεχος (what a tick and `weaponOut` take). */
export interface SlotHolder {
  pid?: number;
  /** Set for a στέλεχος. */
  cid?: string;
  rank: string;
  name: string;
  /** The θάλαμος of a soldier. */
  room?: number | null;
}

/** One weapon of the room, placed or not. */
export interface PlanWeapon {
  /** The key of its register row. */
  assetKey: string;
  weapon: string;
  type: string;
  rack: string;
  wpos: string;
  out: boolean;
  /** Why it is not in its place, or what is wrong with it; '' else. */
  why: string;
  holder?: SlotHolder;
  /** Charged to another unit or a person outside the unit. */
  other?: true;
}

/** One place of a rack. `more` = how many other weapons say the same place, `rest` = those weapons. */
export interface WeaponSlot {
  no: number;
  key: string;
  state: 'in' | 'out' | 'free';
  w?: PlanWeapon;
  more?: number;
  rest?: PlanWeapon[];
}

/** One rack piece with its places, side by side. */
export interface RackView {
  planId: string;
  item: RackItem;
  sides: WeaponSlot[][];
  places: number;
  weapons: number;
  out: number;
  free: number;
}

/** The whole room data. */
export interface Armory {
  racks: RackView[];
  noPlace: PlanWeapon[];
  off: PlanWeapon[];
  /** All weapons of the register. */
  all: number;
}

/** The weapons of the register, each with its holder and what it does now. */
export function planWeapons(
  s: Pick<AppState, 'people' | 'cadreList' | 'settings'>,
  rows: AssetRow[],
  now: (r: AssetRow) => AssetNow,
): PlanWeapon[] {
  const cats = weaponCats(s);
  const people = new Map(s.people.map((p) => [p.id, p]));
  const cadre = new Map((s.cadreList || []).map((c) => [c.id, c]));
  const holderOf = (r: AssetRow): SlotHolder | undefined => {
    const h = r.a.holder;
    if (h?.k === 'person') {
      const p = people.get(h.pid);
      return { pid: h.pid, ...holderParts(s, h), room: p?.room };
    }
    if (h?.k === 'cadre') return { cid: h.cid, pid: cadre.get(h.cid)?.pid, ...holderParts(s, h) };
    return undefined;
  };
  return rows
    .filter((r) => (r.cat ? r.cat.kind === 'weapon' : isWeaponCat(cats, r.a.cat)) && weaponKey(r.a.no))
    .map((r) => {
      const n = now(r);
      const holder = holderOf(r);
      const other = r.a.holder?.k === 'unit' || r.a.holder?.k === 'ext';
      return {
        assetKey: r.key,
        weapon: r.a.no,
        type: r.a.type || '',
        rack: r.a.rack || '',
        wpos: r.a.wpos || '',
        out: n.k === 'out' || n.k === 'away' || n.k === 'repair',
        why: n.k === 'in' ? '' : n.why || n.word,
        ...(holder && { holder }),
        ...(other && { other: true as const }),
      };
    });
}

// «05» is place 5 of the rack, as the number on the paper says it
const placeKey = (w: PlanWeapon): string => seatKey(w.rack, w.wpos.trim().replace(/^0+(?=\d+$)/, ''));

/** The weapons by seat (rack letter and place number). */
function bySeatKey(list: PlanWeapon[]): Map<string, PlanWeapon[]> {
  return list.reduce((m, w) => {
    const k = placeKey(w);
    if (!k) return m;
    const at = m.get(k);
    if (at) at.push(w);
    else m.set(k, [w]);
    return m;
  }, new Map<string, PlanWeapon[]>());
}

/** One rack with what is in it; `used` gets the keys it took. */
function rackView(planId: string, item: RackItem, at: Map<string, PlanWeapon[]>, used: Set<string>): RackView {
  const view: RackView = { planId, item, sides: [], places: 0, weapons: 0, out: 0, free: 0 };
  view.sides = placeNumbers(item).map((side) =>
    side.map((no): WeaponSlot => {
      const key = seatKey(item.rack, String(no));
      const list = key && !used.has(key) ? (at.get(key) ?? []) : [];
      if (key) used.add(key);
      view.places++;
      const w = list[0];
      if (!w) {
        view.free++;
        return { no, key, state: 'free' };
      }
      view.weapons += list.length;
      const out = list.filter((x) => x.out).length;
      view.out += out;
      const rest = list.slice(1);
      return { no, key, state: w.out ? 'out' : 'in', w, ...(rest.length && { more: rest.length, rest }) };
    }),
  );
  return view;
}

/** The weapons in the places of the plans. */
export function armoryOf(plans: WeaponPlan[], weapons: PlanWeapon[]): Armory {
  const at = bySeatKey(weapons);
  const used = new Set<string>();
  const racks = plans.flatMap((p) =>
    p.items.filter((i) => rackKey(i.rack) && placeNumbers(i).length).map((i) => rackView(p.id, i, at, used)),
  );
  const noPlace: PlanWeapon[] = [];
  const off: PlanWeapon[] = [];
  for (const w of weapons) {
    const k = placeKey(w);
    if (!k) noPlace.push(w);
    else if (!used.has(k)) off.push(w);
  }
  return { racks, noPlace, off, all: weapons.length };
}
