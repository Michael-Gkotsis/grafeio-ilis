// The check of a leave in a WINDOW: who may be given it, who is blocked, and the lines to show (G1 part 3, mockup 5).
//
// Purpose: `gateOf` runs `leaveCheck` and `leaveLeft` for every man of a window, `leftLine` writes «ΤΑΠ: μένουν 6 · με αυτή
//   μένουν 2.», `lineTone` colours a verdict line.
// Does NOT: save anything or refuse a command. The commands (`declare`, `decideRequest`, `approveMany`, imports) never refuse
//   because of a limit, so an Excel read-back never loses a leave; ONLY the windows stop a man without `overOk`.
// Owner layer: renderer/entities/leave-limit (pure, tested).
// Why: Michael 17/12 23:28: «Yes, but each person can go through the limit if allowed so».
// Covering test: test/leave-check-ui.test.ts.
import { daysBetween, type ISODate } from '../../../../core/lib/dates';
import { leaveCheck, leaveLeft, type LeaveLeft, type LeaveVerdict } from '../../../../core/leaves/check';
import { leaveKeyOf, ruleOf } from '../../../../core/leaves/rules';
import { shortName } from '../../../../core/model/person';
import type { AppState } from '../../../../core/model/state';
import type { Status } from '../../../../core/model/status';
import { rankTxt } from '../../../../core/people/ranks';

type Core = Pick<AppState, 'statuses' | 'people' | 'settings'>;

/** The end of every verdict line that blocks: the clerk reads the tail, the screen colours by it. */
export const BLOCK_TAIL = 'Δεν έχει άδεια να περάσει το όριο.';

/** One man of the window: his verdict and what is left of his right. */
export interface GateRow {
  pid: number;
  name: string;
  verdict: LeaveVerdict;
  left: LeaveLeft | null;
}

/** The check of a whole window. `blocked` are the men NOT given the leave, `allowed` the others. */
export interface Gate {
  key: string;
  kindName: string;
  rows: GateRow[];
  blocked: number[];
  allowed: number[];
  /** Days of the leave, and how many of them are not charged (missing = all are charged). */
  days?: number;
  free?: number;
}

/** The leave key of a status type and kind (`leaveKeyOf`): null for any status that is not a leave, so the window checks nothing. */
export const keyFor = (type: Status['type'], kind: string | undefined): string | null => leaveKeyOf({ type, kind });

/**
 * The check of `pids` for a leave of `key` from `from` to `to` (both days count). `skipId` = the leave the window is changing,
 * `free` = its days that are not charged.
 * Men that are not in the state are left out.
 */
export function gateOf(
  s: Core,
  pids: number[],
  key: string,
  from: ISODate,
  to: ISODate,
  today: ISODate,
  skipId?: string,
  free = 0,
): Gate {
  const rows = pids.flatMap((pid) => {
    const p = s.people.find((x) => x.id === pid);
    if (!p) return [];
    return [
      {
        pid,
        name: rankTxt(p) + ' ' + shortName(p),
        verdict: leaveCheck(s, pid, key, from, to, today, skipId, free),
        left: leaveLeft(s, pid, key, from, to, today, skipId, free),
      },
    ];
  });
  const blocked = rows.filter((r) => r.verdict.block).map((r) => r.pid);
  return {
    key,
    kindName: ruleOf(s.settings, key).name,
    rows,
    blocked,
    allowed: rows.filter((r) => !r.verdict.block).map((r) => r.pid),
    ...(free > 0 ? { days: daysBetween(from, to), free } : {}),
  };
}

const stays = (n: number): string => (n === 1 ? 'μένει ' : 'μένουν ') + n;

/**
 * «ΤΑΠ: μένουν 6 · με αυτή μένουν 2.» (the name first when `named`); '' for a kind with no right. With days that are not
 * charged: «Κανονική: 9 μέρες, χρεώνονται 5 · μένουν 6 · με αυτή μένει 1.»
 */
export function leftLine(g: Gate, r: GateRow, named: boolean): string {
  if (!r.left) return '';
  const after = Math.max(0, r.left.after);
  const head = (named ? r.name + ' · ' : '') + g.kindName + ': ';
  if (!g.free) return head + 'μένουν ' + r.left.left + ' · με αυτή μένουν ' + after + '.';
  const charged = Math.max(0, (g.days || 0) - g.free);
  const days = (g.days === 1 ? '1 μέρα' : g.days + ' μέρες') + ', χρεώνονται ' + charged;
  return head + days + ' · ' + stays(r.left.left) + ' · με αυτή ' + stays(after) + '.';
}

/** `bad` for a line that blocks, `warn` for the others. */
export const lineTone = (line: string): 'bad' | 'warn' => (line.endsWith(BLOCK_TAIL) ? 'bad' : 'warn');

/** True when the window has anything to say: a warning, a block (the «μένουν» line alone does not open a question). */
export const gateSays = (g: Gate): boolean => g.rows.some((r) => r.verdict.warn.length > 0);
