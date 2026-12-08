// Auto-fill of a day: puts people in the empty posts with the fairness order and the rules.
//
// Purpose: `fillDay`.
// Does NOT: repair the result afterwards (autofillRepair.ts).
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: One function so that the order of the steps stays visible in one place.
// Covering tests: test/fill-repair.test.ts, test/duty-fuzz.test.ts, test/golden-outputs.test.ts.
import { dm, dow, type ISODate } from '../lib/dates';
import { balanceNums, fillAfterHoliday, repair, strictTopUp } from './autofillRepair';
import { type CadreOnlyResult, fillCadreOnly } from './autofillCadre';
import { fillOverLimit, limitPlan, type OverMap, withoutOver } from './autofillLimit';
import { secondAndBalance } from './restBalance';
import { type CadreFiller, soldierPosts } from './cadreOnly';
import { alreadyOn, guardUnavailable } from './dutyCheck';
import { dutyIndexOf, monthBlock, seatlessOn } from './dutyIndex';
import { emptyWhy } from './emptyWhy';
import { fixedOverLimit, withLimitGate, withoutLimit } from './dutyLimit';
import { fairMap } from './fairness';
import { isHol } from './holidays';
import { activePeople, dutyPool, personMap } from './indexes';
import { dutyBlock, lastResort, statusWarn } from './leaveHours';
import { planFor } from './monthPlan';
import { fixedIds, postsOn } from './posts';
import { candidates } from './rotation';
import { lastResortRun } from './autofillRun';
import { runRuleFor } from './runGate';
import { duringRunRule, runBlock } from './runRule';
import { stayOnward, stayPos, stayTeam } from './stay';
import { noWeaponWarn } from './weaponWarn';
import { stayFree } from './stayFree';
import { STRICT_SK, isUnarmed, skBar, strictKeys, strictOnly, strictPick, strictTier } from './strictUnarmed';
import { duringAutoFill, secondDuty, twoMode } from './twoPerDay';
import type { Cadre } from '../model/cadreRecord';
import type { Post } from '../model/duty';
import { blocksOf } from '../model/settingsAccess';
import type { Guards } from '../model/dutyRules';
import { type Person, shortName } from '../model/person';
import type { AppState } from '../model/state';
import { live } from '../people/kinds';
import { leavingBlock } from '../people/leaving';

/** The result of a fill: the new day, how many were filled, the empty posts, the warnings; `cadreList` when a member got a seat number. */
export interface FillResult {
  guards: Guards;
  n: number;
  empty: string[];
  warn: string[];
  cadreList?: Cadre[];
}

/**
 * Fills the empty posts of a day with the fairness order and the rules. Returns the new day, how many were filled, the
 * empty posts and the warnings.
 * 1. Filter: all the rules (statuses, capability, rest, weekend after weekend).
 * 2. In the unarmed posts the ones needed to fill the empty armed posts of the day go last (without them an armed post
 * would stay empty). When the armed people are more than enough, the fairness order holds for everybody, and an ΕΑ/ΕΟ
 * does not enter first in every unarmed post (ΣΒΕΝ, plan 11/10).
 * 3. Holiday / weekend: fewer holidays, then older last holiday. Weekday: older last duty, then fewer duties.
 * 4. Rotation of the services (`rotate`): among the ones whose turn it is today, whoever owes this service. Then: fewer
 * times in the same kind of post.
 * 5. Tie: a draw with the date as a fixed seed (same day, same suggestion, not alphabetical).
 * 6. The «Μόνο στελέχη» posts (Michael 24/11) are never taken by soldiers: `filler` (core/cadre/dutyFill.ts `fillSeats`) fills
 * them in the same run, and a member who has no seat number yet gets one (`cadreList` in the result).
 */
