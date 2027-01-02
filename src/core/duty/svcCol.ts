// The ΗΚΑΙ column of a soldier on a day: absence, κωλυόμενος, ΣΤΕΠ, duty (with the column the duty chose), ΕΥ, penalty.
//
// Purpose: `soldierCol` and its pieces (`kolMinus`, `stepOn`, `kolStarted`), and the duty columns: `dutyColsOn`
//   (`DutyCol` per person), `hasSvcAway`, `svcAwayOf` (a person absent because his duty is outside the camp).
// Does NOT: build the κωλυόμενοι view (kolyomenoi.ts) or count the form (hkaiCount.ts).
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: split out of kolyomenoi.ts so that presence.ts (the Δύναμη) can use the duty columns without an import cycle
//   (kolyomenoi.ts imports presence.ts).
// Covering tests: test/kolyomenoi.test.ts, test/hkai.test.ts, test/service-hkcol.test.ts.
import type { ISODate } from '../lib/dates';
import { allBlocks } from './capability';
import { postBy } from './posts';
import { dayGuards } from './liveGuards';
import { STEP_COL, kolHk, stepColOf } from '../model/kol';
import type { UserLists } from '../model/lists';
import type { Settings } from '../model/settings';
import type { AppState } from '../model/state';
import { type Status, TYPES } from '../model/status';
import { svcAbsent, svcColOf, svcDefault, typeHkOf } from '../people/hkRows';
import { apsMove, isAway, LEAVE_AWAY_NO_COL, LEAVE_NO_COL, leaveCol, leaveMode } from '../people/kinds';
import { mins } from '../statuses/hours';

// True when a status has started at moment `at` of `date` (a departure time after `at` has not).
export const kolStarted = (x: Status, date: ISODate, at: number) =>
  !(x.from === date && x.fromTime && mins(x.fromTime) > at);

// The declared κωλυόμενος (or a leave of the user's own kind with a κωλυόμενοι column) who is subtracted from the
// present at that moment.
export const kolMinus = (ss: Status[], date: ISODate, at: number, lists?: UserLists) =>
  ss.find(
    (x) =>
      ((x.type === 'KOL' && x.minus) || (x.type === 'LEAVE' && leaveMode(x, lists) === 'kol')) &&
      kolStarted(x, date, at),
  );

// ΣΤΕΠ admission: an automatic κωλυόμενος who is subtracted from the present (col: STEP_COL, empty if it does not count
// in a column of the ΗΚΑΙ); with an admission time he counts from that time (like the κωλυόμενος). A declared
// κωλυόμενος with subtraction at the same moment wins: one person, once.
// @decision Michael 29/10: ΣΤΕΠ admission.
export const stepOn = (ss: Status[], date: ISODate, at: number) =>
  ss.find((x) => TYPES[x.type].kolAuto && kolStarted(x, date, at));

/**
 * The duty of a person on a day and its ΗΚΑΙ column (`BlockDef.hkCol`, Michael 17/11): `col` is the column the duty chose
 * (as always: `mag` for cooking, else `yp`), `def` the default of its kind. In an absent column the duty is outside the
 * camp (absent in the ΗΚΑΙ, in the Δύναμη and in Σήμερα).
 */
export interface DutyCol {
  col: string;
  def: string;
}

/** The duty column of everybody on `date`. As always the last duty wins (two duties on one day); a duty outside the camp is never lost to another. */
export function dutyColsOn(s: AppState, date: ISODate): Map<number, DutyCol> {
  const g = dayGuards(s, date) || {};
  const m = new Map<number, DutyCol>();
  const lists = s.settings.lists; // the own columns (hkCols)
  for (const k in g) {
    const p = postBy(s, k);
    if (!p) continue;
    const def = svcDefault(p.kind);
    const col = svcColOf(p.kind, p.hkCol, lists);
    const prev = m.get(g[k]);
    if (prev && svcAbsent(prev.col, lists) && !svcAbsent(col, lists)) continue;
    m.set(g[k], { col, def });
  }
  // a joined state has no seats: the log carries the column the office chose
  for (const e of s.dutyLog[date] ?? []) if (e.hk) m.set(e.pid, { col: e.hk, def: svcDefault(e.kind) });
  return m;
}

