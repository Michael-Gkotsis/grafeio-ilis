// The limit of duties of a soldier: the count, the «over the limit» reason and the numbers for the screens.
//
// Purpose: `dutyLimitOf` (the limit of one soldier), `dutyCount`, `limitBlock` (the reason for `ruleBlock`), `limitsOn`,
//   `dutyLimitInfo` («18 από 19» for the duty check and the cards), `skippedForLimit` (for «Γιατί αυτός;») and the
//   call-scoped switches `withLimitGate` / `withoutLimit` that the auto-fill uses.
// Does NOT: fill the posts that stay empty because everybody reached the limit (autofillLimit.ts) or apply the other rules
//   (dutyCheck.ts).
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: @decision Michael 24/11: «Όριο 19 υπηρεσίες κάποιος και μετά να συμπληρώνει τους υπόλοιπους μέχρι να έρθουν even. Και
//   προειδοποίηση όταν ξεπερνάει το όριο.» The limit comes from the rules (`Rules.dutyMax`) or is his own
//   (`Person.dutyMax`, wins); the period is `Rules.dutyMaxPer`: 'all' (every duty the app knows, like «Όλοι οι μήνες» in the
//   duty check) or 'month'. The day itself does not count. The auto-fill does not take someone at the limit while another
//   person exists; by hand it asks for confirmation (`ruleBlock`), never blocks.
// Covering test: test/duty-limit*.test.ts.
import { dayGuards } from './liveGuards';
import type { ISODate } from '../lib/dates';
import type { Rules } from '../model/dutyRules';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import { cadreSeatLimit, limited, monthDuties, seatLimitTxt } from './dutyIndex';
import { statOf } from './dutyStats';
import { cadreOf, dutyPool, personMap } from './indexes';

/** A limit: how many, per what period, and whether it is his own (`Person.dutyMax`). */
export interface DutyLimit {
  max: number;
  per: 'all' | 'month';
  own: boolean;
}

const posInt = (v: unknown): number => {
  const n = Math.floor(Number(v));
  return n > 0 && Number.isFinite(n) ? n : 0;
};

/** The limit of a soldier: his own first, then the one of the rules; null = no limit. */
export function dutyLimitOf(
  rules: Pick<Rules, 'dutyMax' | 'dutyMaxPer'>,
  p: Pick<Person, 'dutyMax'> | undefined,
): DutyLimit | null {
  const own = posInt(p?.dutyMax);
  const max = own || posInt(rules.dutyMax);
  return max ? { max, per: rules.dutyMaxPer === 'month' ? 'month' : 'all', own: !!own } : null;
}

/**
 * How many duties he has in the period of the limit; `withDay` counts the day itself too (the card counts «today»).
 * 'all' = every duty the app knows (calendar, Excel, earlier baseline).
 */
export function dutyCount(
  s: AppState,
  date: ISODate,
  pid: number,
  per: 'all' | 'month',
  idx?: Map<number, Set<ISODate>>,
  withDay = false,
): number {
  if (per === 'month') return monthDuties(s, date, pid, idx, withDay);
  const st = statOf(s, pid);
  let n = st.total;
  if (!withDay) {
    let k = 0;
    for (let i = st.log.length - 1; i >= 0 && st.log[i].d >= date; i--)
      if (st.log[i].d === date) {
        n--;
        k++;
      }
    if (k > 1 && st.once?.includes(date)) n += k - 1; // the day counted 1 in the total: only that 1 is taken away
  }
  return n;
}

// One auto-fill of a day keeps the counts of the whole strength once (same day, same result: the counts do not depend on
// the posts being filled). `off` = the fill of «over the limit» posts, where the limit does not apply. The scope is an
// object, not a module variable, like `fillScope` in twoPerDay.ts.
const limitScope: { gate: { date: ISODate; n: Map<number, number> } | null; off: boolean } = { gate: null, off: false };

/** Runs `run` with the counts of the day in `n` (pid → count); both are cleared after it. */
export function withLimitGate<T>(date: ISODate, n: Map<number, number>, run: () => T): T {
  limitScope.gate = n.size ? { date, n } : null;
  try {
    return run();
  } finally {
    limitScope.gate = null;
    limitScope.off = false;
  }
}

/** Runs `run` where the limit does not apply (the posts nobody under the limit could take). */
export function withoutLimit<T>(run: () => T): T {
  limitScope.off = true;
  try {
    return run();
  } finally {
    limitScope.off = false;
  }
}

/**
 * «Πάνω από το όριο»: the reason when this day would be over his limit. Not for the cadre or the ΕΠΟΠ/ΟΒΑ (they have
 * the monthly limit). Null = under the limit or no limit.
 */