export function fillDay(
  s: AppState,
  date: ISODate,
  rooms?: readonly number[] | null,
  filler?: CadreFiller,
  only?: ReadonlySet<string> | null,
): FillResult {
  // the limit of duties (Michael 24/11): who reached it stays out while somebody else exists
  const { over, counts } = limitPlan(s, date);
  return runRuleFor(s, date, () =>
    duringAutoFill(() => withLimitGate(date, counts, () => fillOne(s, date, rooms, over, { filler, only }))),
  );
}

/** How a fill runs: the cadre filler, and `only` («Επόμενη ομάδα», main #526: only these seats; the rest stay). */
interface FillOpt {
  filler?: CadreFiller;
  only?: ReadonlySet<string> | null;
}
const NO_CADRE: CadreOnlyResult = { n: 0, empty: [], warn: [] };
const NO_TWO = { n: 0, warn: [] as string[] };

/**
 * One fill; `rooms` (Michael, 13/11): only for this fill, takes only the people of these rooms (empty = all). The
 * fairness order is measured as always over the whole strength; the permanent Λ/Υ-Δ/Υ enter as always.
 */
function fillOne(
  s: AppState,
  date: ISODate,
  rooms: readonly number[] | null | undefined,
  over: OverMap,
  opt: FillOpt,
): FillResult {
  const g: Record<string, number> = { ...(s.guards[date] || {}) };
  // its own copy of the calendar, where only the day changes (not a new copy of the whole year for every post)
  const wg: Guards = { ...s.guards, [date]: { ...g } };
  let work: AppState = { ...s, guards: wg };
  const setDay = () => {
    wg[date] = { ...g };
    work = { ...work, guards: wg };
  };
  // ΕΠΟΠ/ΟΒΑ: by hand only (unless he is the permanent Λ/Υ or Δ/Υ)
  const pool = dutyPool(s);
  const fair = fairMap(s, pool, date, planFor(s, date)); // look-ahead in the month (Michael, 3/12)
  const pool0 = rooms?.length ? pool.filter((p) => p.room != null && rooms.includes(p.room)) : pool;
  const people = withoutOver(pool0, over);
  // the index of the baseline is shared (not a copy for each total); a copy only for the ones who enter today
  const idx = new Map(dutyIndexOf(s));
  let n = 0;
  const own = new Set<number>();
  const mark = (id: number) => {
    if (!own.has(id)) {
      own.add(id);
      idx.set(id, new Set(idx.get(id) || []));
    }
    idx.get(id)!.add(date);
  };
  const unmark = (id: number) => {
    if (own.has(id)) idx.get(id)!.delete(date);
  };
  const skNone = new Set<string>();
  const posts = soldierPosts(s.settings, date).filter((x) => !opt.only || opt.only.has(x.k));
  const put = (k: string, id: number) => {
    g[k] = id;
    n++;
    setDay();
    mark(id);
  };
  const fixedWarn = placeFirst(s, date, g, idx, () => work, put, posts, { rooms: pool0, over, only: opt.only });
  const fixed = fixedIds(s);
  const memo = new Map<string, number[]>();
  const mine = new Set<string>(); // the posts this fill put in (only these are moved in the repair)
  // «Αυστηρά Άοπλοι»: first the posts where the unarmed enter (μαγειρεία, 2nd-3rd, 1st-4th number), then all the others
  const strict = !!s.rules.strictUnarmed;
  const tiers = strictKeys(s.rules);
  const order = onlyFirst(strict ? [...posts].sort((a, b) => strictTier(a, tiers) - strictTier(b, tiers)) : posts);
  for (const x of order) {
    if (g[x.k]) continue;
    const list = candidates(work, date, x, people, fair, idx, fixed, memo);
    const cand = strict ? strictPick(work, date, x, list, people, idx, fixed, memo) : list[0];
    if (!cand) {
      if (strict && skBar(x) && list.length) skNone.add(x.k);
      continue;
    }
    put(x.k, cand.id);
    mine.add(x.k);
  }
  n += repair(s, date, g, mine, order, people, fair, idx, fixed);
  if (s.rules.rotate !== false) balanceNums(s, date, g, mine, posts, idx);
  if (strict) strictTopUp(s, date, g, mine, order, people, fair, idx, fixed, mark, unmark);
  // holiday: posts nobody could take as all had done a holiday recently (Michael, 1/11: «γεμίζει με ειδοποίηση»)
  const nHol =
    s.rules.noConsecHol && isHol(s.settings, date)
      ? fillAfterHoliday(s, date, g, mine, order, people, fair, idx, fixed, strict, mark)
      : 0;
  const lim = fillOverLimit(s, date, g, mine, order, pool0, over, fair, idx, fixed, strict, mark);
  n += nHol + lim.n;
  // unit mode: a 2nd duty for whoever has one today (posts left empty), then one duty with no rest day to balance (#563)
  const two = twoMode(s) !== 'never' ? secondAndBalance(s, date, g, mine, order, people, fair, idx, fixed, strict, mark, unmark) : NO_TWO;
  // PR 1.3: the seats nobody else could take; only now a 3rd day in a row (its warning is in `emptyAndWarn`)
  const runHol = lastResortRun(s, date, g, mine, order, people, fair, idx, fixed, strict, { put, mark });
  n += two.n + runHol;
  const co = opt.only ? NO_CADRE : fillCadreOnly(s, date, g, rooms, opt.filler);
  const { empty, warn } = emptyAndWarn(s, date, g, mine, order, skNone, idx, [...fixedWarn, ...(nHol + lim.hol + runHol ? [holText(date, nHol + lim.hol + runHol)] : []), ...lim.warn, ...two.warn, ...co.warn]);
  return { guards: { ...s.guards, [date]: g }, n: n + co.n, empty: [...empty, ...co.empty], warn, ...(co.cadreList ? { cadreList: co.cadreList } : {}) };
}

