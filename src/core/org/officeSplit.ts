// The soldiers and the cadre of each office of a total, and the «Δύναμη» of the whole total.
//
// Purpose: `splitByOffice` (office id → soldiers and cadre, counted as the ΗΚΑΙ counts them) and `totalRow` (the sum of
//   the lines of `orgRows`).
// Does NOT: read a copy, join offices or draw anything.
// Owner layer: core/org (no fs, no Electron, no React).
// Why: «Σήμερα» and the chip of the top bar must show the same number as «Δύναμη» and «ΗΚΑΙ» of the total.
// Covering test: test/office-split.test.ts.
import { hkaiClassify } from '../duty/hkaiCount';
import type { ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import { officeFinder } from './officeNodes';
import { ownCounts } from './ownPart';
import { sumRows, type OfficeRow } from './sums';

export interface OfficeSplit {
  soldiers: number;
  cadre: number;
}

const sumOf = (rows: Record<string, number>): number => Object.values(rows).reduce((a, n) => a + n, 0);

/** The own office from its live state: the joined state may be older than the last change here. */
function ownSplit(s: AppState, date: ISODate): OfficeSplit {
  const { who, fixed } = hkaiClassify(s, date);
  const cadre = who.reduce((a, w) => a + (w.kind === 'cadre' ? 1 : 0), 0);
  return { soldiers: who.length - cadre, cadre: cadre + sumOf(fixed) };
}

/**
 * @param joined a joined state (`joined.parts` names its offices); one pass of the ΗΚΑΙ classification
 * @param own the own office, when it is one of the total: its numbers come from its live state
 * @returns one entry for each office of the joined state (also 0 and 0); typed cadre numbers are cadre
 */
export function splitByOffice(
  joined: AppState,
  date: ISODate,
  own?: { id: string; state: AppState },
): Map<string, OfficeSplit> {
  const parts = joined.joined?.parts ?? [];
  const out = new Map(parts.map((p) => [p.id, { soldiers: 0, cadre: sumOf(p.cadreFixed) }]));
  if (joined.joined) {
    const find = officeFinder(joined.joined);
    for (const w of hkaiClassify(joined, date).who) {
      const at = out.get(w.kind === 'cadre' ? find.ofCid(w.c!.id) : find.ofPid(w.p!.id));
      if (!at) continue;
      if (w.kind === 'cadre') at.cadre++;
      else at.soldiers++;
    }
  }
  if (own) {
    if (ownCounts(own.state)) out.set(own.id, ownSplit(own.state, date));
    else out.delete(own.id);
  }
  return out;
}

/** The part of a line of `orgRows` the sum reads. */
export interface TotalLine {
  row: OfficeRow | null;
  last?: unknown;
  self?: true;
  sub?: readonly unknown[];
}

/** «Σύνολο»: the offices that have numbers (a line with offices below counts its whole subtree). `null` when none has. */
export function totalRow(lines: readonly TotalLine[]): OfficeRow | null {
  const has = lines.flatMap((l) => ((l.self || l.last || l.sub?.length) && l.row ? [l.row] : []));
  return has.length ? sumRows(has) : null;
}
