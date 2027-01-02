// Weapons: who has a weapon, who is out of the rack and why, and the filters of the screen «Οπλισμός».
//
// Purpose: the filters (`WEAPON_FILTERS`, `weaponMatch`), the picture of a day (`WeaponInfo`, `ArmInfo`, `weaponInfo`),
//   the open moves (`openMoves`), the people who are out and the reasons (`isOut`, `outPeople`, `outReasonOf`,
//   `outReasons`, `AUTO_KEY`), the texts (`moveOutTxt`, `armTxt`, `inOutText`) and the people with the same weapon or
//   seat (`sameWeapon`, `sameRack`).
// Does NOT: write the Excel file (weaponSheets.ts builds the rows), save anything, or block anything: the same number
//   on two people, a weapon on an unarmed person or on a person out of force show as filters and warnings.
// Owner layer: core/weapons (no fs, no Electron, no React); imports core/people, core/duty and armed.ts.
// Why: out of the rack is whoever has an armed duty (sentry, weapon-keeper, ΤΑΕ, an armed duty of your own), with the
//   seat as the reason. The screen, the header, the chips and the Excel count the same people, so they use one
//   `WeaponInfo`.
// Covering tests: test/weapons.test.ts, test/weaponView.test.ts, test/armed.test.ts.
import { dm, type ISODate } from '../lib/dates';
import { upper } from '../lib/text';
import { blocksOf } from '../model/settingsAccess';
import type { AppState } from '../model/state';
import type { Person } from '../model/person';
import type { WeaponMove } from '../model/records';
import { armedLive, armedRows, armWhen, type ArmRow, type ArmState } from './armed';
import { siIsUnarmed } from '../people/si';
import { normWeapon, rackKey, seatKey, weaponKey } from './weaponKeys';
import type { WeaponFilter } from '../model/lists';
export type { WeaponFilter } from '../model/lists';

/** The filters of the screen: key, label, name of the Excel sheet, help text. */
export const WEAPON_FILTERS: [WeaponFilter, string, string, string][] = [
  ['all', 'Όλοι', 'ΟΠΛΙΣΜΟΣ', 'Όλοι σε δύναμη'],
  ['with', 'Με όπλο', 'ΜΕ ΟΠΛΟ', 'Σε δύναμη, με αριθμό όπλου'],
  [
    'out',
    'Εκτός οπλοβαστού',
    'ΕΚΤΟΣ ΟΠΛΟΒΑΣΤΟΥ',
    'Το όπλο τους βγήκε με λόγο (ΕΚΠ, βολή…) και δεν μπήκε ακόμα, ή έχουν ένοπλη υπηρεσία τη μέρα',
  ],
  [
    'away',
    'Απόντα',
    'ΑΠΟΝΤΑ',
    'Το όπλο το έχουν μαζί τους σε υπηρεσία εκτός στρατοπέδου (στήλη απόντων της ΗΚΑΙ): δεν είναι στον οπλοβαστό, μετρά απόν και όχι εκτός',
  ],
  ['without', 'Χωρίς όπλο', 'ΧΩΡΙΣ ΟΠΛΟ', 'Σε δύναμη, ένοπλοι κατά τη Σ.Ι., χωρίς αριθμό όπλου'],
  [
    'unarmed',
    'Άοπλοι με όπλο',
    'ΑΟΠΛΟΙ ΜΕ ΟΠΛΟ',
    'Άοπλοι κατά τη Σ.Ι. (Ι3 ΧΩΡΙΣ ΟΠΛΟ, Ι4 ή ό,τι όρισες στις Ρυθμίσεις › Σ.Ι.) που έχουν όπλο',
  ],
  ['dup', 'Ίδιος αριθμός', 'ΙΔΙΟΣ ΑΡΙΘΜΟΣ', 'Ο ίδιος αριθμός όπλου ή η ίδια θέση οπλοβαστού σε δύο ή περισσότερους'],
  ['return', 'Να παραδώσουν', 'ΝΑ ΠΑΡΑΔΩΣΟΥΝ', 'Εκτός δύναμης που έχουν ακόμα όπλο'],
];

