// What the two printed papers of the weapons room say: «ΣΧΕΔΙΟ ΟΠΛΑΠΟΘΗΚΗΣ» and the list of one rack.
//
// Purpose: `WeaponPaper` (what the user chose), `armoryNow` (the places of the state), `roomTable` (one row for each rack
//   and «ΣΥΝΟΛΟ»), `rackPages` (one row for each place, cut in pages) and `lostText` (the weapons no paper has).
// Does NOT: draw the picture (renderer/pages/weapons/model/plan/paperSvg.ts), lay out a sheet (paperLayout.ts,
//   main/excelArmory.ts) or mark a weapon that is out: the paper says where each weapon belongs.
// Owner layer: core/armory (pure: no fs, no Electron, no React).
// Why: the window, the picture and the Excel must say the same names and numbers. All texts are CAPITALS.
// @decision Michael 1/1/2027: «Build it as drawn» (the two papers of the approved page).
// Covering test: test/weapon-paper.test.ts.
import { registry } from '../assets/assets';
import { nowReader } from '../assets/weaponNow';
import type { ISODate } from '../lib/dates';
import { upper } from '../lib/text';
import { roomPaperWord } from '../model/roomNames';
import type { AppState } from '../model/state';
import type { WeaponPlan } from '../model/weaponPlan';
import { weaponInfo } from '../weapons/weaponInfo';
import { seatTxt } from '../weapons/weaponKeys';
import { armoryOf, planWeapons, type Armory, type PlanWeapon, type RackView } from './places';
import { rackName } from './words';

/** What the user asks to print. */
export type WeaponWhat = 'room' | 'rack';

/**
 * One print job of the weapons room. `keys` = ids of rooms for 'room', {@link rackId}s for 'rack'. `day` = the day on the
 * paper. `pics` = the drawings as base64 PNG (no prefix), one for each room of a 'room' job.
 */
export interface WeaponPaper {
  what: WeaponWhat;
  keys: string[];
  day: ISODate;
  pics?: { plan: string; png: string }[];
}

/** The title of the drawing. */
export const ROOM_TITLE = 'ΣΧΕΔΙΟ ΟΠΛΑΠΟΘΗΚΗΣ';
/** Rows of a rack on one page of A4 portrait. */
export const PAGE_ROWS = 30;

/** The key of a rack in a print job. */
export const rackId = (r: RackView): string => r.planId + '|' + r.item.id;

/**
 * Every place of the κατόψεις with its weapon, as the register says it.
 * @param hm the hour «HH:MM» the state of a weapon is read at; the papers do not show it
 */
export function armoryNow(s: AppState, day: ISODate, hm: string): Armory {
  return armoryOf(s.weaponPlans ?? [], planWeapons(s, registry(s), nowReader(s, weaponInfo(s, day, hm))));
}

/** One rack in the table beside the drawing. */
export interface RackRow {
  name: string;
  places: number;
  weapons: number;
  free: number;
}

export interface RoomTable {
  rows: RackRow[];
  total: RackRow;
}

/** «ΟΠΛΟΒΑΣΤΟΣ Α | 30 | 28 | 2» for each rack of the room, and «ΣΥΝΟΛΟ». */
export function roomTable(a: Armory, plan: WeaponPlan): RoomTable {
  const rows = a.racks
    .filter((r) => r.planId === plan.id)
    .map((r) => ({ name: upper(rackName(r.item)), places: r.places, weapons: r.weapons, free: r.free }));
  const sum = (k: 'places' | 'weapons' | 'free') => rows.reduce((n, r) => n + r[k], 0);
  return { rows, total: { name: 'ΣΥΝΟΛΟ', places: sum('places'), weapons: sum('weapons'), free: sum('free') } };
}

/** One line of the list of a rack. An empty place has only `at`. */
export interface PlaceRow {
  at: string;
  no: string;
  rank: string;
  name: string;
  room: string;
}

/** One page of a rack. */
export interface RackPage {
  title: string;
  rows: PlaceRow[];
}

function placeRow(s: Pick<AppState, 'settings'>, at: string, w?: PlanWeapon): PlaceRow {
  const h = w?.holder;
  return {
    at,
    no: upper(w?.weapon ?? ''),
    rank: upper(h?.rank ?? ''),
    name: h ? upper(h.name) : w?.other ? 'ΣΕ ΑΛΛΗ ΜΟΝΑΔΑ Ή ΠΡΟΣΩΠΟ' : '',
    room: roomPaperWord(s.settings, h?.room),
  };
}

/**
 * The pages of one rack: each side of a double rack starts a page, at most {@link PAGE_ROWS} rows each. Two weapons that
 * say the same place give two rows. With more than one page the title says which places it has: «ΔΙΠΛΟΣ Γ (31–60)».
 */
export function rackPages(s: Pick<AppState, 'settings'>, r: RackView): RackPage[] {
  const name = upper(rackName(r.item));
  const parts = r.sides.flatMap((side) => {
    const rows = side.flatMap((slot) =>
      [slot.w, ...(slot.rest ?? [])].map((w) => ({
        no: slot.no,
        row: placeRow(s, upper(seatTxt(r.item.rack, slot.no)), w),
      })),
    );
    return Array.from({ length: Math.ceil(rows.length / PAGE_ROWS) }, (_, i) =>
      rows.slice(i * PAGE_ROWS, (i + 1) * PAGE_ROWS),
    );
  });
  return parts.map((part) => ({
    title: parts.length > 1 ? `${name} (${part[0]!.no}–${part[part.length - 1]!.no})` : name,
    rows: part.map((x) => x.row),
  }));
}

/** The warning about the weapons that are on no paper, or '' when every weapon has a place on a κάτοψη. */
export function lostText(a: Armory): string {
  const n = a.noPlace.length + a.off.length;
  if (!n) return '';
  return n === 1
    ? '1 όπλο δεν έχει θέση στην κάτοψη και δεν είναι στο χαρτί.'
    : `${n} όπλα δεν έχουν θέση στην κάτοψη και δεν είναι στο χαρτί.`;
}
