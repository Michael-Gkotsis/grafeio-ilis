// Handler: «Σβήσε καταστάσεις και άδειες» of Στρατιώτες › «Ημερολόγιο μήνα».
//
// Purpose: `handleClearStatuses` (the command `clearStatuses`) and `clearableIn`: cut the statuses of ONE soldier out of
//   a span of days (leaves, medical statuses, hospital, prevented, absence kinds). What lies before and after the span
//   stays. ONE command = ONE undo. The same as the «Σβήσε» of the cadre leave plan (`clearCadrePlan`).
// Does NOT: touch exits and ΔΝ or exceptions from duties (`calMark` kind `clear` does).
// Penalties are cut too (Michael 17/12); their `days` count goes, because the cut range is no longer that many days.
// A move reason that keeps him in the strength (APS with a kind): its move record follows the status
//   (handlers/clearStatusesMoves.ts), so the history and «Κινήσεις» agree with the calendar.
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: before, only an exit or an exception could be wiped from the calendar; a wrong leave had to be found on another
//   screen (Michael 17/12).
// A leave with an hour: the piece before the span loses the return hour, the piece after loses the departure hour (those
//   hours belonged to the part that was cut out). An open status keeps its open end after the span.
// A request approved into a leave that goes away completely is left approved, without leave (as `cancelLeave`).
// Covering test: test/clear-statuses.test.ts.
import { addDays, type ISODate } from '../../lib/dates';
import { keptFree } from '../../leaves/freeDays';
import { shortName } from '../../model/person';
import type { Settings } from '../../model/settings';
import type { AppState } from '../../model/state';
import type { Status } from '../../model/status';
import { statusLbl } from '../../people/kinds';
import { clearableIn } from '../../statuses/clearable';
import type { CommandOf, Ctx, Result, SeatMap } from '../types';
import { HK } from '../../model/unit';
import { moveStatus } from '../../people/kinds';
import { movesAfterCut } from './clearStatusesMoves';
import { leaveFile, range } from '../statusText';

// What is left of one status after the span is cut out, with the days not charged counted again: both parts together
// never have more of them than the whole had.
function cut(s: Settings, st: Status, from: ISODate, to: ISODate, newId: () => string): Status[] {
  let most = st.free || 0;
  return pieces(st, from, to, newId).map((part) => {
    const n = keptFree(s, st, part, most);
    most -= n.free || 0;
    return n;
  });
}

// The part before and the part after the span.
function pieces(st: Status, from: ISODate, to: ISODate, newId: () => string): Status[] {
  const out: Status[] = [];
  if (st.from < from) {
    const before: Status = { ...st, to: addDays(from, -1) };
    delete before.open;
    delete before.toTime;
    delete before.days;
    out.push(before);
  }
  if (st.open || st.to > to) {
    const after: Status = { ...st, id: out.length ? newId() : st.id, from: addDays(to, 1) };
    delete after.fromTime;
    delete after.leaveFrom;
    delete after.days;
    out.push(after);
  }
  return out;
}

/**
 * Handler of the command `clearStatuses`: every clearable status of `pid` in `from`–`to` (ISO dates) is cut out.
 * @see test/clear-statuses.test.ts
 */
export function handleClearStatuses(s: AppState, c: CommandOf<'clearStatuses'>, ctx: Ctx, pm: SeatMap): Result {
  const p = pm.get(c.pid);
  if (!p) throw new Error('Δεν βρέθηκε το άτομο');
  if (!c.from || !c.to || c.to < c.from) throw new Error('Βάλε από ποια μέρα και έως ποια');
  const hit = clearableIn(s, c.pid, c.from, c.to);
  if (!hit.length) throw new Error('Δεν υπάρχει κατάσταση ή άδεια σε αυτές τις μέρες');
  const gone = new Set(hit);
  const statuses = s.statuses.flatMap((x) => (gone.has(x) ? cut(s.settings, x, c.from, c.to, ctx.newId) : [x]));
  // a leave that is gone for good: the request that made it stays approved, without a leave
  const kept = new Set(statuses.map((x) => x.id));
  const lost = new Set(hit.filter((x) => !kept.has(x.id)).map((x) => x.id));
  const requests = lost.size
    ? s.requests.map((r) => {
        if (!r.sid || !lost.has(r.sid)) return r;
        const n = { ...r };
        delete n.sid;
        return n;
      })
    : s.requests;
  const people = hit.some(moveStatus)
    ? movesAfterCut(s.people, hit.filter(moveStatus), c, statuses, ctx.newId)
    : s.people;
  const names = [...new Set(hit.map((x) => statusLbl(x, s.settings.lists)))];
  return {
    state: { ...s, statuses, requests, people },
    text: 'Σβήστηκαν από τον ' + shortName(p) + ' ' + range(c.from, c.to) + ': ' + names.join(', '),
    files: [...new Set([...hit.map((x) => (x.type === 'PUN' ? 'Ποινές' : leaveFile(x))), HK()])],
  };
}