export function limitBlock(s: AppState, date: ISODate, pid: number, idx?: Map<number, Set<ISODate>>): string | null {
  if (pid <= 0 || limitScope.off) return null;
  const p = personMap(s.people).get(pid);
  if (!p) return null;
  // the cheap test first (is there a limit), then the costly one (ΕΠΟΠ / cadre): without a limit the fill does not
  // pay for the second (check 25/11)
  const lim = dutyLimitOf(s.rules, p);
  if (!lim || limited(p, s.settings.lists)) return null;
  const gate = limitScope.gate;
  const n = (gate?.date === date ? gate.n.get(pid) : undefined) ?? dutyCount(s, date, pid, lim.per, idx);
  return n >= lim.max ? 'Πάνω από το όριο: θα είναι η ' + (n + 1) + 'ή υπηρεσία του (όριο ' + lim.max + ')' : null;
}

/**
 * The permanent person of a post goes in even over his limit (@decision Michael 25/11: «όπως τώρα + ειδοποίηση»); this
 * gives his count and limit when this day is over it, for the warning of the fill. Null = under the limit, no limit,
 * or a cadre member / ΕΠΟΠ (they have the monthly limit). Unlike `limitBlock` it ignores `withoutLimit`.
 */
export function fixedOverLimit(
  s: AppState,
  date: ISODate,
  pid: number,
  idx?: Map<number, Set<ISODate>>,
): { n: number; max: number } | null {
  const p = personMap(s.people).get(pid);
  const lim = dutyLimitOf(s.rules, p);
  if (!lim || !p || limited(p, s.settings.lists)) return null;
  const gate = limitScope.gate;
  const n = (gate?.date === date ? gate.n.get(pid) : undefined) ?? dutyCount(s, date, pid, lim.per, idx);
  return n >= lim.max ? { n, max: lim.max } : null;
}

/** Is any limit set (in the rules or on a soldier)? Without one nothing in the fill changes. */
export const limitsOn = (s: Pick<AppState, 'rules' | 'people'>) =>
  !!posInt(s.rules.dutyMax) || s.people.some((p) => posInt(p.dutyMax));

/** «18 από 19» for the duty check and the cards. `over`: past the limit. */
export interface LimitInfo {
  n: number;
  txt: string;
  limit: string;
  per: 'all' | 'month';
  over: boolean;
  own: boolean;
}

/**
 * The count against the limit of a person: a soldier = the limit of duties; a cadre member in a soldiers' post = the
 * monthly limit of the posts. Null = no limit (or an ΕΠΟΠ/ΟΒΑ, who has the monthly limit).
 * @param withDay the day itself counts (default: yes, for the cards)
 */
export function dutyLimitInfo(s: AppState, date: ISODate, p: Person, withDay = true): LimitInfo | null {
  if (p.cid) {
    const c = cadreOf(s, p.id);
    if (!c) return null;
    const l = cadreSeatLimit(s, c);
    const n = monthDuties(s, date, p.id, undefined, withDay);
    return {
      n,
      limit: seatLimitTxt(l),
      txt: n + ' από ' + seatLimitTxt(l),
      per: 'month',
      over: n > l.base,
      own: l.src !== 'cat',
    };
  }
  if (limited(p, s.settings.lists)) return null;
  const lim = dutyLimitOf(s.rules, p);
  if (!lim) return null;
  const n = dutyCount(s, date, p.id, lim.per, undefined, withDay);
  return { n, limit: String(lim.max), txt: n + ' από ' + lim.max, per: lim.per, over: n > lim.max, own: lim.own };
}

/** How many people at the limit have no post on the day (for «Γιατί αυτός;»). */
export function skippedForLimit(s: AppState, date: ISODate): number {
  if (!limitsOn(s)) return 0;
  const busy = new Set(Object.values(dayGuards(s, date) || {}));
  let k = 0;
  for (const p of dutyPool(s)) {
    if (busy.has(p.id)) continue;
    const l = dutyLimitOf(s.rules, p);
    if (l && dutyCount(s, date, p.id, l.per) >= l.max) k++;
  }
  return k;
}

/**
 * The «Γιατί αυτός;» parts about the limit: the count of this duty, or a ⚠ when he entered over the limit, and how many
 * others were left out because they reached it (`skipped`, counted once per day when missing).
 */
export function limitWhy(s: AppState, date: ISODate, pid: number, skipped?: number): string[] {
  const parts: string[] = [];
  const lim = dutyLimitOf(s.rules, personMap(s.people).get(pid));
  if (lim) {
    const n = dutyCount(s, date, pid, lim.per);
    parts.push(
      n >= lim.max
        ? '⚠ πάνω από το όριο υπηρεσιών: ' + (n + 1) + 'ή, όριο ' + lim.max + ' (δεν υπήρχε άλλος κάτω από το όριο)'
        : n + 1 + 'ή υπηρεσία, όριο ' + lim.max,
    );
  }
  const skp = skipped ?? skippedForLimit(s, date);
  if (skp) parts.push(skp + (skp === 1 ? ' παραλείφθηκε' : ' παραλείφθηκαν') + ' επειδή έφτασαν το όριο υπηρεσιών');
  return parts;
}
