// The duties of a soldier for the card, counted by the app's own statistics.
//
// Purpose: `soldierDuty`: totals, months, the previous duties and the list of days.
// Does NOT: count by itself (`rangeStats` of core/duty/dutyStats).
// Owner layer: core/card (pure).
// Why: the numbers of the paper are the numbers of the card on the screen.
// Covering test: test/person-card-core.test.ts.
import { baseTotal, dutyStats, rangeStats, type DutyStat } from '../duty/dutyStats';
import { aboveOn, aboveText } from '../duty/fromAbove';
import { postBy, postsOf } from '../duty/posts';
import type { ISODate } from '../lib/dates';
import { KIND_NAME, type DutyKind } from '../model/duty';
import { everyBlock } from '../model/settingsAccess';
import type { AppState } from '../model/state';
import type { DutyData, DutyMonth } from './duty';
import { caps, codeCaps } from './text';

const ORDER = Object.keys(KIND_NAME);

const lastDay = (ym: string) =>
  ym + '-' + String(new Date(+ym.slice(0, 4), +ym.slice(5), 0).getDate()).padStart(2, '0');

/** The word of a duty key: the own duty by its name, else the name of the kind. */
function keyName(s: AppState, key: string): string {
  const own = key.startsWith('b:') ? everyBlock(s.settings).find((b) => 'b:' + b.id === key)?.name : undefined;
  return caps(own || KIND_NAME[key as DutyKind] || KIND_NAME.other);
}

/** The place of one duty of the log: the duty and the code of the seat; «from above» duties keep their own words. */
function placeOf(s: AppState, pid: number, e: DutyStat['log'][number]): string {
  if (!e.k) {
    const above = aboveOn(s, e.d).find((y) => y.pid === pid && y.kind === e.kind);
    return above ? codeCaps(aboveText(above)) : keyName(s, e.t || e.kind);
  }
  const post = postsOf(s.settings).find((q) => q.k === e.k) || postBy(s, e.k);
  if (!post) return keyName(s, e.t || e.kind);
  if (e.kind === 'ly') return caps(post.label);
  const name = keyName(s, e.t || e.kind);
  return post.code && caps(post.code) !== name ? name + ' ' + post.code : name;
}

/** The months of the range that hold a duty, oldest first, each counted as the app counts a range. */
function monthsOf(s: AppState, pid: number, st: Map<number, DutyStat>, from: ISODate, to: ISODate): DutyMonth[] {
  const x = st.get(pid);
  if (!x) return [];
  const yms = [...x.log.map((e) => e.d.slice(0, 7)), ...Object.keys(x.handM || {})]
    .filter((ym) => ym + '-01' <= to && lastDay(ym) >= from)
    .sort();
  return [...new Set(yms)].flatMap((ym) => {
    const a = from > ym + '-01' ? from : ym + '-01';
    const b = to < lastDay(ym) ? to : lastDay(ym);
    const m = rangeStats(s, a, b, false, st).get(pid);
    if (!m) return [];
    const byKey: Record<string, number> = { ...m.hand };
    for (const e of m.log) byKey[e.t || e.kind] = (byKey[e.t || e.kind] || 0) + 1;
    return [{ ym, total: m.total, byKey }];
  });
}

/**
 * The duties of soldier `pid` in the days `from`..`to`. `whole` = the range is the whole time: the previous duties
 * without a date count too, as on the card of the screen.
 */
export function soldierDuty(s: AppState, pid: number, range: [ISODate, ISODate], whole: boolean): DutyData {
  const x = dutyStats(s).get(pid);
  const st = new Map<number, DutyStat>(x ? [[pid, x]] : []);
  const [from, to] = range;
  const all = rangeStats(s, from, to, whole, st).get(pid);
  const months = monthsOf(s, pid, st, from, to);
  const keys = new Set(months.flatMap((m) => Object.keys(m.byKey)));
  const rank = (k: string) => (k.startsWith('b:') ? ORDER.length : ORDER.indexOf(k));
  const names = new Map(
    [...keys].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b)).map((k) => [k, keyName(s, k)]),
  );
  return {
    total: all?.total || 0,
    hol: all?.hol || 0,
    months,
    before: whole ? baseTotal(s.baseline?.[pid]) : 0,
    names,
    days: (all?.log || [])
      .slice()
      .sort((a, b) => a.d.localeCompare(b.d))
      .map((e) => ({ d: e.d, place: placeOf(s, pid, e) })),
  };
}