/**
 * 1. The permanent Λ/Υ and Δ/Υ always enter the empty post (Michael, 18/10), and despite the rules (rest, weekend,
 * days without duty, «Τι κάνει»), with a warning. Not only when a status holds him (leave, ΕΥ…) or he is already in
 * another post: then the post is filled in the order, like all of them, and the warning says why.
 * @returns the warnings; `put` writes the post into the day.
 */
function placeFixed(
  s: AppState,
  date: ISODate,
  g: Record<string, number>,
  idx: ReturnType<typeof dutyIndexOf>,
  work: () => AppState,
  put: (k: string, id: number) => void,
  only?: ReadonlySet<string> | null,
): string[] {
  const all = activePeople(s);
  const warn: string[] = [];
  const pm0 = personMap(s.people);
  for (const x of postsOn(s.settings, date)) {
    const f = s.settings.fixed?.[x.k];
    if (g[x.k] || !f || (only && !only.has(x.k)) || !all.some((p) => p.id === f)) continue;
    const who = 'Μόνιμος ' + x.label + ' ' + shortName(pm0.get(f)!);
    // «Already in another post» is judged on its own: another reason must not hide it, or he would enter twice
    const st =
      dutyBlock(live(work()), date, f, x, s.settings.lists) ||
      monthBlock(work(), date, f, idx) ||
      leavingBlock(work(), date, f) ||
      alreadyOn(work(), date, f, x.k);
    if (st) {
      warn.push(who + ': δεν μπήκε (' + st + ')');
      continue;
    }
    const r = guardUnavailable(work(), date, f, x.k, idx);
    put(x.k, f);
    if (r) warn.push(who + ': μπήκε παρά τον κανόνα (' + r + ')');
    const over = fixedOverLimit(s, date, f, idx); // he goes in every day; the action says he passed the limit
    if (over) warn.push(who + ': μπήκε πάνω από το όριο υπηρεσιών (' + (over.n + 1) + ' από ' + over.max + ')');
  }
  return warn;
}

