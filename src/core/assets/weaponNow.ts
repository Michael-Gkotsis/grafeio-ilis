/**
 * What a weapon (or an item of material) is doing now, and its history, for «Μητρώο όπλων» and «Υλικό».
 *
 * Purpose: `nowReader` answers for one row of the register: out of the rack (a move without an entry, a running armed
 *   duty, a duty outside the camp), in repair, to be written off, or in its place. `assetTimeline` puts the events of the
 *   item and the exits and returns of the weapon in one list, newest first.
 * Does NOT: write anything or change the weapon log; draw a screen.
 * Owner layer: core/assets (pure). Why: new look, step 3: the register and the side card did not say that a weapon was
 *   out. A move is matched by the weapon NUMBER (`weaponKey`), as everywhere in the app.
 * Covering test: test/weapon-now.test.ts.
 */
import type { ISODate } from '../lib/dates';
import type { AssetEvent } from '../model/assets';
import type { WeaponMove } from '../model/records';
import type { AppState } from '../model/state';
import type { WeaponInfo } from '../weapons/weaponInfo';
import { weaponKey } from '../weapons/weaponKeys';
import { armMap } from '../weapons/weaponSheets';
import { EVENT_TXT, STATE_TXT, type AssetRow } from './assets';

/** What an item is doing now. `in` = in its place and working. */
export interface AssetNow {
  k: 'out' | 'away' | 'repair' | 'writeoff' | 'in';
  /** «ΕΚΤΟΣ», «ΑΠΩΝ», «Προς επισκευή», «ΕΝΤΟΣ», «Λειτουργικό»… */
  word: string;
  /** The reason of the move, the text of the armed duty, the name of the duty outside, or the «why» of the state. */
  why: string;
  /** The open manual move (the card can bring the weapon back with it). */
  move?: WeaponMove;
  /** Out because of an armed duty: fixed only in «Κινήσεις». */
  duty?: boolean;
}

/** The open moves by weapon number; of two, the latest one. */
function openByNumber(log: WeaponMove[] | undefined): Map<string, WeaponMove> {
  const m = new Map<string, WeaponMove>();
  for (const x of log || []) {
    const k = weaponKey(x.weapon);
    if (!k || x.inDay) continue;
    const o = m.get(k);
    if (!o || o.outDay + o.outTime < x.outDay + x.outTime) m.set(k, x);
  }
  return m;
}

/**
 * The reader of «now»: build it once for all rows. `info` is `weaponInfo(state, today, now)`.
 * Order: a move without an entry, then the state of the register (repair, write-off), then a duty outside the camp, then
 * a running armed duty of the person whose main weapon it is.
 */
export function nowReader(
  s: Pick<AppState, 'people' | 'cadreList' | 'weaponLog'>,
  info: WeaponInfo,
): (r: AssetRow) => AssetNow {
  const moves = openByNumber(s.weaponLog);
  const seats = new Map<string, number>();
  for (const [pid, p] of armMap(s)) if (p.cid) seats.set(p.cid, pid);
  return (r) => {
    const a = r.a;
    const weapon = r.cat ? r.cat.kind === 'weapon' : true;
    const move = weapon ? moves.get(weaponKey(a.no)) : undefined;
    if (move) return { k: 'out', word: 'ΕΚΤΟΣ', why: move.reason, move };
    if (a.state === 'repair' || a.state === 'immobile')
      return { k: 'repair', word: STATE_TXT[a.state], why: a.why || '' };
    if (a.state === 'writeoff') return { k: 'writeoff', word: STATE_TXT[a.state], why: a.why || '' };
    if (r.away) return { k: 'away', word: 'ΑΠΩΝ', why: r.away };
    const h = weapon ? r.link : undefined;
    const pid = h ? (h.k === 'person' ? h.pid : seats.get(h.cid)) : undefined;
    const duty = pid != null && weaponKey(a.no) ? info.out.get(pid) : undefined;
    if (duty) return { k: 'out', word: 'ΕΚΤΟΣ', why: duty, duty: true };
    return { k: 'in', word: weapon ? 'ΕΝΤΟΣ' : STATE_TXT.ok, why: '' };
  };
}

/** One line of the history. `time` is ΩΩ:ΛΛ, only for an exit or a return of a weapon. */
export interface TimelineEntry {
  key: string;
  day: ISODate;
  time?: string;
  text: string;
}

const moveLines = (m: WeaponMove): TimelineEntry[] => {
  const out: TimelineEntry[] = [
    { key: m.id + 'o', day: m.outDay, time: m.outTime, text: 'Έξοδος για ' + m.reason + (m.note ? ', ' + m.note : '') },
  ];
  if (m.inDay)
    out.push({
      key: m.id + 'i',
      day: m.inDay,
      time: m.inTime,
      text: 'Είσοδος' + (m.inReason ? ', ' + m.inReason : ''),
    });
  return out;
};

/**
 * The events of the item and, when it is a weapon with a number, its exits and returns: newest first. On one day an
 * entry with an hour comes before an event of the register; two events of the register keep the latest first.
 */
export function assetTimeline(
  r: Pick<AssetRow, 'key' | 'a' | 'cat'>,
  assetLog: AssetEvent[] | undefined,
  weaponLog: WeaponMove[] | undefined,
): TimelineEntry[] {
  const events = (assetLog || [])
    .filter((e) => e.aid === r.key)
    .map((e) => ({ key: e.id, day: e.date, text: EVENT_TXT[e.what] + (e.text ? ': ' + e.text : '') }))
    .reverse();
  const key = !r.cat || r.cat.kind === 'weapon' ? weaponKey(r.a.no) : '';
  const moves = key ? (weaponLog || []).filter((m) => weaponKey(m.weapon) === key).flatMap(moveLines) : [];
  return [...moves, ...events].sort((x: TimelineEntry, y: TimelineEntry) =>
    (y.day + ' ' + (y.time || '')).localeCompare(x.day + ' ' + (x.time || '')),
  );
}
