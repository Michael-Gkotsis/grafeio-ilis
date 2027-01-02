// «Μετρά για 1»: who has 2+ duties on a day and no answer yet, so the screen can ask after an assign or a fill.
//
// Purpose: `onceCandidates` (the people to ask about), `onceText` (the question), `onceStaff` (the key of a post seat).
// Does NOT: keep the answer (command `setDutyOnce`) or show the dialog (renderer/features/duty-once).
// Owner layer: core/cadre (pure: no fs, no Electron, no React); it reads the cadre schedule, so it is not in core/duty.
// Why: @decision Michael 26/11: ask only when the action RAISED the duties of the person on that day, not for doubles
//   that were there before.
// Covering test: test/duty-once-2611.test.ts.
import { dayGuards } from '../duty/liveGuards';
import { dmy, type ISODate } from '../lib/dates';
import { shortName } from '../model/person';
import type { AppState } from '../model/state';
import { bareOf, codeOf } from '../duty/dutyCodes';
import { logKey } from '../duty/fromAbove';
import { isOnce, onceKeyOfCadre, onceKeyOfPid } from '../duty/dutyOnce';
import { cadreOf, personMap } from '../duty/indexes';
import { postBy } from '../duty/posts';
import { rankTxt } from '../people/ranks';
import { dutyCfgOf, serviceOf } from './dutyCfg';
import { dayOf } from './dutyCount';

/** One person to ask about: the day, his «Μετρά για 1» key, his name, the codes of his duties and how many. */
export interface OnceItem {
  date: ISODate;
  who: string;
  name: string;
  codes: string[];
  n: number;
}
interface DayCnt {
  name: string;
  codes: string[];
}

// The duties of every person on the day: key → codes (posts and duties without a post for soldiers; posts and the
// schedule for cadre members).
function dayCounts(s: AppState, d: ISODate): Map<string, DayCnt> {
  const out = new Map<string, DayCnt>();
  const people = personMap(s.people);
  const cfg = dutyCfgOf(s.settings);
  const add = (who: string, name: () => string, code: string) => {
    const x = out.get(who);
    if (x) x.codes.push(code);
    else out.set(who, { name: name(), codes: [code] });
  };
  const soldier = (pid: number) => () => (people.get(pid) ? shortName(people.get(pid)!) : String(pid));
  const g = dayGuards(s, d) || {};
  for (const k in g) {
    const pid = g[k];
    const post = pid > 0 ? postBy(s, k) : undefined;
    if (post) add(onceKeyOfPid(pid), soldier(pid), codeOf(s.settings, k, post.kind));
  }
  for (const e of s.dutyLog?.[d] || [])
    if (e.pid > 0) add(onceKeyOfPid(e.pid), soldier(e.pid), bareOf(logKey(e), e.kind));
  for (const c of s.cadreList || []) {
    const x = dayOf(s, c.id, d);
    if (!x) continue;
    const name = () => rankTxt(c) + ' ' + c.last;
    for (const r of x.roster) add(onceKeyOfCadre(c.id), name, serviceOf(cfg, r.svc)?.svc.short || '?');
    for (const y of x.seat)
      add(
        onceKeyOfCadre(c.id),
        name,
        y.svc ? y.svc.short : y.k ? codeOf(s.settings, y.k, postBy(s, y.k)?.kind || 'other') : 'Σ',
      );
  }
  return out;
}

/**
 * The people who have 2+ duties on one of `dates` in `next`, more than in `prev`, and no answer yet. `whos`: only
 * these keys (an assign asks about its own person only). Sorted by day.
 */
export function onceCandidates(prev: AppState, next: AppState, dates: ISODate[], whos?: string[]): OnceItem[] {
  return [...new Set(dates)].sort().flatMap((d) => {
    const was = dayCounts(prev, d);
    return [...dayCounts(next, d)].flatMap(([who, x]) =>
      x.codes.length < 2 ||
      (whos && !whos.includes(who)) ||
      isOnce(next.dutyOnce, d, who) ||
      x.codes.length <= (was.get(who)?.codes.length || 0)
        ? []
        : [{ date: d, who, name: x.name, codes: x.codes, n: x.codes.length }],
    );
  });
}

/** «Ο/Η ΛΧΙΑΣ Χ έχει 2 υπηρεσίες στις 12/12/2026 (Θ1α/Μ2). Πόσες μετρούν;» */
export const onceText = (x: OnceItem): string =>
  'Ο/Η ' + x.name + ' έχει ' + x.n + ' υπηρεσίες στις ' + dmy(x.date) + ' (' + x.codes.join('/') + '). Πόσες μετρούν;';

/** The «Μετρά για 1» key of a post seat number (soldier or cadre); null for an empty seat. */
export const onceStaff = (s: AppState, pid: number): string | null => {
  const c = pid < 0 ? cadreOf(s, pid) : undefined;
  return c ? onceKeyOfCadre(c.id) : pid > 0 ? onceKeyOfPid(pid) : null;
};
