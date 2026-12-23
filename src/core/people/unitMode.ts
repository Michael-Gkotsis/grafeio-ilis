// Unit mode helpers: the ΕΣΣΟ of each soldier, the sub-units and the moves of strength.
//
// Purpose: when a ΕΣΣΟ series is discharged, which ΕΣΣΟ the people have, the ΕΣΣΟ choices of a new soldier, the
//   «Λόχοι / Ίλες» rows of the roster filter, the list rows of the moves that wait, and the open move that kept a
//   soldier in the strength (`openStay`).
// Does NOT: apply a move (core/commands/handlers/unitMoves.ts) or show anything.
// Owner layer: core/people (pure; no fs, Electron or React).
// Why: a training centre has one ΕΣΣΟ at a time; a unit has soldiers of many ΕΣΣΟ and a steady flow in and out.
//   Without `settings.mode` the app is a centre, so a user who never sets it sees no change.
// Covering tests: test/unit-mode.test.ts, test/unit-moves.test.ts.
import { addDays, daysBetween, MONTHS, type ISODate } from '../lib/dates';
import type { Move, Person } from '../model/person';
import { readServe } from '../model/serve';
import type { AppState } from '../model/state';
import type { Status } from '../model/status';
import type { Settings } from '../model/settings';
import { isUnit } from '../model/mode';
import { currentEssos } from './rosterLists';
import { itemKey, listOf, type UserLists } from './ranks';
import { ESSO_SERIES, essoPersonTxt, nextEsso, parseEsso, type Esso } from '../esso/esso';
export { leavingBlock, notYet } from './leaving';

/** Month (1–12) each series enlists, from 2026: Α΄ February, Β΄ May, Γ΄ August, Δ΄ November. */
export const ESSO_MONTH: Record<Esso['s'], number> = { Α: 2, Β: 5, Γ: 8, Δ: 11 };

/** The enlist month of each series as set in Settings (`settings.essoMonth`); invalid or missing = `ESSO_MONTH`. */
export type EssoMonths = Record<Esso['s'], number>;
/** @decision Michael 18/11: the enlist month of each series is a setting. */
export function essoMonthsOf(st?: Pick<Settings, 'essoMonth'> | null): EssoMonths {
  const o = st?.essoMonth;
  if (!o) return ESSO_MONTH;
  const r = { ...ESSO_MONTH };
  for (const s of ESSO_SERIES) {
    const v = o[s];
    if (Number.isInteger(v) && v! >= 1 && v! <= 12) r[s] = v!;
  }
  return r;
}
/** Year and month (1–12) a series is discharged: the enlist month + `months` (12, or 9 for Thrace, the islands…). */
export function essoDischarge(e: Esso, months = 12, em: EssoMonths = ESSO_MONTH): { y: number; m: number } {
  const t = e.y * 12 + (em[e.s] - 1) + months;
  return { y: Math.floor(t / 12), m: (t % 12) + 1 };
}
/** «Αύγουστος 2027». */
export const dischargeLabel = (d: { y: number; m: number }) => MONTHS[d.m - 1] + ' ' + d.y;
/** The last day of the month, as ISODate. */
export const monthEnd = (d: { y: number; m: number }): ISODate => {
  const n = d.m === 12 ? 1 : d.m + 1;
  const y = d.m === 12 ? d.y + 1 : d.y;
  return addDays(y + '-' + String(n).padStart(2, '0') + '-01', -1);
};
/** Days until the end of the discharge month (negative = past). */
export const daysToDischarge = (d: { y: number; m: number }, today: ISODate): number =>
  daysBetween(today, monthEnd(d)) - 1;

/** The ΕΣΣΟ of a person as the roster writes it («2026 Γ΄»), whatever form the card has (2026 Γ', Γ΄ ΕΣΣΟ 2026). */
export const essoKeyOf = (p: Pick<Person, 'essos'>): string => {
  const e = parseEsso(p.essos);
  return e ? essoPersonTxt(e) : (p.essos || '').trim();
};
const eKey = (e: Esso) => e.y * 4 + ESSO_SERIES.indexOf(e.s);

/** The series that started last until `today`; before February, the Δ΄ of the year before. */
export function seasonEsso(today: ISODate, em: EssoMonths = ESSO_MONTH): Esso {
  const y = +today.slice(0, 4);
  const m = +today.slice(5, 7);
  // from the biggest month down; the order of the series breaks a tie
  const by = [...ESSO_SERIES].sort((a, b) => em[b] - em[a] || ESSO_SERIES.indexOf(b) - ESSO_SERIES.indexOf(a));
  for (const s of by) if (em[s] <= m) return { s, y };
  return { s: by[0], y: y - 1 };
}

/** One ΕΣΣΟ of the people, with how many are in strength and how many are out. */
export interface EssoRow {
  esso: Esso;
  txt: string;
  active: number;
  inactive: number;
}
/** The ΕΣΣΟ the people have, oldest first. People without a readable ΕΣΣΟ are left out. */
export function essoRows(people: Person[]): EssoRow[] {
  const m = new Map<string, EssoRow>();
  for (const p of people) {
    const e = parseEsso(p.essos);
    if (!e) continue;
    const txt = essoPersonTxt(e);
    const r = m.get(txt) || { esso: e, txt, active: 0, inactive: 0 };
    if (p.active) r.active++;
    else r.inactive++;
    m.set(txt, r);
  }
  return [...m.values()].sort((a, b) => eKey(a.esso) - eKey(b.esso));
}
/** ΕΣΣΟ choices of a new soldier: the ones the people have, plus the current series and the next 2; newest first. */
export function essoChoices(people: Person[], today: ISODate, em: EssoMonths = ESSO_MONTH): string[] {
  const set = new Map<number, Esso>(essoRows(people).map((r) => [eKey(r.esso), r.esso]));
  let e = seasonEsso(today, em);
  set.set(eKey(e), e);
  for (let i = 0; i < 2; i++) {
    e = nextEsso(e, today);
    set.set(eKey(e), e);
  }
  return [...set.values()].sort((a, b) => eKey(b) - eKey(a)).map(essoPersonTxt);
}
/** Default ΕΣΣΟ of a new soldier: the newest one the people have, else the current series of the calendar. */
export function defaultEsso(people: Person[], today: ISODate, em: EssoMonths = ESSO_MONTH): string {
  const r = essoRows(people);
  return r.length ? r[r.length - 1].txt : essoPersonTxt(seasonEsso(today, em));
}