/** 1 and 2: the permanent Λ/Υ-Δ/Υ (`placeFixed`), then the «Ίδια άτομα» teams (`placeStay`). @returns the warnings. */
function placeFirst(
  s: AppState,
  date: ISODate,
  g: Record<string, number>,
  idx: ReturnType<typeof dutyIndexOf>,
  work: () => AppState,
  put: (k: string, id: number) => void,
  posts: Post[],
  pool: { rooms: Person[]; over: OverMap; only?: ReadonlySet<string> | null },
): string[] {
  const warn = placeFixed(s, date, g, idx, work, put, pool.only);
  // the chosen rooms still bind a team man; the limit of duties does not (P-196 b: only the user changes a team)
  const out = (pid: number) => !pool.rooms.some((p) => p.id === pid);
  return [...warn, ...placeStay(s, date, g, idx, work, put, posts, out, pool.over)];
}

/**
 * 2. «Ίδια άτομα για X μέρες» (Michael 1/12, main #435): from the 2nd day of a period each post takes its team, when he
 * can that day; else the post stays for the fairness order (a stand-in for that day only). The permanent person of the
 * post comes first. They are not in `mine`, so the repair never moves the team.
 * @decision Michael 2/12, 7/12 (P-196 b): a team man over the limit of duties stays on his team seat, with a warning;
 *   he must still pass every other hard rule (away, leave, Σ.Ι., rest): only the limit is waived, only here.
 * @param out the people this fill may not use (not in the chosen rooms)
 * @returns the warnings (a team man over the limit)
 */
function placeStay(
  s0: AppState,
  date: ISODate,
  g: Record<string, number>,
  idx: ReturnType<typeof dutyIndexOf>,
  work: () => AppState,
  put: (k: string, id: number) => void,
  posts: Post[],
  out: (pid: number) => boolean,
  over: OverMap,
): string[] {
  const fixed = fixedIds(s0);
  const strict = !!s0.rules.strictUnarmed;
  const warn: string[] = [];
  const told = new Set<number>(); // one line per man in a fill
  for (const x of posts) {
    const s = work();
    if (g[x.k] || !x.stay || s.settings.fixed?.[x.k]) continue;
    const pid = stayTeam(s, x, date);
    if (!pid || fixed.has(pid) || out(pid)) continue;
    if (
      withoutLimit(() => guardUnavailable(s, date, pid, x.k, idx)) ||
      seatlessOn(s, date, pid) ||
      lastResort(live(s), date, pid, x, s.settings.lists) ||
      statusWarn(s, date, pid) ||
      (strict && skBar(x) && isUnarmed(s, date, pid))
    )
      continue;
    const o = over.get(pid);
    if (o && !told.has(pid)) {
      told.add(pid);
      const name = blocksOf(s.settings).find((b) => b.id === x.block)?.name || x.label;
      const who = shortName(personMap(s.people).get(pid)!);
      warn.push(who + ': ' + (o.n + 1) + 'η υπηρεσία του μήνα, όριο ' + o.max + ', μένει στην ομάδα της ' + name);
    }
    put(x.k, pid);
  }
  return warn;
}

/**
 * «Αυστηρά άοπλη» duty (main #527): its posts fill first (after the permanent people), so that the unarmed are not used
 * first elsewhere (μαγειρεία etc.). Without such a duty the order stays as it is.
 */
const onlyFirst = (order: Post[]): Post[] =>
  order.some((x) => x.only) ? [...order.filter((x) => x.only), ...order.filter((x) => !x.only)] : order;

/** Holiday: «dd/mm: μπήκαν N που είχαν κάνει αργία πρόσφατα» (Michael, 1/11: «γεμίζει με ειδοποίηση»). */
const holText = (date: ISODate, nHol: number) =>
  dm(date) +
  ': ' +
  (nHol === 1 ? 'μπήκε 1 που είχε' : 'μπήκαν ' + nHol + ' που είχαν') +
  ' κάνει αργία πρόσφατα (δεν έφταναν οι υπόλοιποι)';

