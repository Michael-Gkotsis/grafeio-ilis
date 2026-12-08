// The command `calMark` of the «Ημερολόγιο μήνα» (main #434, Michael 1/12, 7a).
//
// Purpose: `handleCalMark`: Έξοδος/ΔΝ, exception from duties, or delete of both, for a span of days, with one undo.
// Does NOT: keep anything of its own: it runs the existing commands `outs` (per day), `setSkip` and `delSkip`, so the
//   Εξοδούχοι, the Άδειες and the ΗΚΑΙ see the same data. The grid is core/cadre/monthCal.ts.
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: a drag over the days of a soldier in the grid writes many days at once; one command keeps one undo.
// Covering test: test/month-cal-7a.test.ts.
import { addDays, dm } from '../../lib/dates';
import { postTxt } from '../../model/blocks';
import { shortName, type Person } from '../../model/person';
import type { AppState } from '../../model/state';
import { TYPES } from '../../model/status';
import { calSeats } from '../../cadre/monthCal';
import { outBlock } from '../../duty/dutyCheck';
import { postBy } from '../../duty/posts';
import { autoOn } from '../../outs/autoOut';
import { calClearStays, calStay } from '../autoOutCmd';
import { setGuard } from '../guards';
import { run } from '../run';
import { range } from '../statusText';
import type { Command, CommandOf, Ctx, Result, SeatMap } from '../types';

// The state while the steps run: each step is an existing command on the state of the step before.
interface Steps {
  next: AppState;
  files: string[];
  texts: string[];
}
const stepOf = (w: Steps, ctx: Ctx) => (cmd: Command) => {
  const r = run(w.next, cmd, ctx);
  w.next = r.state;
  w.files.push(...r.files);
};

// The seats he holds in the span: without `free` the command stops; with it they become empty.
function freeSeats(w: Steps, c: CommandOf<'calMark'>, p: Person) {
  const seats = c.kind === 'clear' ? [] : calSeats(w.next, c.pid, c.from, c.to);
  if (!seats.length) return;
  if (!c.free)
    throw new Error(
      shortName(p) + ' έχει υπηρεσία ' + dm(seats[0].date) + ' (' + postTxt(postBy(w.next, seats[0].k)!) + ')',
    );
  for (const x of seats) w.next = setGuard(w.next, x.date, x.k, null);
  w.texts.push('βγήκε από ' + seats.length + (seats.length === 1 ? ' υπηρεσία' : ' υπηρεσίες'));
  w.files.push('Υπηρεσίες ' + dm(seats[0].date), 'Έλεγχος υπηρεσιών');
}

// Έξοδος / ΔΝ on each day he can go out; the days he cannot are counted, not an error (unless none is left).
function markOuts(w: Steps, c: CommandOf<'calMark'>, p: Person, step: (cmd: Command) => void) {
  let n = 0,
    blocked = 0;
  // with automatic exit holders «Έξοδος»/«ΔΝ» on a day with «Μένει» clears it (outs auto), as in the Εξοδούχοι
  const au = autoOn(w.next) ? { auto: true as const } : {};
  for (let d = c.from; d <= c.to; d = addDays(d, 1)) {
    if (outBlock(w.next, d, c.pid)) {
      blocked++;
      continue;
    }
    step({ t: 'outs', date: d, changes: [{ pid: c.pid, from: null, to: c.kind as 'OUT' | 'DN' }], ...au });
    n++;
  }
  if (!n) throw new Error(shortName(p) + ' δεν βγαίνει έξοδο: ' + outBlock(w.next, c.from, c.pid));
  w.texts.unshift((c.kind === 'DN' ? 'ΔΝ ' : 'Έξοδος ') + n + (n === 1 ? ' μέρα' : ' μέρες'));
  if (blocked) w.texts.push(blocked + ' μέρες χωρίς έξοδο (λείπει ή έχει κάτι που τον κρατά μέσα)');
}

