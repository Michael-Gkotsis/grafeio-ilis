// Handlers: put people on duty posts, swap, auto-fill, clear a day, remove a duty log.
//
// Purpose: The handlers of `assign` (with «Ως το τέλος της περιόδου» of «Ίδια άτομα», main #435), `swapPosts`,
//   `autofillRange`, `fillMonth`, `autofill`, `clearDay`, `removeDutyLog`. Each one
//   is the old `case` body of `run`, unchanged.
// Does NOT: set the duty rules of a person (dutyRules.ts) or import duties from Excel (imports.ts).
// Owner layer: core/commands (pure: no fs, no Electron, no React); imports core/model, core/duty and the other core
//   folders.
// Why: Phase 2.7 split of the old 3100-line commands.ts: the `switch` of `run` became a typed handler map, one
//   function per command type, grouped by topic, so every command can be read and tested on its own. The bodies are
//   the old `case` bodies, unchanged.
// Covering tests: test/duty-fuzz*.test.ts, test/fill-repair.test.ts, test/rotation.test.ts,
//   test/golden-outputs.test.ts, test/rules.test.ts, test/duty-fuzz*.test.ts.
import { needWarn, withNeed } from '../../duty/needRule';
import { looseLets } from '../../duty/unarmed';
import { dayNameIn, dm, type ISODate } from '../../lib/dates';
import { shortName } from '../../model/person';
import { KIND_NAME, type Post } from '../../model/duty';
import { postTxt } from '../../model/blocks';
import type { AppState } from '../../model/state';
import { nextCadrePid, seatMap } from '../../duty/indexes';
import { capBlock } from '../../duty/whoDoes';
import { dutyBlock, lastResort, statusWarn } from '../../duty/leaveHours';
import { strictOnly } from '../../duty/strictUnarmed';
import { swapCheck } from '../../duty/nextFor';
import { fillDay } from '../../duty/autofill';
import { guardedFill } from '../../duty/fillFail';
import { fillSeats } from '../../cadre/dutyFill';
import { postBy, postOf, postsOf, postsOn } from '../../duty/posts';
import { alreadyOn, ruleBlock } from '../../duty/dutyCheck';
import { stayPos } from '../../duty/stay';
import { daysTxt, stayPut } from '../../duty/stayPut';
import { rosterSameDay } from '../../duty/cadreSeat';
import { secondDuty, twoMode } from '../../duty/twoPerDay';
import { wishNote } from '../../duty/wishes';
import type { CommandOf, Result, Ctx, SeatMap } from '../types';
import { setGuard } from '../guards';
import { exitsOn } from '../../duty/pickExit';
import { run } from '../run';
import { range } from '../statusText';
import { roomList, type RoomsIn } from '../../model/roomNames';

/** Auto-fill from some rooms only: whole numbers, no doubles, in order (empty or nothing = all). */
const roomsOnly = (r?: number[]) => {
  const v = [...new Set((r || []).filter((n) => Number.isInteger(n) && n > 0))].sort((a, b) => a - b);
  return v.length ? v : null;
};
/** « μόνο από τον θάλαμο Θ3» / « μόνο από τους θαλάμους Θ1, Θ2» for the history text; '' = all rooms. */
const roomsTxt = (r: number[] | null, st: RoomsIn) =>
  r ? ' μόνο από ' + (r.length === 1 ? 'τον θάλαμο ' : 'τους θαλάμους ') + roomList(st, r) : '';

/**
 * Handler of the command `assign`. `dropOut` (PR 2.19, P-156): the man has an exit or ΔΝ that day; it is taken away in
 * this same command, so the choice and the exit go back with ONE undo.
 * @see test/pr219-exit-pick.test.ts
 */
export function handleAssign(s0: AppState, c: CommandOf<'assign'>, ctx: Ctx): Result {
  const exits = c.dropOut && c.pid ? exitsOn(s0, c.date, c.pid) : [];
  if (!exits.length) return assignOne(s0, c);
  const changes = exits.map((x) => ({ pid: c.pid!, from: x.type, to: null }));
  const dropped = run(s0, { t: 'outs', date: c.date, changes }, ctx);
  const r = assignOne(dropped.state, c);
  return { ...r, text: r.text + ' (η έξοδος ακυρώθηκε)', files: [...new Set([...r.files, ...dropped.files])] };
}

