// The table of «Θάλαμοι › Πίνακας»: a line for each θάλαμος (or ουλαμός) with its beds, φοριαμοί and who sleeps tonight.
//
// Purpose: `coverTable` (sections, lines, total), `tonightTotal`, `hasPlatoons` and `coverPercent`.
// Does NOT: count by itself: the places come from `coverageOf`, the night from `tonightCount`.
// Owner layer: renderer/pages/rooms (pure). Why: the table, the cards and the page of a θάλαμος say the same numbers.
// @decision Michael 1/1/2027: the numbers of a line always add up.
// Covering test: test/rooms-cover.test.ts.
import type { ISODate } from '../../../../core/lib/dates';
import { platoonsOf } from '../../../../core/model/settingsAccess';
import type { AppState } from '../../../../core/model/state';
import { type CoverCount, type CoverRow, coverageOf } from '../../../../core/rooms/coverage';
import { tonightCount } from '../../../../core/rooms/tonight';

/** 's' soldiers, 'c' στελέχη; undefined = everybody. */
export type Kind = 's' | 'c' | undefined;

/**
 * A line of the table. `drawn` false = no κάτοψη, so there are no numbers. `rest` = the people who belong to no line
 * (only their «Χωρίς» columns count). `open` = the θάλαμος a press on the name opens.
 */
export interface CoverLine extends CoverCount {
  key: string;
  name: string;
  drawn: boolean;
  rest?: true;
  open?: number | string;
  tonight: { in: number; of: number };
}
export interface CoverSection {
  kind: 's' | 'c';
  title?: string;
  lines: CoverLine[];
}
export interface CoverTable {
  sections: CoverSection[];
  total: CoverLine;
  /** A column of broken or kept beds shows only when one exists. */
  off: boolean;
  hold: boolean;
}

const COUNTS = [
  'beds',
  'taken',
  'free',
  'off',
  'hold',
  'noBed',
  'lockers',
  'lockersTaken',
  'shared',
  'noLocker',
] as const;
const NOBODY = { in: 0, of: 0 };

const add = (key: string, name: string, lines: CoverLine[]): CoverLine => ({
  ...(Object.fromEntries(COUNTS.map((k) => [k, lines.reduce((n, l) => n + l[k], 0)])) as unknown as CoverCount),
  key,
  name,
  drawn: lines.some((l) => l.drawn),
  tonight: lines.reduce((a, l) => ({ in: a.in + l.tonight.in, of: a.of + l.tonight.of }), NOBODY),
});

type Night = ReturnType<typeof tonightCount>;

const lineOf = (r: CoverRow, night: Night): CoverLine => ({
  ...r,
  key: r.plan ?? `room${r.room}`,
  drawn: r.plan !== null,
  // why: a θάλαμος of soldiers is known by its room number, one of στελέχη by its plan
  open: r.plan === null ? undefined : r.kind === 's' ? r.room : r.plan,
  tonight: (r.plan && night[r.plan]) || NOBODY,
});

// The people with no bed or φοριαμό that no θάλαμος counts (soldiers with no room, στελέχη), so the columns add up.
function rest(key: string, total: CoverCount, lines: CoverLine[]): CoverLine[] {
  const left = (k: 'noBed' | 'noLocker') => total[k] - lines.reduce((n, l) => n + l[k], 0);
  const [noBed, noLocker] = [left('noBed'), left('noLocker')];
  if (!noBed && !noLocker) return [];
  return [{ ...add(key, 'Χωρίς θάλαμο', []), drawn: true, rest: true, noBed, noLocker }];
}

// One line for each ουλαμός, then the θάλαμοι that belong to none.
function byPlatoon(s: AppState, rows: CoverRow[], night: Night): CoverLine[] {
  const platoons = platoonsOf(s.settings);
  const here = (list: CoverRow[]) => list.map((r) => lineOf(r, night));
  const lines = platoons.map((u, i) => add(`u${i}`, u.name, here(rows.filter((r) => u.rooms.includes(r.room!)))));
  const used = new Set(platoons.flatMap((u) => u.rooms));
  const other = rows.filter((r) => !used.has(r.room!));
  return other.length ? [...lines, add('u-none', 'Χωρίς ουλαμό', here(other))] : lines;
}

/** True when «Ανά ουλαμό» says something that the total does not. */
export const hasPlatoons = (s: Pick<AppState, 'settings'>): boolean => platoonsOf(s.settings).length > 1;

/** @param o.platoon - the θάλαμοι of soldiers summed by ουλαμός (στελέχη have none) */
export function coverTable(s: AppState, day: ISODate, o: { kind?: Kind; platoon?: boolean } = {}): CoverTable {
  const cover = coverageOf(s);
  const night = tonightCount(s, day);
  const section = (kind: 's' | 'c'): CoverSection => {
    const rows = cover.rows.filter((r) => r.kind === kind);
    const platoon = kind === 's' && !!o.platoon && hasPlatoons(s);
    const lines = platoon ? byPlatoon(s, rows, night) : rows.map((r) => lineOf(r, night));
    const all = [...lines, ...rest(`rest-${kind}`, cover.total[kind], lines)];
    return { kind, ...(kind === 'c' && { title: 'Στελέχη' }), lines: all };
  };
  const sections = (['s', 'c'] as const)
    .filter((k) => !o.kind || o.kind === k)
    .map(section)
    .filter((x) => x.lines.length);
  const lines = sections.flatMap((x) => x.lines);
  const total = { ...add('total', 'Σύνολο', lines), drawn: true };
  return { sections, total, off: total.off > 0, hold: total.hold > 0 };
}

/** Taken of the beds that are not broken, 0 to 100. A θάλαμος with no usable bed is 0. */
export const coverPercent = (l: Pick<CoverCount, 'beds' | 'off' | 'taken'>): number =>
  l.beds > l.off ? Math.round((100 * l.taken) / (l.beds - l.off)) : 0;

/** The people with a bed who sleep in the camp that night, of everybody with a bed. */
export function tonightTotal(s: AppState, day: ISODate, kind?: Kind): { in: number; of: number } {
  const night = tonightCount(s, day);
  return (s.roomPlans ?? [])
    .filter((p) => !kind || p.kind === kind)
    .reduce((a, p) => ({ in: a.in + night[p.id].in, of: a.of + night[p.id].of }), NOBODY);
}
