// The spread of a filled month: «Από 4 ως 6 υπηρεσίες · Ανάπαυση: τηρήθηκε παντού» and the men out of that range.
//
// Purpose: `monthSpread` (counts per soldier over a range of days, the range of the men who could serve every day, the men
//   whose duties are closer than «Ανάπαυση» allows) and `spreadLines` (the Greek lines for the end of «Συμπλήρωση μήνα…»).
// Does NOT: fill or change anything, or judge a rule (`ruleBreaks`, core/duty/ruleBreaks.ts); it is screen text only, no Excel
//   or Word reads it.
// Owner layer: core/cadre (pure: no fs, no Electron, no React); it sits next to `monthFill.ts`, which it serves.
// Why: PR 1.3 (Michael's live test): the sergeant must see at once if the month is fair and why a man has fewer duties
//   (leave, new, permanent post). The range is measured on the men who could serve all the days; the others are named
//   only when they are out of it.
// Covering test: test/pr13-spread.test.ts.
import { skipsPost } from '../model/blocks';
import { dayGuards } from '../duty/liveGuards';
import { addDays, dm, type ISODate } from '../lib/dates';
import { weightsOf } from '../duty/dutyWeight';
import { dutyBlock } from '../duty/leaveHours';
import { dutyPool } from '../duty/indexes';
import { fixedIds, postsOn } from '../duty/posts';
import { statusesOn } from '../duty/statuses';
import { capBlock, noDutySet } from '../duty/whoDoes';
import { cadreOnlyOf } from '../duty/cadreOnly';
import { shortName } from '../model/person';
import type { AppState } from '../model/state';
import { live } from '../people/kinds';
import { leavingBlock } from '../people/leaving';

/** A man outside the range of the others, with the reason in Greek («άδεια 10 μέρες», «μόνιμη θέση Θ2»). */
export interface SpreadOut {
  pid: number;
  name: string;
  count: number;
  why: string;
}

/** The numbers of a filled range of days. */
export interface Spread {
  /** Fewest and most duties among the soldiers who could serve every day of the range (0, 0 when nobody). */
  min: number;
  max: number;
  /** The same range in weight (`dutyWeight.ts`); only when the weights count. */
  load?: { min: number; max: number };
  /** The men out of [min, max] (and the permanent posts). */
  out: SpreadOut[];
  /** Names of the men with two duty days closer than `rules.restDays` allows (seats of «Ίδια άτομα» and permanent posts do not count). Empty = «Ανάπαυση» held. */
  restBroken: string[];
  /** The days of the range, as the plan counts them. */
  days: number;
}

interface Day {
  d: ISODate;
  count: Map<number, number>;
  team: Set<number>;
}

// Duties per soldier of the day, and the soldiers on a seat of a «Ίδια άτομα» duty (they are not counted for the runs).
function dayOf(s: AppState, d: ISODate): Day {
  const g = dayGuards(s, d) || {};
  const count = new Map<number, number>();
  const team = new Set<number>();
  for (const x of postsOn(s.settings, d)) {
    const pid = g[x.k];
    if (!pid || pid < 0) continue;
    count.set(pid, (count.get(pid) || 0) + 1);
    if (x.stay) team.add(pid);
  }
  return { d, count, team };
}

// Why he cannot serve some days of the range: a leave or another status, an exception or weekday off, a planned arrival.
// `why` '' = he can serve every day; `never` = no day at all and no status among the reasons (a post holder, «Καμία
// υπηρεσία», a Σ.Ι. that does no duty): he is not in the numbers.
function reasonOf(s: AppState, pid: number, dates: ISODate[]): { why: string; never: boolean } {
  const st = live(s);
  const co = cadreOnlyOf(s.settings);
  const man = s.people.find((p) => p.id === pid); // a post holder does not enter Λ/Υ or Δ/Υ by the fill
  let leave = 0,
    other = 0,
    off = 0,
    free = 0,
    comes = '';
  for (const d of dates) {
    const posts = postsOn(s.settings, d).filter((x) => !co.has(x.k) && !skipsPost(x, man));
    if (leavingBlock(s, d, pid))
      comes = d; // the last day he is not here yet
    else if (posts.some((x) => !dutyBlock(st, d, pid, x, s.settings.lists) && !capBlock(s, d, pid, x))) free++;
    else if (posts.length && posts.every((x) => dutyBlock(st, d, pid, x, s.settings.lists))) {
      if (statusesOn(st, pid, d).some((x) => x.type === 'LEAVE')) leave++;
      else other++;
    } else off++;
  }
  const word = (n: number, w: string) => w + ' ' + n + (n === 1 ? ' μέρα' : ' μέρες');
  const parts = [
    ...(comes ? ['νέος από ' + dm(addDays(comes, 1))] : []),
    ...(leave ? [word(leave, 'άδεια')] : []),
    ...(other ? [word(other, 'κατάσταση')] : []),
    ...(off ? [word(off, 'εξαίρεση')] : []),
  ];
  return { why: parts.join(', '), never: !free && !leave && !other && !comes };
}

