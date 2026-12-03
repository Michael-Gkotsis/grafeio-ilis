// «Έλεγχος υπηρεσιών» with the cadre schedule: the schedule codes of a month, the cadre rows and one row's numbers.
//
// Purpose: `rosterCodes` (cid → day → codes of the schedule duties that are not already a post), `checkCadres` (the
//   cadre rows of the check), `cadreCheckTotal` (the «Σύν.» of a member on the screen list) and `checkRow` (one
//   row of the grid: the cell text per day, holidays, total with «Μετρά για 1», per kind and per own duty).
// Does NOT: write the Excel (src/main/excelCheck.ts) or draw the screen grid (renderer/shared/lib/sheets/check.ts);
//   both call `checkRow`, so they show the same.
// Owner layer: core/cadre (pure: no fs, no Electron, no React).
// Why: @decision Michael 26/11: the check shows the duties of the cadre schedule too (ΑΥΔΜ, ΕΕΑΣ…) after the post
//   codes, and a day with 2+ duties counts one when the office said «Μετρά για 1».
// Covering test: test/duty-once-2611.test.ts.
import type { ISODate } from '../lib/dates';
import type { Cadre, CadreDuty } from '../model/cadreRecord';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import type { CheckCell } from '../duty/dutyCheckCells';
import { countOf, onceKeyOfCadre, onceKeyOfPid } from '../duty/dutyOnce';
import { cadreSeat, PROV } from '../duty/indexes';
import { dutyCfgOf, serviceOf } from './dutyCfg';
import { dutyIndex } from './dutyCount';

/** cid → day → codes of the cadre schedule, in schedule order. */
export type RosterCodes = Map<string, Map<ISODate, string[]>>;

const NO_DUTIES: CadreDuty[] = [];

/**
 * The duties of the cadre schedule in month `ym` that are not already a post (no `via`: the duty calendar shows the
 * post already): cid → day → codes (the `short` of the service: ΑΥΔΜ, ΕΕΑΣ; «?» for a deleted service).
 */
export function rosterCodes(s: Pick<AppState, 'cadreDuties' | 'settings'>, ym: string): RosterCodes {
  const out: RosterCodes = new Map();
  const cfg = dutyCfgOf(s.settings);
  for (const x of s.cadreDuties || NO_DUTIES) {
    if (x.via || x.date.slice(0, 7) !== ym) continue;
    let m = out.get(x.cid);
    if (!m) {
      m = new Map();
      out.set(x.cid, m);
    }
    const l = m.get(x.date);
    const code = serviceOf(cfg, x.svc)?.svc.short || '?';
    if (l) l.push(code);
    else m.set(x.date, [code]);
  }
  return out;
}

/**
 * The cadre members of the check, in the order of the cadre list: the ones with a post duty this month (`seated`: the
 * post number has a duty) or a duty in the schedule. Members without a post number yet get a provisional one (`PROV`
 * - place in the list), as in the post picker; their codes come from `rosterCodes` by cid.
 */
export function checkCadres(
  s: Pick<AppState, 'cadreList'>,
  roster: Map<string, unknown>,
  seated: (pid: number) => boolean,
): Person[] {
  return (s.cadreList || []).flatMap((c, i) =>
    (c.pid != null ? seated(c.pid) || roster.has(c.id) : roster.has(c.id)) ? [cadreSeat(c, c.pid ?? PROV - i)] : [],
  );
}

/** How many duties a member counts in the screen list of the check (posts and schedule, with «Μετρά για 1»); no `ym` = all. */
export function cadreCheckTotal(s: AppState, c: Cadre, ym?: string): number {
  const m = dutyIndex(s).get(c.id);
  if (!m) return 0;
  let n = 0;
  for (const [d, x] of m) {
    if (ym && d.slice(0, 7) !== ym) continue;
    n += countOf(s.dutyOnce, d, onceKeyOfCadre(c.id), x.roster.length + x.seat.length);
  }
  return n;
}

/** One row of the check grid. `codes[j]`: the text of day j («Θ1α/ΕΕΑΣ»), undefined = no duty. */
export interface CheckRow {
  codes: (string | undefined)[];
  hol: number; // duties on weekends and holidays (every duty)
  total: number; // all duties, a day with «Μετρά για 1» counts one
  byKind: Record<string, number>; // th, mg, ly… (post duties only)
  own: Record<string, number>; // per own duty column (post duties only)
}

/**
 * The numbers of one row of the check. `cells`: the post duties of the person per day (`dutyCheckCells`), `roster`:
 * `rosterCodes` of the month, `hol[j]`: day j is a weekend or holiday.
 */
export function checkRow(
  s: Pick<AppState, 'dutyOnce'>,
  p: Pick<Person, 'id' | 'cid'>,
  days: ISODate[],
  hol: boolean[],
  cells: Map<ISODate, CheckCell[]> | undefined,
  roster: RosterCodes,
): CheckRow {
  const who = p.cid ? onceKeyOfCadre(p.cid) : onceKeyOfPid(p.id);
  const rost = p.cid ? roster.get(p.cid) : undefined;
  const row: CheckRow = { codes: [], hol: 0, total: 0, byKind: {}, own: {} };
  row.codes = days.map((d, j) => {
    const v = cells?.get(d) || [];
    const rc = rost?.get(d) || [];
    const n = v.length + rc.length;
    if (!n) return undefined;
    for (const u of v) {
      row.byKind[u.kind] = (row.byKind[u.kind] || 0) + 1;
      if (u.own) row.own[u.own] = (row.own[u.own] || 0) + 1;
    }
    if (hol[j]) row.hol += n;
    row.total += countOf(s.dutyOnce, d, who, n); // «Μετρά για 1»: the day with 2+ duties counts one
    return [...v.map((u) => u.code), ...rc].join('/');
  });
  return row;
}