const absIdx = new WeakMap<Settings, boolean>();
/** Has the unit at least one duty outside the camp? (If not, the Δύναμη and Σήμερα need not look.) */
export function hasSvcAway(st: Settings): boolean {
  let r = absIdx.get(st);
  if (r === undefined) {
    r = allBlocks(st).some((b) => svcAbsent(svcColOf(b.kind, b.hkCol, st.lists), st.lists));
    absIdx.set(st, r);
  }
  return r;
}

/** `hasSvcAway` of a state: in a joined state, of any office. */
export const svcAwayIn = (s: Pick<AppState, 'settings' | 'joined'>): boolean =>
  !!s.joined?.svcAway || hasSvcAway(s.settings);

/** The absent column when the person counts absent because of a duty outside the camp at that moment (`ss`: his statuses then), else null. */
export function svcAwayOf(
  s: AppState,
  ss: Status[],
  dc: DutyCol | undefined,
  date: ISODate,
  at: number,
): string | null {
  if (!dc || !svcAbsent(dc.col, s.settings.lists)) return null;
  return soldierCol(s, ss, dc, date, at) === dc.col ? dc.col : null;
}

/**
 * The ΗΚΑΙ column of a soldier (`ss`: his statuses at that moment): first absence, then the κωλυόμενος who is
 * subtracted from the present (in the column the user chose, if he chose one; Michael 29/10: optional), then ΣΤΕΠ
 * (STEP_COL, if it has a column; Michael 29/10), duty, ΕΥ, penalty; null = none. One column per person.
 * @decision Michael 29/10: the column of the κωλυόμενος is optional; ΣΤΕΠ has its own column.
 */
export function soldierCol(
  s: AppState,
  ss: Status[],
  dc: DutyCol | undefined,
  date: ISODate,
  at: number,
  noCol?: Status[],
): string | null {
  const lists = s.settings.lists;
  const abs = ss.find((x) => isAway(x, lists) && TYPES[x.type].hkai);
  if (abs) {
    // a move whose reason keeps him in the strength takes the column of the reason (apsMove, Michael 1/12, main #428)
    const lc = abs.type === 'LEAVE' ? leaveCol(abs.kind, lists) : apsMove(abs, lists) || typeHkOf(abs.type, lists)!;
    if (lc === LEAVE_AWAY_NO_COL) noCol?.push(abs); // absent in the app, in no column (Michael, 3/11)
    return lc === LEAVE_NO_COL || lc === LEAVE_AWAY_NO_COL ? null : lc;
  }
  const kol = kolMinus(ss, date, at, lists),
    // a leave of the user's own kind with a column of the κωλυόμενοι: like a declared κωλυόμενος with subtraction
    // (Michael, 3/11); hkCol '-' (Michael, 29/10): as if the declaration did not exist as far as the column goes
    kc = kol && (kol.type === 'LEAVE' ? leaveCol(kol.kind, lists) : kolHk(kol, lists));
  // a duty outside the camp counts absent only when nothing else wins (absence above, κωλυόμενος, ΣΤΕΠ); otherwise as always.
  // The out / ΔΝ does not count in the ΗΚΑΙ
  const duty = dc ? (svcAbsent(dc.col, lists) && (kol || stepOn(ss, date, at)) ? dc.def : dc.col) : undefined;
  const sc = stepColOf(lists, STEP_COL);
  return kc
    ? kc
    : sc && stepOn(ss, date, at)
      ? sc
      : duty
        ? duty
        : ss.find((x) => x.type === 'EY')
          ? typeHkOf('EY', lists)!
          : ss.find((x) => x.type === 'PUN')
            ? typeHkOf('PUN', lists)!
            : null;
}