/** The picture of the weapons for a day (or for now), computed once and shared by the screen and the Excel. */
export interface WeaponInfo {
  /** Unarmed by the Σ.Ι. (permanently, not the ΕΑ/ΕΟ of the day). */
  unarmed: Set<number>;
  /** weaponKey → those who have this weapon (also those out of force, since they did not hand it in). */
  holders: Map<string, Person[]>;
  /** seatKey (rack + seat) → those who have this seat (only those in force). */
  racks: Map<string, Person[]>;
  /**
   * Away: on a duty outside the camp (`BlockDef.hkCol` in an absent column), pid → «ΥΠΗΡΕΣΙΑ ΦΥΛΑΚΙΟ ΠΟΤΑΜΟΥ 14:00–14:00».
   * Never also in `out`.
   */
  away: Map<number, string>;
  /** pid → the name of that duty in capitals («ΦΥΛΑΚΙΟ ΠΟΤΑΜΟΥ»), for the Μητρώο οπλισμού. */
  awayName: Map<number, string>;
  /** Out of the rack because of an armed duty: pid → «Σκοπός 3ης (α) 15:45–18:15» (now, or all numbers of the day). */
  out: Map<number, string>;
  /** Left the rack (Έξοδος όπλων) and not back yet: pid → the move. */
  moves: Map<number, WeaponMove>;
  /** The weapon is «Προς επισκευή» or in «Ακινησία» in the Μητρώο (sweep 17/11): pid → «ΠΡΟΣ ΕΠΙΣΚΕΥΗ: reason». */
  repair: Map<number, string>;
  /** The armed duties per number (armed.ts). */
  arm: ArmInfo;
}
/**
 * Armed duties (Michael, 24/10): live = judged by the time (today); otherwise all the numbers of the day with their
 * hours. cur: the owner of the weapon → the row that runs (for a day: the first); next/prev: the next/previous one
 * (live only); holding: «of the post», who holds the weapon of somebody else now.
 * @decision Michael 24/10: armed duties are judged by the time when the day is today.
 */
export interface ArmInfo {
  live: boolean;
  rows: ArmRow[];
  cur: Map<number, ArmRow>;
  next: Map<number, ArmRow>;
  prev: Map<number, ArmRow>;
  holding: Map<number, ArmRow>;
}
const NO_ARM: ArmInfo = { live: false, rows: [], cur: new Map(), next: new Map(), prev: new Map(), holding: new Map() };
// The exits without an entry, per person (the most recent one)
const openIdx = new WeakMap<WeaponMove[], Map<number, WeaponMove>>();
/** The exits without an entry, per person (the most recent one); the result is cached per log array. */
export function openMoves(log: WeaponMove[] | undefined): Map<number, WeaponMove> {
  if (!log) return new Map();
  let m = openIdx.get(log);
  if (!m) {
    m = new Map();
    for (const x of log)
      if (!x.inDay) {
        const o = m.get(x.pid);
        if (!o || o.outDay + o.outTime < x.outDay + x.outTime) m.set(x.pid, x);
      }
    openIdx.set(log, m);
  }
  return m;
}
/** «ΕΚΠ από 18/10 08:15». */
export const moveOutTxt = (m: WeaponMove) => m.reason + ' από ' + dm(m.outDay) + ' ' + m.outTime;
/** Is the weapon of `pid` out of the rack (a move, an armed duty or a duty outside the camp)? */
export const isOut = (info: WeaponInfo, pid: number) =>
  info.moves.has(pid) || info.repair.has(pid) || info.out.has(pid) || info.away.has(pid);
/** Only «ΑΠΩΝ»: the weapon is with a duty outside the camp, and no move or repair holds it out. */
export const isAbsent = (info: WeaponInfo, pid: number) =>
  info.away.has(pid) && !info.moves.has(pid) && !info.repair.has(pid);
/**
 * Is `p` out: a move that has not come back counts whoever had the weapon (also a man who left or was deleted);
 * repair and armed duties only for those in force.
 */