/** The empty posts and the «no other choice» warnings as they stayed after the repair. */
function emptyAndWarn(
  s: AppState,
  date: ISODate,
  g: Record<string, number>,
  mine: Set<string>,
  order: Post[],
  skNone: Set<string>,
  idx: Map<number, Set<ISODate>>,
  warn: string[],
): { empty: string[]; warn: string[] } {
  const pm = personMap(s.people);
  const fin: AppState = { ...s, guards: { ...s.guards, [date]: g } };
  const empty: string[] = [];
  for (const x of order) {
    const pid = g[x.k];
    if (!pid) {
      empty.push(x.k);
      if (skNone.has(x.k)) warn.push(x.label + ': ' + STRICT_SK);
      else {
        // only 1-2 could enter and they hold another post: say who (fairness audit 4/12)
        const w = emptyWhy(fin, date, x, idx);
        if (w) warn.push(w);
      }
      continue;
    }
    if (!mine.has(x.k)) continue;
    if (strictOnly(s, date, pid, x)) warn.push(x.label + ': μπήκε ένοπλος, κανένας άοπλος ελεύθερος');
    const lr =
      lastResort(live(s), date, pid, x, s.settings.lists) ||
      statusWarn(s, date, pid) ||
      secondDuty(fin, date, pid, x.k);
    if (lr) warn.push(shortName(pm.get(pid)!) + ' (' + x.label + '): ' + lr);
    // PR 1.3: a 3rd day in a row is only the last choice (or no choice in a short unit); say so
    const ds = idx.get(pid);
    if (ds && duringRunRule(() => runBlock(s, date, pid, x.k, ds)))
      warn.push(shortName(pm.get(pid)!) + ' (' + x.label + '): 3η μέρα στη σειρά (δεν υπήρχε άλλος)');
    const nw = noWeaponWarn(fin, pid, x);
    if (nw) warn.push(shortName(pm.get(pid)!) + ' (' + x.label + '): ' + nw);
    // also when the 2nd duty is the team post itself and its period goes on tomorrow (fairness audit 4/12)
    const sp = x.stay ? stayPos(x.stay, date) : null;
    const so =
      stayOnward(fin, date, g, pid, x.k) ||
      (sp && sp.n < sp.days && Object.keys(g).some((k) => k !== x.k && g[k] === pid) ? x : null);
    if (so)
      warn.push(
        shortName(pm.get(pid)!) +
          ' (' +
          x.label +
          '): είναι στην ομάδα «Ίδια άτομα» ' +
          (so.code || so.label) +
          ' και αύριο (δεν υπήρχε άλλος)',
      );
    const st = stayShort(fin, date, x, pid);
    if (st) warn.push(dow(date) + ' ' + dm(date) + ' · ' + (x.code || x.label) + ': ' + shortName(pm.get(pid)!) + st);
    // he takes a holiday of the period near one he already has (stayFree `hol`, fairness audit 4/12)
    const hol = x.stay && stayPos(x.stay, date)?.n === 1 ? stayFree(fin, x, date, pid).hol : null;
    if (hol)
      warn.push(
        dow(date) +
          ' ' +
          dm(date) +
          ' · ' +
          (x.code || x.label) +
          ': ' +
          shortName(pm.get(pid)!) +
          ' ' +
          hol +
          ' (κανείς άλλος ελεύθερος)',
      );
  }
  return { empty, warn };
}

/**
 * «Ίδια άτομα», 1st day of a period (main #526): somebody entered who does not stay the whole period (nobody else was
 * free): « μένει μόνο ως …» for the ⚠; a stand-in comes only on the days he is away. '' = he stays all the days.
 */
function stayShort(fin: AppState, date: ISODate, x: Post, pid: number): string {
  if (!x.stay || stayPos(x.stay, date)?.n !== 1) return '';
  const f = stayFree(fin, x, date, pid);
  if (f.n >= f.days.length) return '';
  const left = f.until ? 'μόνο ως ' + f.until : 'μόνο ' + f.n + ' από ' + f.days.length + ' μέρες';
  return ' μένει ' + left + ' (κανείς άλλος ελεύθερος και τις ' + f.days.length + ' μέρες)';
}