function assignOne(s: AppState, c: CommandOf<'assign'>): Result {
  const post = postBy(s, c.k);
  if (!post) throw new Error('Άγνωστη θέση');
  // Nothing is fully forbidden (Michael, 17/10): status (ΕΥ, leave…), rest, weekend, capability and «already in another
  // post» pass with a justification. move: his other post is emptied (move), otherwise he stays in both.
  let note = '';
  let base = s;
  // cadre member entering a post for the first time: he gets his permanent post number here (negative, never given
  // again)
  let pid = c.pid;
  if (pid && c.cid) {
    const cd = s.cadreList.find((x) => x.id === c.cid);
    if (!cd) throw new Error('Δεν βρέθηκε το στέλεχος');
    if (cd.pid != null) pid = cd.pid;
    else {
      const np = nextCadrePid(s.cadreList);
      pid = np;
      base = { ...s, cadreList: s.cadreList.map((x) => (x === cd ? { ...cd, pid: np } : x)) };
    }
  }
  const pm = seatMap(base);
  if (pid) {
    if (!pm.get(pid)?.active) throw new Error('Το άτομο είναι εκτός δύναμης');
    const other = postOf(s, c.date, pid, c.k);
    if (c.move && other && other.k === c.move) {
      base = setGuard(base, c.date, c.move, null);
      note = ' (από ' + postTxt(other) + ')';
    }
    // unit mode: a 2nd duty when it fits (twoPerDay.ts)
    const twice =
      !c.move && other ? (twoMode(s) === 'never' ? 'ήδη ' + postTxt(other) : alreadyOn(base, c.date, pid, c.k)) : null;
    // PD.1: a «Χαλαρά» armed seat lets in an unarmed man whose only bar is the weapon (the warning follows below)
    const loose = looseLets(base, c.date, pid, post);
    const soft =
      (!loose && dutyBlock(s.statuses, c.date, pid, post, s.settings.lists)) ||
      twice ||
      (!loose && capBlock(base, c.date, pid, post)) ||
      ruleBlock(base, c.date, pid, undefined, c.k);
    if (soft && !c.force) throw new Error(shortName(pm.get(pid)!) + ' δεν μπαίνει: ' + soft);
    if (soft) note += ' (παρά τον κανόνα: ' + soft + '. Αιτία: ' + c.force + ')';
    const lr = withNeed(
      needWarn(s, c.date, pid, post),
      lastResort(s.statuses, c.date, pid, post, s.settings.lists) ||
        strictOnly(s, c.date, pid, post) ||
        statusWarn(s, c.date, pid) ||
        rosterSameDay(base, c.date, pid) ||
        secondDuty(s, c.date, pid, post.k),
    );
    if (lr) note += ' (' + lr + ')';
    note += wishNote(base, c.date, [[pid, post]]);
  }
  let next = setGuard(base, c.date, c.k, pid || null);
  const end = c.toEnd && pid ? stayToEnd(next, c, post, pid) : null;
  if (end) next = end.next;
  // he had a duty of the same kind without a post the same day (from Excel): now he has a post
  const sl = pid ? (s.dutyLog[c.date] || []).filter((e) => !(e.pid === pid && e.kind === post.kind)) : null;
  if (sl && sl.length !== (s.dutyLog[c.date] || []).length) {
    const dutyLog = { ...s.dutyLog, [c.date]: sl };
    if (!sl.length) delete dutyLog[c.date];
    next = { ...next, dutyLog };
  }
  return {
    state: next,
    text:
      'Υπηρεσίες ' +
      dm(c.date) +
      ': ' +
      (pid ? shortName(pm.get(pid)!) + ' σε ' : 'κενή η θέση ') +
      postTxt(post) +
      (end?.txt || '') +
      note,
    files: ['Υπηρεσίες ' + dm(c.date), 'Έλεγχος υπηρεσιών'],
  };
}

/**
 * «Ως το τέλος της περιόδου» of «Ίδια άτομα για X μέρες» (main #435; P-196, Michael 7/12): the same person in the same
 * post on EVERY later day of the period, whoever was there (only the user changes a team). Days he is away, already on
 * another seat or blocked by a hard rule stay as they are, and the text names each with the reason.
 * @returns null when the post has no «Ίδια άτομα» that day
 * @see test/stay-put.test.ts
 */