export const isHeldOut = (info: WeaponInfo, p: Pick<Person, 'id' | 'active'>) =>
  info.moves.has(p.id) || (p.active && isOut(info, p.id));
/**
 * Those who are out: a move or an armed duty, once each. The Excel sheets and the report values count from here (a man
 * on an armed duty with no weapon number is in this list: his row says «Χωρίς όπλο»). The deleted men come from
 * `goneOut`.
 */
export const outPeople = (people: Person[], info: WeaponInfo) => people.filter((p) => isHeldOut(info, p));
/**
 * Is a WEAPON out for `p`? A move always has a weapon; an armed duty (or a duty outside the camp) takes a weapon out
 * only when the owner has a number (P-112 a: «Χωρίς όπλο» is not a weapon out).
 */
export const weaponOutOf = (info: WeaponInfo, p: Person) =>
  isHeldOut(info, p) && (info.moves.has(p.id) || !!weaponKey(p.weapon));
/** The weapons out now (moves and armed duties, once each): what the screen header, the chips and «Σήμερα» count. */
export const weaponsOut = (people: Person[], info: WeaponInfo) => people.filter((p) => weaponOutOf(info, p));
/** Deleted people (`gone`) whose weapon is still out: they are in no list of people, the counts add them. */
export const goneOut = (s: Partial<Pick<AppState, 'gone' | 'weaponLog'>>): Person[] => {
  if (!s.gone?.length) return [];
  const open = openMoves(s.weaponLog);
  return s.gone.filter((p) => open.has(p.id));
};
/** The absent part of `weaponsOut`, for the header «N εκτός, εκ των οποίων M απόντα». */
export const awayPeople = (people: Person[], info: WeaponInfo) =>
  people.filter((p) => p.active && isAbsent(info, p.id) && !!weaponKey(p.weapon));
/** The others out (not absent), with a weapon. */
export const exOutPeople = (people: Person[], info: WeaponInfo) =>
  people.filter((p) => weaponOutOf(info, p) && !(p.active && isAbsent(info, p.id)));
/**
 * The reason shown for each person who is out: the manual one (as written) or AUTO_KEY for an armed duty without a
 * move (the move wins, it counts once).
 */
export const AUTO_KEY = '@auto';
/** The reason of a weapon that is with a duty outside the camp («ΑΠΩΝ»). */
export const AWAY_KEY = '@away';
/** The reason shown for a weapon that is in repair or immobile in the Μητρώο. */
export const REPAIR_KEY = 'ΠΡΟΣ ΕΠΙΣΚΕΥΗ';
/** The reason of `pid`: the manual one, `AUTO_KEY` for an armed duty, or empty when the weapon is in. */
export const outReasonOf = (info: WeaponInfo, pid: number) =>
  info.moves.get(pid)?.reason ??
  (info.repair.has(pid) ? REPAIR_KEY : info.away.has(pid) ? AWAY_KEY : info.out.has(pid) ? AUTO_KEY : '');
/** The reasons with a count: by count (most first), `AUTO_KEY` last. */
export function outReasons(people: Person[], info: WeaponInfo): [string, number][] {
  const n = new Map<string, number>();
  for (const p of exOutPeople(people, info)) {
    const r = outReasonOf(info, p.id);
    n.set(r, (n.get(r) || 0) + 1);
  }
  return [...n].sort(
    (a, b) => Number(a[0] === AUTO_KEY) - Number(b[0] === AUTO_KEY) || b[1] - a[1] || a[0].localeCompare(b[0]),
  );
}
/**
 * «Σκοπός 3ης (α) 15:45–18:15»: the number that runs; for a day all the numbers of the owner (in «of the post» from the
 * first exit to the last entry).
 */
export function armTxt(rows: ArmRow[]): string {
  return rows[0].label + ' ' + armHours(rows);
}
/** The hours of the rows of one owner. */
export const armHours = (rows: ArmRow[]): string =>
  rows[0].mode === 'post' ? armWhen({ out: rows[0].out, in: rows[rows.length - 1].in }) : rows.map(armWhen).join(', ');
