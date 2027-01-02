// Who sleeps in the camp tonight: the night from `day` to the next day.
//
// Purpose: `tonightOf(s, day)` (a function for one person) and `tonightCount(s, day)` (per θάλαμος).
// Does NOT: decide statuses, returns or duties: it asks core/duty, core/outs and core/cadre.
// Owner layer: core/rooms (pure: no fs, no Electron, no React).
// Why: the choices, judged at 23:59 of `day`, in this order:
//   1. not in the strength (or a «φεύγει» move, or not here yet) = away;
//   2. an absence (leave, hospital, απόσπαση, άγνοια…) that has not ended with a return time by then = away;
//   3. a duty of `day` (its cycle covers the night) = in, with the name of the duty; a duty outside the camp (an absent
//      ΗΚΑΙ column) = away;
//   4. an exit (also an automatic one) = away only when it keeps him out at 23:59 (ΔΝ, or a correction that says he comes
//      later); a plain Έξοδος comes back the same evening, so he is in.
//   A man on the duty of the day before sleeps where his status says: that duty ends during `day`.
// Covering test: test/room-tonight.test.ts.
import { cadreOn, soldierOn } from '../people/strengthDay';
import type { ISODate } from '../lib/dates';
import { cadreStateOn } from '../cadre/cadre';
import { seatlessOn } from '../duty/dutyIndex';
import { postOf } from '../duty/posts';
import { statusesFrom } from '../duty/statuses';
import { dutyColsOn, svcAwayOf } from '../duty/svcCol';
import type { WhoRef } from '../model/roomPlan';
import { KIND_NAME } from '../model/duty';
import { postTxt } from '../model/blocks';
import type { AppState } from '../model/state';
import { TYPES, type Status } from '../model/status';
import { isAway, live, statusLbl } from '../people/kinds';
import { withAutoOuts } from '../outs/autoOut';
import { outHeld } from '../outs/returns';
import { roomIndex } from './roomIndex';

/** Where a person is tonight. `why` is missing for a man who is simply in. */
export interface Tonight {
  in: boolean;
  why?: 'leave' | 'exit' | 'hospital' | 'duty' | 'away';
  txt?: string;
  /** The last day of the absence that keeps him out; missing for an open one, an exit or a duty. */
  until?: ISODate;
}

const NIGHT = 23 * 60 + 59;
const IN: Tonight = { in: true };
const GONE: Tonight = { in: false, why: 'away', txt: 'Εκτός δύναμης' };
const LEAVE_COLS = ['ka', 'an', 'eid'];

/** The name of the duty of `day` of a seat holder, or ''. */
function dutyName(s: AppState, day: ISODate, pid: number): string {
  const post = postOf(s, day, pid);
  if (post) return postTxt(post);
  const log = seatlessOn(s, day, pid);
  return log ? (log.l ?? KIND_NAME[log.kind]) : '';
}

const absentWhy = (x: Status): Tonight['why'] => {
  if (x.type === 'NOS') return 'hospital';
  return x.type === 'LEAVE' || x.type === 'HON' || x.type === 'SICK' ? 'leave' : 'away';
};

function soldierTonight(s: AppState, day: ISODate): (pid: number) => Tonight {
  const view = withAutoOuts(s, day);
  const cols = dutyColsOn(s, day);
  const people = new Map(s.people.map((p) => [p.id, p]));
  return (pid) => {
    const p = people.get(pid);
    if (!p || !soldierOn(s, p, day)) return GONE;
    const now = statusesFrom(live(s), pid, day, NIGHT);
    const abs = now.find((x) => isAway(x, s.settings.lists) && TYPES[x.type].cat !== 'out');
    if (abs) {
      const until = abs.open ? undefined : abs.to;
      return { in: false, why: absentWhy(abs), txt: statusLbl(abs, s.settings.lists), ...(until && { until }) };
    }
    const duty = dutyName(s, day, pid);
    if (duty) {
      const outside = svcAwayOf(s, now, cols.get(pid), day, NIGHT);
      return outside ? { in: false, why: 'away', txt: duty } : { in: true, why: 'duty', txt: duty };
    }
    const held = outHeld(view, pid, day, NIGHT);
    // undefined = not judged by hours (a leave that ended today and an exit): the ΔΝ is then out all night
    const out = held === undefined ? statusesFrom(live(view), pid, day, NIGHT).find((x) => x.type === 'DN') : held;
    return out ? { in: false, why: 'exit', txt: statusLbl(out, s.settings.lists) } : IN;
  };
}

function cadreTonight(s: AppState, day: ISODate): (cid: string) => Tonight {
  const members = new Map(s.cadreList.map((c) => [c.id, c]));
  const services = (s.settings.cadreDuty?.groups || []).flatMap((g) => g.services || []);
  return (cid) => {
    const c = members.get(cid);
    if (!c || !cadreOn(c, day)) return GONE;
    const st = cadreStateOn(s, cid, day);
    if (st?.group === 'apo') {
      const why = st.col === 'nos' ? 'hospital' : LEAVE_COLS.includes(st.col) ? 'leave' : 'away';
      // a day of the cadre roster has no end of its own
      return { in: false, why, txt: st.label, ...(!st.roster && { until: st.abs.to }) };
    }
    const planned = (s.cadreDuties || []).find((x) => x.cid === cid && x.date === day);
    const svc = planned && services.find((v) => v.id === planned.svc)?.name;
    const duty = svc || (c.pid != null ? dutyName(s, day, c.pid) : '');
    return duty ? { in: true, why: 'duty', txt: duty } : IN;
  };
}

/** Where each person sleeps the night of `day`. Make it once for a day and ask for many people. */
export function tonightOf(s: AppState, day: ISODate): (who: WhoRef) => Tonight {
  const soldier = soldierTonight(s, day);
  const cadre = cadreTonight(s, day);
  return (who) => (who.startsWith('p:') ? soldier(+who.slice(2)) : cadre(who.slice(2)));
}

/** For each κάτοψη (by id): how many of the people with a bed in it (`of`) sleep in the camp tonight (`in`). */
export function tonightCount(s: AppState, day: ISODate): Record<string, { in: number; of: number }> {
  const at = tonightOf(s, day);
  const none: Record<string, { in: number; of: number }> = Object.fromEntries(
    (s.roomPlans ?? []).map((p) => [p.id, { in: 0, of: 0 }]),
  );
  return [...roomIndex(s, { day, settings: s.settings }).bedOf].reduce((out, [who, bed]) => {
    const n = out[bed.plan.id];
    n.of++;
    if (at(who).in) n.in++;
    return out;
  }, none);
}