function stayToEnd(
  next: AppState,
  c: CommandOf<'assign'>,
  post: Post,
  pid: number,
): { next: AppState; txt: string } | null {
  if (!stayPos(post.stay, c.date)) return null;
  const r = stayPut(next, post, c.date, pid);
  const done = r.put.length ? 'άλλαξαν ' + daysTxt(r.put.map((x) => x.date)) : '';
  const left = r.skip.length ? 'δεν άλλαξαν ' + r.skip.map((x) => dm(x.date) + ' (' + x.why + ')').join(', ') : '';
  return {
    next: r.next,
    txt: done || left ? ' και ως το τέλος της περιόδου: ' + [done, left].filter(Boolean).join(' · ') : '',
  };
}
/** Handler of the command `swapPosts`. */
export function handleSwapPosts(s: AppState, c: CommandOf<'swapPosts'>, _ctx: Ctx, pm: SeatMap): Result {
  const A = postBy(s, c.a),
    B = postBy(s, c.b);
  const g = s.guards[c.date] || {};
  const chk = swapCheck(s, c.date, c.a, c.b);
  if (chk.hard) throw new Error('Δεν γίνεται ανταλλαγή: ' + chk.hard);
  if (chk.soft && !c.force) throw new Error('Δεν γίνεται ανταλλαγή: ' + chk.soft);
  const pa = g[c.a],
    pb = g[c.b];
  const guards = { ...s.guards, [c.date]: { ...g, [c.a]: pb, [c.b]: pa } };
  return {
    state: { ...s, guards },
    text:
      'Υπηρεσίες ' +
      dm(c.date) +
      ': ανταλλαγή ' +
      shortName(pm.get(pa)!) +
      ' (' +
      postTxt(A!) +
      ') ↔ ' +
      shortName(pm.get(pb)!) +
      ' (' +
      postTxt(B!) +
      ')' +
      (chk.soft ? ' (παρά τον κανόνα: ' + chk.soft + '. Αιτία: ' + c.force + ')' : '') +
      wishNote({ ...s, guards }, c.date, [
        [pb, A!],
        [pa, B!],
      ]),
    files: ['Υπηρεσίες ' + dm(c.date), 'Έλεγχος υπηρεσιών'],
  };
}
/** Handler of the command `autofillRange`. */
export function handleAutofillRange(s: AppState, c: CommandOf<'autofillRange'>, ctx: Ctx): Result {
  // ΠΣΚ: one day after the other, so that the rules (rest, numbers, weekend) hold between them too
  let st = s;
  const parts: string[] = [];
  let empty = 0;
  const warn: string[] = [];
  const rm = roomsOnly(c.rooms);
  for (const d of c.dates) {
    const r = guardedFill(() => fillDay(st, d, rm, fillSeats));
    st = { ...st, guards: r.guards, ...(r.cadreList ? { cadreList: r.cadreList } : {}) };
    parts.push(dayNameIn(d, ctx.today) + ' ' + r.n);
    empty += r.empty.length;
    warn.push(...r.warn);
  }
  return {
    state: st,
    text:
      'Υπηρεσίες ΠΣΚ ' +
      range(c.dates[0], c.dates[c.dates.length - 1]) +
      ': αυτόματη συμπλήρωση' +
      roomsTxt(rm, s.settings) +
      ' (' +
      parts.join(', ') +
      ')' +
      (empty ? ', ' + empty + ' έμειναν κενές (κανείς δεν επιτρέπεται)' : '') +
      (warn.length ? '. Χωρίς άλλη επιλογή: ' + warn.join('· ') : ''),
    files: c.dates.map((d) => 'Υπηρεσίες ' + dm(d)).concat('Έλεγχος υπηρεσιών'),
  };
}
/** The keys of the posts of the form that are out of their days on `day`; null when none is (no dates). */
const offKeys = (s: AppState, day: ISODate): Set<string> | null => {
  const dp = postsOn(s.settings, day);
  const all = postsOf(s.settings);
  return dp === all ? null : new Set(all.filter((p) => !dp.includes(p)).map((p) => p.k));
};
/**
 * Handler of the command `fillMonth` («Συμπλήρωση μήνα…», main #427): the screen filled the days one by one
 * (core/cadre/monthFill.ts) and sends the result at once, for one undo. Only empty seats of today and later days are
 * written; a seat that has a person now keeps it.
 */
