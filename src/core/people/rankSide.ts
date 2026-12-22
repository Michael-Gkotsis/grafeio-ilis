// «Μετρά ως»: does a rank count as Αξιωματικός or as Οπλίτης (PR 3 of the 2027 ranks).
//
// Purpose: the ONE rule of the group of a person: `sideOfCadre` / `sideOfSoldier` / `sideOfRow` = 'off' | 'nco' | 'civ',
//   the reader of the stored choices (`readRankSide`) and the ΗΚΑΙ row of a cadre member (`cadreRowOf`).
// Does NOT: count anybody (hkaiCount.ts), move a row on the paper (core/hkai/hkMovedRows.ts) or save (handlers/rankSide.ts).
//   No other file may decide the group with `off.includes(row)` / `nco.includes(row)` about a person.
// Owner layer: core/people (no fs, no Electron, no React).
// Why: @decision Michael 22/12: «a configuration on the Λιστες for each rank, for if it counts as Οπλιτης or Αξιωματικος and
//   then the app to treat it like this». With nothing stored the group is the one of the ΗΚΑΙ row, as before.
// Covering test: test/ranks-side.test.ts.
import { EPOP_ROWS, hkRankOf } from '../duty/indexes';
import type { Cadre } from '../model/cadreRecord';
import type { UserLists } from '../model/lists';
import type { Person } from '../model/person';
import { HK_SOLDIERS_ROW, guessHk, hkRowList, hkRowsOf } from './hkRows';
import { itemKey } from './ranks';

/** The two groups a rank can be set to. */
export type RankSide = 'off' | 'nco';
/** The group of a person: a civilian row is always `civ`. */
export type Side = RankSide | 'civ';

/** The rows of soldiers: always οπλίτες, no choice there. */
export const isSoldierRow = (row: string): boolean => row === HK_SOLDIERS_ROW || EPOP_ROWS.includes(row);

/** The stored choices without junk: rank key → 'off' | 'nco'. Never throws. */
export function readRankSide(v: unknown): Record<string, RankSide> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
  return Object.fromEntries(
    Object.entries(v).flatMap(([k, side]) =>
      itemKey(k) && (side === 'off' || side === 'nco') ? [[itemKey(k), side] as const] : [],
    ),
  );
}

const NONE = new Map<string, RankSide>();
const storedIdx = new WeakMap<object, Map<string, RankSide>>();
function storedOf(lists?: UserLists): Map<string, RankSide> {
  const raw = lists?.rankSide;
  if (!raw || typeof raw !== 'object') return NONE;
  let m = storedIdx.get(raw);
  if (!m) {
    m = new Map(Object.entries(readRankSide(raw)));
    storedIdx.set(raw, m);
  }
  return m;
}
/** True when the user has set at least one rank (else every group is the one of the ΗΚΑΙ row). */
export const hasRankSides = (lists?: UserLists): boolean => storedOf(lists).size > 0;

/** The group of a ΗΚΑΙ row itself; undefined for a row that is not there. */
export function sideOfHkRow(lists: UserLists | undefined, row: string): Side | undefined {
  const r = hkRowsOf(lists);
  return r.off.includes(row) ? 'off' : r.nco.includes(row) ? 'nco' : r.civ.includes(row) ? 'civ' : undefined;
}

/**
 * The group of somebody of rank `rank` who is in ΗΚΑΙ row `row`: a civilian row is civilian, a soldier row is οπλίτης, else
 * the user's choice for the rank, else the group of the row. Undefined only for a row that is not there, with no choice.
 */
export function sideOfRow(lists: UserLists | undefined, rank: string, row: string): Side | undefined {
  const group = sideOfHkRow(lists, row);
  const stored = storedOf(lists);
  if (!stored.size || group === 'civ' || isSoldierRow(row)) return group;
  return stored.get(itemKey(rank || '')) || group;
}

/** Is somebody of rank `rank` in ΗΚΑΙ row `row` counted in the other group than the one of the row? */
export const isMoved = (lists: UserLists | undefined, w: { row: string; rank: string }): boolean =>
  sideOfRow(lists, w.rank, w.row) !== sideOfHkRow(lists, w.row);

/** The ΗΚΑΙ row of a cadre member: his own, else the guess from the rank, else «Λοχίες». */
export function cadreRowOf(lists: UserLists | undefined, c: Pick<Cadre, 'hk' | 'rank' | 'origin'>): string {
  const rows = hkRowList(lists);
  const hk = rows.includes(c.hk) ? c.hk : guessHk(c.rank, lists, c.origin);
  return rows.includes(hk) ? hk : 'Λοχίες';
}

/** The group of a cadre member, with the row the ΗΚΑΙ counts him in. */
export const sideOfCadre = (lists: UserLists | undefined, c: Pick<Cadre, 'hk' | 'rank' | 'origin'>): Side =>
  sideOfRow(lists, c.rank, cadreRowOf(lists, c))!;

/**
 * Like `sideOfCadre`, but from the stored row only (no guess): undefined when the member's row is not there any more and no
 * choice is set. The duty limits, the filters and the duty officers have always read the stored row.
 */
export const sideOfListed = (lists: UserLists | undefined, c: Pick<Cadre, 'hk' | 'rank'>): Side | undefined =>
  sideOfRow(lists, c.rank, c.hk);

/** The group of a soldier, with the row the ΗΚΑΙ counts him in. */
export const sideOfSoldier = (lists: UserLists | undefined, p: Pick<Person, 'rank' | 'origin'>): Side =>
  sideOfRow(lists, p.rank, hkRankOf(p.rank, lists, p.origin))!;
