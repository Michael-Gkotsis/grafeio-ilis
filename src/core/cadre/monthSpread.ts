// The spread of a filled month: «Από 4 ως 6 υπηρεσίες · κανείς 3 μέρες στη σειρά» and the men out of that range.
//
// Purpose: `monthSpread` (counts per soldier over a range of days, the range of the men who could serve every day, the runs
//   of days in a row) and `spreadLines` (the Greek lines for the end of «Συμπλήρωση μήνα…»).
// Does NOT: fill or change anything, or judge a rule (`ruleBreaks`, core/duty/ruleBreaks.ts); it is screen text only, no Excel
//   or Word reads it.
// Owner layer: core/cadre (pure: no fs, no Electron, no React); it sits next to `monthFill.ts`, which it serves.
// Why: PR 1.3 (Michael's live test): the sergeant must see at once if the month is fair and why a man has fewer duties
//   (leave, new, permanent post). The range is measured on the men who could serve all the days; the others are named
//   only when they are out of it.
// Covering test: test/pr13-spread.test.ts.
import { addDays, dm, type ISODate } from '../lib/dates';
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
  /** The men out of [min, max] (and the permanent posts). */
  out: SpreadOut[];
  /** Names of the men with 3 days in a row (seats of «Ίδια άτομα» and permanent posts do not count). */
  run3: string[];
  /** How many men have 2 days in a row somewhere in the range. */
  run2: number;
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
  const g = s.guards[d] || {};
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
  const holder = !!s.people.find((p) => p.id === pid)?.post; // a post holder never enters the Λ/Υ-Δ/Υ seats by the fill
  let leave = 0,
    other = 0,
    off = 0,
    free = 0,
    comes = '';
  for (const d of dates) {
    const posts = postsOn(s.settings, d).filter((x) => !co.has(x.k) && !(holder && x.kind === 'ly'));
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
  const run3: string[] = [];
  let run2 = 0;
  for (const p of pool) {
    if (fixed.has(p.id)) continue;
    const has = (i: number) => days[i]?.count.has(p.id) && !days[i].team.has(p.id);
    let two = false;
    let three = false;
    for (let i = 0; i + 1 < days.length; i++)
      if (has(i) && has(i + 1)) {
        two = true;
        if (has(i + 2)) three = true;
      }
    if (two) run2++;
    if (three) run3.push(shortName(p));
  }
  return { min, max, out, run3, run2, days: dates.length };
}

const dutiesWord = (n: number) => (n === 1 ? '1 υπηρεσία' : n + ' υπηρεσίες');

/**
 * The lines the dialog shows: the range and the runs, then one line per man out of the range (at most 8, then «και N
 * ακόμα»). `rest` = `rules.restDays`: with a rest rule the 2 days in a row are the small-unit rule (#563), so the line says it.
 */
export function spreadLines(sp: Spread, rest: number): { head: string; out: string[] } {
  const range = sp.max === sp.min ? 'Ακριβώς ' + dutiesWord(sp.max) : 'Από ' + sp.min + ' ως ' + dutiesWord(sp.max);
  const runs = sp.run3.length
    ? sp.run3.length + ' με 3 μέρες στη σειρά: ' + sp.run3.slice(0, 5).join(', ')
    : 'κανείς 3 μέρες στη σειρά';
  const two = sp.run2 ? ' · 2 μέρες στη σειρά: ' + sp.run2 + (rest > 0 ? ' (κανόνας μικρής μονάδας)' : '') : '';
  const lines = sp.out.slice(0, 8).map((o) => o.name + ' · ' + dutiesWord(o.count) + ' · ' + o.why);
  if (sp.out.length > 8) lines.push('και ' + (sp.out.length - 8) + ' ακόμα');
  return { head: range + ' ο καθένας · ' + runs + two, out: lines };
}