export function handleFillMonth(s: AppState, c: CommandOf<'fillMonth'>, ctx: Ctx): Result {
  if (!c.days.length) throw new Error('Δεν υπάρχει τίποτα να συμπληρωθεί');
  const guards = { ...s.guards };
  let n = 0;
  const used: string[] = [];
  for (const x of [...c.days].sort((a, b) => (a.date < b.date ? -1 : 1))) {
    if (x.date < ctx.today) continue;
    const g = { ...(guards[x.date] || {}) };
    let k0 = 0;
    const off = offKeys(s, x.date); // duties out of their days that day (BlockDef.from/to, main #433)
    for (const k in x.seats) {
      const pid = x.seats[k];
      if (!g[k] && Number.isInteger(pid) && postBy(s, k) && !off?.has(k)) {
        g[k] = pid;
        k0++;
      }
    }
    if (k0) {
      guards[x.date] = g;
      n += k0;
      used.push(x.date);
    }
  }
  if (!n) throw new Error('Οι θέσεις δεν είναι πια κενές');
  const empty = used.reduce((a, d) => a + postsOn(s.settings, d).filter((x) => !guards[d][x.k]).length, 0);
  return {
    state: { ...s, guards, ...(c.cadreList ? { cadreList: c.cadreList } : {}) },
    text:
      'Υπηρεσίες ' +
      range(used[0], used[used.length - 1]) +
      ': συμπλήρωση μήνα, ' +
      n +
      ' θέσεις σε ' +
      used.length +
      (used.length === 1 ? ' μέρα' : ' μέρες') +
      (empty ? ', ' + empty + ' έμειναν κενές (κανείς δεν επιτρέπεται)' : '') +
      (c.warn?.length ? '. Χωρίς άλλη επιλογή: ' + c.warn.join('· ') : ''),
    files: used.map((d) => 'Υπηρεσίες ' + dm(d)).concat('Έλεγχος υπηρεσιών'),
  };
}
/** Handler of the command `autofill`. */
export function handleAutofill(s: AppState, c: CommandOf<'autofill'>): Result {
  const rm = roomsOnly(c.rooms);
  const r = guardedFill(() => fillDay(s, c.date, rm, fillSeats));
  return {
    state: { ...s, guards: r.guards, ...(r.cadreList ? { cadreList: r.cadreList } : {}) },
    text:
      'Υπηρεσίες ' +
      dm(c.date) +
      ': αυτόματη συμπλήρωση ' +
      r.n +
      ' θέσεων' +
      roomsTxt(rm, s.settings) +
      (r.empty.length ? ', ' + r.empty.length + ' έμειναν κενές (κανείς δεν επιτρέπεται)' : '') +
      (r.warn.length ? '. Χωρίς άλλη επιλογή: ' + r.warn.join('· ') : ''),
    files: ['Υπηρεσίες ' + dm(c.date), 'Έλεγχος υπηρεσιών'],
  };
}
/** Handler of the command `clearDay`. */
export function handleClearDay(s: AppState, c: CommandOf<'clearDay'>): Result {
  const guards = { ...s.guards };
  delete guards[c.date];
  return {
    state: { ...s, guards },
    text: 'Υπηρεσίες ' + dm(c.date) + ': καθαρίστηκαν όλες οι θέσεις',
    files: ['Υπηρεσίες ' + dm(c.date), 'Έλεγχος υπηρεσιών'],
  };
}
/** Handler of the command `removeDutyLog`. */
export function handleRemoveDutyLog(s: AppState, c: CommandOf<'removeDutyLog'>, _ctx: Ctx, pm: SeatMap): Result {
  const p = pm.get(c.pid);
  const list = s.dutyLog[c.date] || [];
  const i = list.findIndex((e) => e.pid === c.pid && e.kind === c.kind && !e.x);
  // A duty from the unit above is theirs to change (L4.5).
  if (i < 0 && list.some((e) => e.pid === c.pid && e.kind === c.kind && e.x))
    throw new Error('Αυτή την υπηρεσία την αλλάζει η Μονάδα.');
  if (i < 0) return { state: s, text: '', files: [] };
  const dutyLog = { ...s.dutyLog, [c.date]: list.filter((_, j) => j !== i) };
  if (!dutyLog[c.date].length) delete dutyLog[c.date];
  return {
    state: { ...s, dutyLog },
    text:
      'Υπηρεσίες ' +
      dm(c.date) +
      ': βγήκε ' +
      (p ? shortName(p) : 'άτομο') +
      ' (' +
      KIND_NAME[c.kind].toLowerCase() +
      ' χωρίς θέση, από Excel)',
    files: ['Έλεγχος υπηρεσιών'],
  };
}