// «Μένει μέσα»: only the days he would go out by himself (the same logic as the «Μένει» of the Εξοδούχοι: command outs auto).
function markStay(w: Steps, c: CommandOf<'calMark'>, p: Person, ctx: Ctx) {
  if (!autoOn(w.next)) throw new Error('Οι αυτόματοι εξοδούχοι είναι κλειστοί (Ρυθμίσεις › Μονάδα και έντυπα)');
  const r = calStay(w.next, c, ctx);
  w.next = r.next;
  w.files.push(...r.files);
  if (!r.n) throw new Error(shortName(p) + ' δεν βγαίνει αυτόματα σε αυτές τις μέρες, άρα δεν υπάρχει τι να μείνει');
  w.texts.unshift('μένει μέσα ' + r.n + (r.n === 1 ? ' μέρα' : ' μέρες'));
  if (r.blocked) w.texts.push(r.blocked + ' μέρες χωρίς αυτόματη έξοδο (δεν άλλαξαν)');
}

// Delete the outs of the span and cut the exceptions to outside it (the part before and after stays).
function clearMarks(w: Steps, c: CommandOf<'calMark'>, step: (cmd: Command) => void) {
  let n = 0;
  for (let d = c.from; d <= c.to; d = addDays(d, 1))
    if (w.next.statuses.some((x) => x.pid === c.pid && TYPES[x.type].cat === 'out' && x.from <= d && d <= x.to)) {
      step({ t: 'outs', date: d, changes: [{ pid: c.pid, from: null, to: null }] });
      n++;
    }
  const hit = (w.next.people.find((x) => x.id === c.pid)?.skips || []).filter(
    (k) => !k.armed && k.from <= c.to && c.from <= k.to,
  );
  for (const k of hit) {
    step({ t: 'delSkip', pid: c.pid, id: k.id });
    const why = k.why ? { why: k.why } : {};
    if (k.from < c.from) step({ t: 'setSkip', pid: c.pid, from: k.from, to: addDays(c.from, -1), ...why });
    if (k.to > c.to) step({ t: 'setSkip', pid: c.pid, from: addDays(c.to, 1), to: k.to, ...why });
  }
  // the «Μένει μέσα» of the span: the day goes back to automatic
  const cs = calClearStays(w.next, c);
  w.next = cs.next;
  if (!n && !hit.length && !cs.n) throw new Error('Δεν υπάρχει έξοδος, «Μένει» ή εξαίρεση σε αυτές τις μέρες');
  w.texts.unshift(
    'σβήστηκαν ' +
      [n && n + ' έξοδοι', cs.n && cs.n + ' «Μένει»', hit.length && hit.length + ' εξαιρέσεις']
        .filter(Boolean)
        .join(' και '),
  );
}

/**
 * Handler of the command `calMark`: `kind` OUT/DN = the command `outs` on each day of `from`–`to` (ISO dates);
 * skip = `setSkip` for the span; clear = delete the outs and cut the exceptions of the span.
 * @decision Michael 1/12 (main #434): with a duty in the span the user is asked first; `free` takes him out of the seats.
 * @see test/month-cal-7a.test.ts
 */
export function handleCalMark(s: AppState, c: CommandOf<'calMark'>, ctx: Ctx, pm: SeatMap): Result {
  const p = pm.get(c.pid);
  if (!p) throw new Error('Δεν βρέθηκε το άτομο');
  if (!c.from || !c.to || c.to < c.from) throw new Error('Βάλε από ποια μέρα και έως ποια');
  const w: Steps = { next: s, files: [], texts: [] };
  const step = stepOf(w, ctx);
  freeSeats(w, c, p);
  if (c.kind === 'OUT' || c.kind === 'DN') markOuts(w, c, p, step);
  else if (c.kind === 'STAY') markStay(w, c, p, ctx);
  else if (c.kind === 'skip') {
    step({ t: 'setSkip', pid: c.pid, from: c.from, to: c.to, ...(c.why ? { why: c.why } : {}) });
    w.texts.unshift('εξαίρεση από υπηρεσίες ' + range(c.from, c.to));
  } else clearMarks(w, c, step);
  return {
    state: w.next,
    text: 'Ημερολόγιο μήνα: ' + shortName(p) + ' ' + range(c.from, c.to) + ': ' + w.texts.join(' · '),
    files: [...new Set(w.files)],
  };
}
