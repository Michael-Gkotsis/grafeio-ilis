// Weapons and vehicles of an office as counts.
//
// Purpose: the types `Gear`, `WeaponGear`, `VehicleGear` and `PlacesGear`.
// Does NOT: count them (core/assets/gear.ts, core/armory/placesGear.ts). Never stored.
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
/** The places of the weapons room: the counts of the office's own «Κάτοψη» on a day and hour. */
export interface PlacesGear {
  rooms: number;
  places: number;
  /** All weapons of the register. */
  weapons: number;
  /** Weapons out now, also those with no place. */
  out: number;
  /** Free places. */
  free: number;
  /** Weapons with no place on a plan. */
  loose: number;
}
export interface Gear {
  weapons: WeaponGear[];
  vehicles: VehicleGear[];
  /** Missing when no hour was given. */
  places?: PlacesGear;
}
