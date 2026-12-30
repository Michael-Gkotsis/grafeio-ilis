// Weapons and vehicles of an office as counts.
//
// Purpose: the types `Gear`, `WeaponGear` and `VehicleGear`.
// Does NOT: count them (core/assets/gear.ts). Never stored.
// Owner layer: core/model (types only). Why: `JoinedPart` carries them, and a type in core/assets would close an import loop.
// Covering test: test/levels-total-gear.test.ts.

/** One weapon type. */
export interface WeaponGear {
  name: string;
  total: number;
  held: number;
  free: number;
  repair: number;
}
/** One vehicle category. */
export interface VehicleGear {
  name: string;
  total: number;
  avail: number;
  repair: number;
  immobile: number;
  due: number;
}
export interface Gear {
  weapons: WeaponGear[];
  vehicles: VehicleGear[];
}
