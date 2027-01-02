// What the office buttons of a page count for each office of a total.
//
// Purpose: `countBy` (ids of the offices of the people → a map) and the counts of the pages: `strengthCounts` (Δύναμη and
//   Στρατιώτες), `cadreCounts` (Στελέχη), `hkaiTotals` (ΗΚΑΙ), `gearCounts`
//   (Οπλισμός, Οχήματα).
// Does NOT: join offices, draw anything or add up the lines of a tree (model/rows.ts does).
// Owner layer: renderer/widgets/office-row. Why: a button must say the number the page under it shows, so each page hands
//   the row its own count. The status pages have theirs in pages/statuses/model/whoView.ts.
// Covering test: test/office-row.test.ts.
import type { Gear } from '../../../../core/assets/gear';
import { hkaiClassify } from '../../../../core/duty/hkaiCount';
import { strengthOn } from '../../../../core/duty/indexes';
import { cadreOn } from '../../../../core/people/strengthDay';
import { officeFinder } from '../../../../core/org';
import type { ISODate } from '../../../../shared/dates';
import type { AppState } from '../../../../shared/domain';

/** Office id → how many the page counts for it. */
export type OfficeCounts = Map<string, number>;

/** A pure count of a joined state; must be stable (module level or memoised), the row recounts when it changes. */
export type CountOffices = (joined: AppState) => OfficeCounts;

/** Counts the soldiers (`pids`) and cadre members (`cids`) by office; a person of no office is left out. */
export function countBy(joined: AppState, pids: number[], cids: string[] = []): OfficeCounts {
  const out: OfficeCounts = new Map();
  if (!joined.joined) return out;
  const find = officeFinder(joined.joined);
  const add = (id: string) => {
    if (id) out.set(id, (out.get(id) ?? 0) + 1);
  };
  pids.map(find.ofPid).map(add);
  cids.map(find.ofCid).map(add);
  return out;
}

const activeCids = (s: AppState) => (s.cadreList ?? []).filter((c) => c.active).map((c) => c.id);

/** Οπλισμός / Οχήματα: the items of each office. `live` = the own office while its own screen is shown (it may have changed). */
export const gearCounts =
  (kind: 'weapons' | 'vehicles', live?: () => Gear): CountOffices =>
  (s) =>
    new Map(
      (s.joined?.parts ?? []).map((p) => {
        const gear = p.own && live ? live() : p.gear;
        return [p.id, (gear?.[kind] ?? []).reduce((n, l) => n + l.total, 0)];
      }),
    );

/** Στελέχη: the active members. */
export const cadreCounts: CountOffices = (s) => countBy(s, [], activeCids(s));

/** Δύναμη and Στρατιώτες (today, soldiers): the «Δύναμη» of the day for the side the page shows (`svWho`: missing = soldiers, `cadre`, `all`). */
export const strengthCounts =
  (date: ISODate, who: unknown): CountOffices =>
  (s) =>
    countBy(
      s,
      who === 'cadre' ? [] : strengthOn(s, date).map((p) => p.id),
      who === 'cadre' || who === 'all' ? (s.cadreList ?? []).filter((c) => cadreOn(c, date)).map((c) => c.id) : [],
    );

/** ΗΚΑΙ: the total of the day: soldiers, cadre and the cadre numbers typed by an office with no cadre list. */
export const hkaiTotals =
  (date: ISODate): CountOffices =>
  (s) => {
    const who = hkaiClassify(s, date).who;
    const out = countBy(
      s,
      who.flatMap((w) => (w.kind === 'cadre' ? [] : [w.p!.id])),
      who.flatMap((w) => (w.kind === 'cadre' ? [w.c!.id] : [])),
    );
    for (const part of s.joined?.parts ?? []) {
      const typed = Object.values(part.cadreFixed).reduce((a, n) => a + n, 0);
      if (typed) out.set(part.id, (out.get(part.id) ?? 0) + typed);
    }
    return out;
  };