/**
 * The ΕΣΣΟ a new soldier gets by default: in unit mode `defaultEsso`; else the ΕΣΣΟ of the settings, or the most
 * frequent one of the people in strength.
 */
export const newEssoOf = (settings: Settings, people: Person[], today: ISODate): string =>
  isUnit(settings)
    ? defaultEsso(people, today, essoMonthsOf(settings))
    : settings.essos
      ? essoPersonTxt(settings.essos)
      : currentEssos(people);

/** One sub-unit (λόχος / ίλη) with how many in strength belong to it. */
export interface SubRow {
  name: string;
  n: number;
}
/** The names of the «Λόχοι / Ίλες» list, plus names in use that are not in the list, with their count. */
export function subRows(people: Person[], lists?: UserLists): SubRow[] {
  const m = new Map<string, SubRow>(listOf(lists, 'subUnits').map((name) => [itemKey(name), { name, n: 0 }]));
  for (const p of people) {
    if (!p.active || !p.sub) continue;
    const k = itemKey(p.sub);
    const r = m.get(k) || { name: p.sub, n: 0 };
    r.n++;
    m.set(k, r);
  }
  return [...m.values()];
}
/** Above this count the sub-unit filter is a dropdown instead of chips. */
export const SUB_CHIPS_MAX = 6;
/** The compare key of a person's sub-unit. */
export const subKeyOf = (p: Pick<Person, 'sub'>): string => itemKey(p.sub || '');

/** About when a person is discharged: 12 months from the enlistment of their ΕΣΣΟ, or 9 when the card says so. */
export function personDischarge(
  p: Pick<Person, 'essos' | 'serve'>,
  em: EssoMonths = ESSO_MONTH,
): { y: number; m: number } | null {
  const e = parseEsso(p.essos);
  return e ? essoDischarge(e, readServe(p.serve), em) : null;
}

/** A move that waits, with its person. */
export interface PendingMove {
  p: Person;
  m: Move;
}
/** Moves not applied yet, oldest first; `to`: only until this day (else all). */
export function pendingMoves(people: Person[], to?: ISODate): PendingMove[] {
  const out = people.flatMap((p) =>
    (p.moves || []).filter((m) => !m.done && (!to || m.on <= to)).map((m) => ({ p, m })),
  );
  return out.sort((a, b) => a.m.on.localeCompare(b.m.on) || a.p.last.localeCompare(b.p.last, 'el'));
}
/** One list row; a group of discharges has no `pid`. */
export interface MoveRow {
  key: string;
  on: ISODate;
  text: string;
  ids: { pid: number; id: string }[];
  pid?: number;
}
/** List rows: the discharges of one ΕΣΣΟ on one day become one row «ΕΣΣΟ 2025 Γ΄ απολύεται (24)». */
export function moveRows(list: PendingMove[], name: (p: Person) => string): MoveRow[] {
  const rows: MoveRow[] = [];
  const groups = new Map<string, MoveRow>();
  for (const { p, m } of list) {
    const e = essoKeyOf(p);
    if (m.dir === 'out' && m.why === 'ΑΠΟΛΥΣΗ' && e) {
      const k = 'd|' + m.on + '|' + e;
      let g = groups.get(k);
      if (!g) {
        g = { key: k, on: m.on, text: '', ids: [] };
        groups.set(k, g);
        rows.push(g);
      }
      g.ids.push({ pid: p.id, id: m.id });
      g.text = 'ΕΣΣΟ ' + e + ' απολύεται (' + g.ids.length + ')';
    } else
      rows.push({
        key: p.id + '|' + m.id,
        on: m.on,
        pid: p.id,
        ids: [{ pid: p.id, id: m.id }],
        text:
          name(p) +
          (m.dir === 'out' ? ' φεύγει: ' + [m.why, m.where].filter(Boolean).join(' · ') : ' ξαναμπαίνει σε δύναμη'),
      });
  }
  return rows;
}

export * from './eke';

/**
 * The open move that kept the soldier in the strength (a move reason that stays, main #428): the move and its status,
 * when he has not come back yet (no return planned or written). The return of «Κίνηση δύναμης» closes that status.
 * @decision Michael 1/12
 * @see test/kinisi-logoi-kodikoi.test.ts
 */
export function openStay(s: Pick<AppState, 'statuses'>, p: Pick<Person, 'moves'>): { m: Move; st: Status } | undefined {
  const moves = p.moves || [];
  return [...moves]
    .reverse()
    .filter((m) => m.dir === 'out' && m.st && !moves.some((x) => x.of === m.id && x.dir === 'in'))
    .map((m) => ({ m, st: s.statuses.find((x) => x.id === m.st) }))
    .find((x): x is { m: Move; st: Status } => !!x.st?.open);
}