/**
 * The spread of the duties on `dates` (the days the fill worked on, in order, past or future) of the state `s` after the
 * fill. The range is measured only on the soldiers who could serve every day and have no permanent post; a man with a
 * reason (leave, new, permanent post) is named only when his count is out of that range. A man with «Καμία υπηρεσία», or
 * who could serve no day, is left out.
 * @param dates consecutive days, at least one
 * @see test/pr13-spread.test.ts
 */
export function monthSpread(s: AppState, dates: ISODate[]): Spread {
  const days = dates.map((d) => dayOf(s, d));
  const fixed = fixedIds(s);
  const total = new Map<number, number>();
  for (const x of days) for (const [pid, n] of x.count) total.set(pid, (total.get(pid) || 0) + n);
  const reasons = new Map(dutyPool(s).map((p) => [p.id, reasonOf(s, p.id, dates)]));
  const pool = dutyPool(s).filter((p) => !noDutySet(s, p.id) && (!reasons.get(p.id)!.never || fixed.has(p.id)));
  const why = new Map<number, string>();
  const seatOf = (pid: number) => {
    const x = postsOn(s.settings, dates[0]).find((y) => s.settings.fixed?.[y.k] === pid);
    return 'μόνιμη θέση' + (x ? ' ' + (x.code || x.label) : '');
  };
  for (const p of pool) why.set(p.id, fixed.has(p.id) ? seatOf(p.id) : reasons.get(p.id)!.why);
  const regular = pool.filter((p) => !why.get(p.id));
  const counts = regular.map((p) => total.get(p.id) || 0);
  const min = counts.length ? Math.min(...counts) : 0;
  const max = counts.length ? Math.max(...counts) : 0;
  const out = pool.flatMap((p): SpreadOut[] => {
    const n = total.get(p.id) || 0;
    const w = why.get(p.id)!;
    const outside = n < min || n > max;
    return w && (outside || fixed.has(p.id)) && n > 0 ? [{ pid: p.id, name: shortName(p), count: n, why: w }] : [];
  });
  const rest = s.rules.restDays || 0;
  const restBroken = rest
    ? pool.filter((p) => !fixed.has(p.id) && closeDays(days, p.id, rest)).map((p) => shortName(p))
    : [];
  const w = weightsOf(s);
  if (!w || !regular.length) return { min, max, out, restBroken, days: dates.length };
  const loads = new Map<number, number>();
  for (const d of dates)
    for (const x of postsOn(s.settings, d)) {
      const pid = (dayGuards(s, d) || {})[x.k];
      if (pid) loads.set(pid, (loads.get(pid) || 0) + w.key(x.k));
    }
  const ls = regular.map((p) => loads.get(p.id) || 0);
  return { min, max, load: { min: Math.min(...ls), max: Math.max(...ls) }, out, restBroken, days: dates.length };
}

// True when `pid` has two duty days (not both on one «Ίδια άτομα» seat) at most `rest` days apart.
function closeDays(days: Day[], pid: number, rest: number): boolean {
  const has = (i: number) => !!days[i]?.count.has(pid) && !days[i].team.has(pid);
  return days.some((_, i) => has(i) && Array.from({ length: rest }, (__, j) => has(i + j + 1)).some(Boolean));
}

const dutiesWord = (n: number) => (n === 1 ? '1 υπηρεσία' : n + ' υπηρεσίες');

/**
 * The lines the dialog shows: the range and the state of «Ανάπαυση», then one line per man out of the range (at most 8,
 * then «και N ακόμα»). `rest` = `rules.restDays`: with «Καμία» (0) nothing is said about rest.
 */
export function spreadLines(sp: Spread, rest: number): { head: string; out: string[] } {
  const range = sp.max === sp.min ? 'Ακριβώς ' + dutiesWord(sp.max) : 'Από ' + sp.min + ' ως ' + dutiesWord(sp.max);
  const restSay = !rest
    ? ''
    : sp.restBroken.length
      ? ' · Ανάπαυση: δεν τηρήθηκε για ' + sp.restBroken.slice(0, 5).join(', ')
      : ' · Ανάπαυση: τηρήθηκε παντού';
  const lines = sp.out.slice(0, 8).map((o) => o.name + ' · ' + dutiesWord(o.count) + ' · ' + o.why);
  if (sp.out.length > 8) lines.push('και ' + (sp.out.length - 8) + ' ακόμα');
  const num = (n: number) => String(n).replace('.', ',');
  const load = sp.load ? ' · βάρος από ' + num(sp.load.min) + ' ως ' + num(sp.load.max) : '';
  return { head: range + ' ο καθένας' + load + restSay, out: lines };
}
