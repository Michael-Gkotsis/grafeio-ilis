// The duties of one office as entries of the joined duty log.
//
// Purpose: `dutiesOf` (seats and plain duty-log entries of an office, one list per day).
// Does NOT: decide who may stand a duty, or keep the seats as seats: a joined state has empty `guards`, because two offices
//   use the same seat keys.
// Owner layer: core/org (no fs, no Electron, no React).
// Why: the totals, the calendar and the ΗΚΑΙ of the joined state read one log. Each entry carries what only the office
//   can tell: the code of the cell (`c`) and the ΗΚΑΙ column of the man that day (`hk`).
// Covering test: test/levels-joined-state.test.ts.
import { isDyPost } from '../duty/lySeats';
import { linkedSvc } from '../cadre/seatLink';
import { seatLabel } from '../duty/cadreDuty';
import { dutyType } from '../duty/capability';
import { bareOf, codeOf } from '../duty/dutyCodes';
import { allPosts, postBy } from '../duty/posts';
import { dayGuards } from '../duty/liveGuards';
import { type DutyCol, dutyColsOn } from '../duty/svcCol';
import type { ISODate } from '../lib/dates';
import type { Post } from '../model/duty';
import type { SeatlessDuty } from '../model/records';
import type { AppState } from '../model/state';
import { svcDefault } from '../people/hkRows';

export interface DutySource {
  state: AppState;
  /** An office of the joined state that is not the own one. */
  below: boolean;
  /** The id of the own office when the own office is joined too: what it sent down is not counted twice. */
  self?: string;
  /** Soldier number of the office → the joined number. */
  pid(id: number): number;
  /** ΗΚΑΙ column of the office → the joined key. */
  col(key: string): string;
  /** Own service key («b:» + id) → the joined key. */
  svc(key: string): string;
}

interface Ctx extends DutySource {
  order: Map<string, number>;
  known: Set<number>;
  /** The seat numbers of the cadre members: their entry keeps the label of the post. */
  cadre: Set<number>;
}

/**
 * The entry of one filled seat, or null. A man the office does not have (a soldier of an office below on a seat of the
 * own office) keeps his number and gets the code his company writes, with no ΗΚΑΙ column: he counts at home.
 */
function seatEntry(c: Ctx, k: string, pid: number, p: Post): SeatlessDuty | null {
  if (!c.known.has(pid)) {
    if (c.below) return null;
    return { pid, kind: p.kind, c: bareOf(isDyPost(p) ? 'dy' : undefined, p.kind) };
  }
  const code = linkedSvc(c.state.settings, k)?.short || codeOf(c.state.settings, k, p.kind);
  const t = dutyType(c.state, k, p.kind);
  return { pid: c.pid(pid), kind: p.kind, c: code, ...(t !== p.kind && { t: c.svc(t) }) };
}

function seatsOfDay(c: Ctx, d: ISODate): SeatlessDuty[] {
  const g = dayGuards(c.state, d);
  if (!g) return [];
  const cols: Map<number, DutyCol> = dutyColsOn(c.state, d);
  const done = new Set<number>();
  return Object.keys(g)
    .sort((a, b) => (c.order.get(a) ?? 0) - (c.order.get(b) ?? 0))
    .flatMap((k) => {
      const p = postBy(c.state, k);
      const e = p && seatEntry(c, k, g[k], p);
      if (!e) return [];
      // one entry of the man carries his column of the day: the one of the duty that wins
      const dc = c.known.has(g[k]) && !done.has(g[k]) ? cols.get(g[k]) : undefined;
      if (dc && svcDefault(e.kind) === dc.def) {
        done.add(g[k]);
        e.hk = c.col(dc.col);
        const label = c.cadre.has(g[k]) ? seatLabel(c.state, g[k], d, dc.col) : '';
        if (label) e.l = label;
      }
      return [e];
    });
}

const logOfDay = (c: Ctx, d: ISODate): SeatlessDuty[] =>
  (c.state.dutyLog[d] ?? []).flatMap((e) => {
    if (c.self !== undefined && (e.x === c.self || e.u === c.self)) return [];
    return [{ ...e, pid: c.pid(e.pid), ...(e.t && { t: c.svc(e.t) }) }];
  });

/** Every day of the office with a duty: its plain log entries, then its filled seats in the order of the posts. */
export function dutiesOf(src: DutySource): [ISODate, SeatlessDuty[]][] {
  const s = src.state;
  const cadre = new Set((s.cadreList ?? []).flatMap((x) => (x.pid == null ? [] : [x.pid])));
  const known = new Set([...s.people, ...(s.gone ?? [])].map((p) => p.id).concat([...cadre]));
  const c: Ctx = { ...src, order: new Map(allPosts(s.settings).map((p, i) => [p.k, i])), known, cadre };
  const days = new Set([...Object.keys(s.dutyLog), ...Object.keys(s.guards)]);
  return [...days].map((d) => [d, [...logOfDay(c, d), ...seatsOfDay(c, d)]]);
}
