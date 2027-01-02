// Hand weapon moves «Από υπηρεσία» whose duty has already ended (sim finding P-112 d, PR 2.22b).
//
// Purpose: `endedDutyMoves` lists the open hand moves (no `inDay`) whose reason is a duty the man held and whose duty
//   end is before now, with the end day and hour; `dutyEndOf` is the end of the last shift of a man in a duty.
// Does NOT: write the return (command `backDutyWeapons`), change how «Όπλα εκτός» counts, or touch the automatic duty
//   moves (`armedRows`, computed with «ΛΗΞ ΥΠΗΡΕΣΙΑΣ»).
// Owner layer: core/weapons (no fs, no Electron, no React); imports core/duty (posts, statuses).
// Why: the clerk marks the weapons of a duty out by hand with «Από υπηρεσία»; when the duty ends nothing brought them
//   back, so the move stayed «Εκτός» for ever and nothing warned.
// Duty end: the hours the automatic moves use (`slotSpans` / `postSpan` of the post; a post with no hours = the whole
//   cycle, as `windowsOf` in armed.ts), WITHOUT the margin after the shift: the clerk says the duty ended, not the rack.
// Covering test: test/pr222b-duty-weapons-back.test.ts.
import { dayGuards } from '../duty/liveGuards';
import { addDays, type ISODate } from '../lib/dates';
import { blocksOf } from '../model/settingsAccess';
import type { AppState } from '../model/state';
import type { WeaponMove } from '../model/records';
import { dutyMin } from '../duty/statuses';
import { postBy, postSpan, postsOn, slotSpans, type DutyPost } from '../duty/posts';
import { upper } from '../lib/text';
import { looseNoWeapon } from '../duty/unarmed';
import { calDay, hmOf, stampOf } from './armed';

/** The part of the state the list reads. */
export type EndedState = Pick<AppState, 'guards' | 'dutyLog' | 'settings' | 'weaponLog'>;

/** One hand move whose duty ended: the move, the duty name and the end day and hour. */
export interface EndedMove {
  move: WeaponMove;
  /** The duty name in capitals (the reason of the move). */
  duty: string;
  /** ISODate of the end (can be the day after the duty day). */
  endDay: ISODate;
  /** «HH:MM» of the end. */
  endTime: string;
}

// End of the last shift of a post in minutes from the midnight of the duty day, like `windowsOf` in armed.ts
function postEnd(post: DutyPost, cyc: number): number {
  const sl = slotSpans(post);
  if (sl.length) return sl[sl.length - 1].end;
  const sp = postSpan(post);
  if (sp.start != null && sp.end != null) return sp.end + (sp.start < cyc ? 1440 : 0);
  return cyc + 1440;
}

/**
 * The end of the duty `duty` (capitals) of man `pid` on the duty day `day`: his last shift in it.
 * @returns minutes from the midnight of `day` (+1440 = the next day), or null when he has no seat of that duty
 */
export function dutyEndOf(s: EndedState, pid: number, duty: string, day: ISODate): number | null {
  const blocks = blocksOf(s.settings) || s.settings.blocks;
  const nameOf = (id: string) => upper(blocks.find((b) => b.id === id)?.name || id);
  const cyc = dutyMin(s.settings);
  const g = dayGuards(s, day) || {};
  const ends = Object.keys(g)
    .filter((k) => g[k] === pid)
    .flatMap((k) => {
      const x = postBy(s as AppState, k);
      return x && nameOf(x.block) === duty && !(x.armed && looseNoWeapon(s as AppState, day, pid, x))
        ? [postEnd(x, cyc)]
        : [];
    });
  const posts = postsOn(s.settings, day);
  for (const e of s.dutyLog?.[day] || []) {
    const x = e.pid === pid && !e.x ? posts.find((y) => y.kind === e.kind) : undefined;
    if (x && nameOf(x.block) === duty) ends.push(postEnd(x, cyc));
  }
  return ends.length ? Math.max(...ends) : null;
}

/**
 * The duty end of one hand move: the end of the duty named by its reason, for the duty day the exit belongs to.
 * @returns the end day and hour, or null when the reason is not a duty the man held or the duty ended before the exit
 */
export function moveDutyEnd(s: EndedState, m: WeaponMove): { endDay: ISODate; endTime: string } | null {
  const cyc = dutyMin(s.settings);
  const outStamp = m.outDay + ' ' + m.outTime;
  const outMin = +m.outTime.slice(0, 2) * 60 + +m.outTime.slice(3, 5);
  // an exit before the start of the cycle (02:00) belongs to the duty day before
  const days = outMin < cyc ? [addDays(m.outDay, -1), m.outDay] : [m.outDay, addDays(m.outDay, -1)];
  for (const day of days) {
    const end = dutyEndOf(s, m.pid, upper(m.reason), day);
    if (end != null && stampOf(day, end) > outStamp) return { endDay: calDay(day, end), endTime: hmOf(end) };
  }
  return null;
}

/**
 * The open hand moves whose duty ended before `now`.
 * @param now - the local day (ISODate) and hour («HH:MM»)
 * @returns the moves with their end, oldest exit first; a move that is closed, whose reason is not a duty of the man
 *   (ΕΚΠ, ΒΟΛΗ…) or whose duty ended before the move was written is never listed
 */
export function endedDutyMoves(s: EndedState, now: { day: ISODate; hm: string }): EndedMove[] {
  const nowStamp = now.day + ' ' + now.hm;
  return (s.weaponLog || [])
    .filter((m) => !m.inDay)
    .sort((a, b) => (a.outDay + a.outTime).localeCompare(b.outDay + b.outTime))
    .flatMap((m) => {
      const e = moveDutyEnd(s, m);
      return e && e.endDay + ' ' + e.endTime < nowStamp ? [{ move: m, duty: upper(m.reason), ...e }] : [];
    });
}