/** «ΥΠΗΡΕΣΙΑ ΦΥΛΑΚΙΟ ΠΟΤΑΜΟΥ 14:00–14:00»: the name of the duty (not of the post), same hours as «ΕΚΤΟΣ». */
export const awayTxt = (rows: ArmRow[]): string =>
  'ΥΠΗΡΕΣΙΑ ' + upper(rows[0].away || rows[0].label) + ' ' + armHours(rows);
// Armed duties: with now («ΩΩ:ΛΛ», d is today) those out at this moment; without, those with a number on day d
function armInfo(st: ArmState, d: ISODate, now?: string): ArmInfo {
  if (now) return { live: true, ...armedLive(st, d, now) };
  const rows = armedRows(st, d);
  const cur = new Map<number, ArmRow>();
  for (const r of rows) if (!cur.has(r.owner)) cur.set(r.owner, r);
  return { ...NO_ARM, rows, cur };
}
/**
 * The picture of the weapons. Without `d` the armed duties do not count; with `d` all the numbers of the duty day;
 * with `d` and `now` (today) only those that run now.
 */
export function weaponInfo(
  s: Pick<AppState, 'people' | 'settings'> &
    Partial<Pick<AppState, 'guards' | 'dutyLog' | 'weaponLog' | 'rules' | 'dutyFix' | 'assets' | 'statuses' | 'caps'>>,
  d?: ISODate,
  now?: string,
): WeaponInfo {
  const blocks = (blocksOf(s.settings) || s.settings.blocks).filter((b) => !b.hidden && b.kind !== 'ly');
  const unarmed = new Set<number>();
  const holders = new Map<string, Person[]>();
  const racks = new Map<string, Person[]>();
  const push = (m: Map<string, Person[]>, k: string, p: Person) => {
    const l = m.get(k);
    if (l) l.push(p);
    else m.set(k, [p]);
  };
  for (const p of s.people) {
    if (p.si && siIsUnarmed(p, blocks, s.settings.lists)) unarmed.add(p.id);
    const r = seatKey(p.rack, p.wpos);
    if (r && p.active) push(racks, r, p);
    const k = weaponKey(p.weapon);
    if (k) push(holders, k, p);
  }
  const arm = d
    ? armInfo(
        // a «Χαλαρά» armed seat asks if its man is unarmed today: that reads the people, their statuses and «Ποιος κάνει τι»
        { ...s, guards: s.guards || {}, dutyLog: s.dutyLog || {}, statuses: s.statuses || [], caps: s.caps || {} },
        d,
        now,
      )
    : NO_ARM;
  const out = new Map<number, string>();
  const away = new Map<number, string>();
  const awayName = new Map<number, string>();
  // A row of a duty outside the camp (ArmRow.away) = «ΑΠΩΝ», not «ΕΚΤΟΣ»; if the owner has both, «ΑΠΩΝ» wins.
  const put = (pid: number, l: ArmRow[]) => {
    const a = l.filter((r) => r.away);
    if (a.length) {
      away.set(pid, awayTxt(a));
      awayName.set(pid, upper(a[0].away!));
      out.delete(pid);
    } else if (!away.has(pid)) out.set(pid, armTxt(l));
  };
  if (arm.live) arm.cur.forEach((r, pid) => put(pid, [r]));
  else {
    const by = new Map<number, ArmRow[]>();
    for (const r of arm.rows) {
      const l = by.get(r.owner);
      if (l) l.push(r);
      else by.set(r.owner, [r]);
    }
    by.forEach((l, pid) => put(pid, l));
  }
  return { unarmed, holders, racks, away, awayName, out, moves: openMoves(s.weaponLog), repair: repairOf(s), arm };
}
/** The weapon categories of a settings without own categories. */
const WEAPON_CATS = ['tyfekia', 'pistolia', 'polyvola', 'antiarm', 'pyrovola'];
/** The categories made on their own for a weapon type (Λίστες › Τύποι όπλων, or an unknown type; assets.ts `assetCfgOf`) start with this. */
export const WT_CAT = 'wt:';
/** The ids of the weapon categories of the settings (the default five when there are no own categories). */
export const weaponCats = (s: Pick<AppState, 'settings'>) =>
  s.settings.assets?.cats?.length
    ? new Set(s.settings.assets.cats.filter((c) => c.kind === 'weapon').map((c) => c.id))
    : new Set(WEAPON_CATS);
