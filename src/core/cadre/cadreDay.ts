// The cadre of one day: each active member with his ΗΚΑΙ row and column, and the four numbers of a group.
//
// Purpose: `cadreDay` (the members of a day), `countOf` (present, prevented, absent), `kindOfCol`, `memberName`.
// Does NOT: count by its own rule (`cadreClassify` of core/duty/hkaiCount does, the code of the ΗΚΑΙ) or draw anything.
// Owner layer: core/cadre (no fs, no Electron, no React).
// Why: @decision Michael 15/12 (PA.3): the numbers of the cadre are the ones of the ΗΚΑΙ; 23/12: «Σήμερα» shows the same
//   numbers when «Στρατιώτες» is closed, so «Δύναμη» and «Σήμερα» read them from here (moved from pages/strength).
// Covering test: test/pa3-cadre-strength.test.ts, test/closed-today.test.ts.
import { cadreOn } from '../people/strengthDay';
import { dmy, type ISODate } from '../lib/dates';
import type { Cadre } from '../model/cadreRecord';
import type { AppState } from '../model/state';
import { dutyColsOn } from '../duty/kolyomenoi';
import { cadreClassify } from '../duty/hkaiCount';
import { partStates } from '../duty/hkaiJoined';
import { hkColLabel, hkRowList, isKolCol } from '../people/hkRows';
import { rankTxt } from '../people/ranks';
import { cadreStateOn } from './cadre';

/** What a member is on the day: `ey` counts as present but is shown apart. */
export type CadreKind = 'present' | 'ey' | 'kol' | 'away';

/** One active cadre member on the day, with the ΗΚΑΙ row and column the paper gives him. */
export interface CadreMember {
  c: Cadre;
  /** ΗΚΑΙ row key (`hkaiClassify` row). */
  row: string;
  /** ΗΚΑΙ column, null = counts in no column (present). */
  col: string | null;
  kind: CadreKind;
  /** The status or duty in words, '' when present. */
  reason: string;
  /** «ως 18/12» for a declared status, '' otherwise. */
  range: string;
  /** The name of the duty of the cadre schedule (only when the day's state comes from it): «ΑΥ», «Λ/Υ»… */
  duty: string;
}

/** The cadre of a day. `named` false = the unit keeps only numbers in Ρυθμίσεις (no list with names). */
export interface CadreDay {
  date: ISODate;
  named: boolean;
  members: CadreMember[];
  /** The total the ΗΚΑΙ uses when `named` is false (the numbers of Ρυθμίσεις). */
  fixedTotal: number;
  /**
   * A joined state with `named`: the typed numbers (ΗΚΑΙ row → count) of the offices that have no list. The ΗΚΑΙ counts
   * them as present, so the screens add them to Δύναμη and Παρόντες; they have no names.
   */
  unnamed?: Record<string, number>;
}

/** The four numbers of a group of members. `present` includes `ey`. */
export interface CadreCounts {
  total: number;
  present: number;
  kol: number;
  away: number;
  ey: number;
}

/** The kind of a ΗΚΑΙ column, exactly as `hkaiCounts` splits it (prevented, else absent). */
export function kindOfCol(col: string | null, lists: AppState['settings']['lists']): CadreKind {
  if (!col) return 'present';
  if (col === 'ey') return 'ey';
  return isKolCol(col, lists) ? 'kol' : 'away';
}

/** «rank last first» of a member, as `dutyNcos` writes him. */
export const memberName = (c: Cadre): string => [rankTxt(c), c.last, c.first].filter(Boolean).join(' ');

/**
 * The active cadre of `date`, in the order of the list.
 * @param onDuty `dutyColsOn(s, date)`, passed by `cadreSeries` so a day is built once
 */
export function cadreMembersOn(s: AppState, date: ISODate, onDuty?: ReturnType<typeof dutyColsOn>): CadreMember[] {
  // a joined state: each office by its own lists, as its ΗΚΑΙ counts them
  if (s.joined) return partStates(s).flatMap((part) => cadreMembersOn(part, date));
  const lists = s.settings.lists;
  return cadreClassify(s, date, onDuty ?? dutyColsOn(s, date)).map((w) => {
    const c = w.c as Cadre;
    const kind = kindOfCol(w.col, lists);
    if (kind === 'present') return { c, row: w.row, col: w.col, kind, reason: '', range: '', duty: '' };
    const st = cadreStateOn(s, c.id, date);
    const declared = st && !st.roster;
    return {
      c,
      row: w.row,
      col: w.col,
      kind,
      reason: st?.label || hkColLabel(w.col as string, lists),
      range: declared ? 'ως ' + dmy(st.abs.to) : '',
      duty: st?.roster ? st.label : '',
    };
  });
}

/** The cadre of `date`; with no list of names only the total of Ρυθμίσεις is known. */
export function cadreDay(s: AppState, date: ISODate): CadreDay {
  const named = (s.cadreList || []).some((c) => cadreOn(c, date));
  const fixedTotal = hkRowList(s.settings.lists).reduce((a, r) => a + (s.settings.cadre[r] || 0), 0);
  const unnamed = named && s.joined && fixedTotal ? { unnamed: s.joined.cadreFixed } : undefined;
  return { date, named, members: named ? cadreMembersOn(s, date) : [], fixedTotal, ...unnamed };
}

/** How many cadre of the day have no name (`CadreDay.unnamed`). */
export const unnamedOf = (d: Pick<CadreDay, 'unnamed'>): number =>
  Object.values(d.unnamed ?? {}).reduce((a, n) => a + n, 0);

/**
 * Present, prevented and absent of some members (`present` also holds the `ey`).
 * @param unnamed cadre with no name, counted as present (`unnamedOf`)
 */
export function countOf(ms: CadreMember[], unnamed = 0): CadreCounts {
  const n = { total: ms.length + unnamed, present: unnamed, kol: 0, away: 0, ey: 0 };
  for (const m of ms) {
    if (m.kind === 'kol') n.kol++;
    else if (m.kind === 'away') n.away++;
    else {
      n.present++;
      if (m.kind === 'ey') n.ey++;
    }
  }
  return n;
}