/** Is category `id` a weapon category? */
export const isWeaponCat = (cats: Set<string>, id: string) => cats.has(id) || id.startsWith(WT_CAT);
/** Weapons of the Μητρώο «Προς επισκευή» or in «Ακινησία» (not deleted): they are not in the rack. Weapon categories only. */
function repairOf(s: Pick<AppState, 'people' | 'settings'> & Partial<Pick<AppState, 'assets'>>): Map<number, string> {
  const m = new Map<number, string>();
  if (!s.assets?.length) return m;
  const cats = weaponCats(s);
  const bad = new Map<string, string>();
  for (const a of s.assets)
    if (!a.gone && (a.state === 'repair' || a.state === 'immobile') && isWeaponCat(cats, a.cat)) {
      const k = weaponKey(a.no);
      if (k) bad.set(k, upper(REPAIR_KEY + (a.why ? ': ' + a.why : '')));
    }
  if (bad.size)
    for (const p of s.people) {
      const t = bad.get(weaponKey(p.weapon));
      if (t) m.set(p.id, t);
    }
  return m;
}
/** The others (in force) with the same seat (rack + seat). */
export const sameRack = (info: WeaponInfo, p: Pick<Person, 'id' | 'rack' | 'wpos'>, rack = p.rack, wpos = p.wpos) =>
  (info.racks.get(seatKey(rack, wpos)) || []).filter((x) => x.id !== p.id);
/** «(όπλο 1234)» when the weapon that is out is not the one on his card now (changed or taken while out). */
const otherNumber = (p: Person, info: WeaponInfo): string => {
  const m = info.moves.get(p.id)!;
  return weaponKey(m.weapon) === weaponKey(p.weapon) ? '' : ' (όπλο ' + normWeapon(m.weapon) + ')';
};
/**
 * «ΕΝΤΟΣ» or «ΕΚΤΟΣ: ΣΚΟΠΟΣ …»; empty for whoever has neither a weapon nor an armed duty. The exit with a reason (ΕΚΠ…)
 * comes first, then the armed duty.
 */
export const inOutText = (p: Person, info: WeaponInfo) =>
  info.moves.has(p.id)
    ? 'ΕΚΤΟΣ: ' + moveOutTxt(info.moves.get(p.id)!) + otherNumber(p, info)
    : info.repair.has(p.id)
      ? 'ΕΚΤΟΣ: ' + info.repair.get(p.id)
      : info.away.has(p.id)
        ? 'ΑΠΩΝ: ' + info.away.get(p.id)
        : info.out.has(p.id)
          ? 'ΕΚΤΟΣ: ' + info.out.get(p.id)
          : weaponKey(p.weapon) && p.active
            ? 'ΕΝΤΟΣ'
            : '';
/** The others who have the same number. */
export const sameWeapon = (info: WeaponInfo, p: Pick<Person, 'id' | 'weapon'>, weapon = p.weapon) =>
  (info.holders.get(weaponKey(weapon)) || []).filter((x) => x.id !== p.id);

/** Does the person pass the filter `f`? */
export function weaponMatch(f: WeaponFilter, p: Person, info: WeaponInfo): boolean {
  if (f === 'return') return !p.active && !!weaponKey(p.weapon);
  if (!p.active) return f === 'out' && info.moves.has(p.id);
  if (f === 'all') return true;
  if (f === 'out') return isOut(info, p.id) && !isAbsent(info, p.id);
  if (f === 'away') return isAbsent(info, p.id);
  // the key only where a filter needs it: `weaponSheets` asks every filter for every person
  const has = !!weaponKey(p.weapon);
  if (f === 'with') return has;
  if (f === 'without') return !has && !info.unarmed.has(p.id);
  if (f === 'unarmed') return has && info.unarmed.has(p.id);
  return (has && sameWeapon(info, p).length > 0) || (!!rackKey(p.rack) && sameRack(info, p).length > 0);
}
