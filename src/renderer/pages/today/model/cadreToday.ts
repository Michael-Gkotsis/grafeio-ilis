// «Σήμερα» of a unit that shows the cadre only («Στρατιώτες» closed): the same numbers and lists, for the στελέχη.
//
// Purpose: `cadreToday` (who is away or prevented today and who comes back when) and `cadreEndLines` (the card «Λήγουν»).
// Does NOT: count by its own rule (core/cadre/cadreDay.ts, as «Δύναμη › Στελέχη») or find the ends (core/ends).
// Owner layer: renderer/pages/today. Why: with «Στρατιώτες» closed the boxes and cards must speak about the cadre
//   (@decision Michael 23/12).
// Covering test: test/closed-today.test.ts.
import { DOW_FULL, addDays, dm, parseD, type ISODate } from '../../../../core/lib/dates';
import { cadreStateOn } from '../../../../core/cadre/cadre';
import { cadreDay, countOf, type CadreCounts, type CadreMember } from '../../../../core/cadre/cadreDay';
import type { EndRow } from '../../../../core/ends/types';
import { TYPES } from '../../../../core/model/status';
import type { AppState } from '../../../../shared/domain';
import { cadreAbsFn, fnShown } from '../../../shared/lib/functions';

/** A member of a card: the reason and until when, empty words for a closed status page. */
export interface CadreLine {
  m: CadreMember;
  /** «Κανονική» or '' when the status page is closed. */
  reason: string;
  /** The colour of the reason: as the same kind of status of a soldier. */
  tone: string;
  /** «έως 20/12» or ''. */
  until: string;
}

/** The members who come back on one day. */
export interface CadreBack {
  /** «Πέμπτη 17/12». */
  day: string;
  rows: CadreLine[];
}

/** The cadre of today. */
export interface CadreToday {
  counts: CadreCounts;
  away: CadreLine[];
  kol: CadreLine[];
  backs: CadreBack[];
}

/** «Κανονική άδεια» is «Κανονική» in a narrow card. */
const short = (label: string): string => label.replace(/ άδεια$/, '');
const TONES: Partial<Record<string, string>> = { 'records.leave': TYPES.HON.tone, 'records.med': TYPES.SICK.tone };

function lineOf(state: AppState, today: ISODate, m: CadreMember): CadreLine & { to: string } {
  const st = cadreStateOn(state, m.c.id, today);
  const to = st && !st.roster ? st.abs.to : '';
  const fn = cadreAbsFn(m.col ?? '');
  const open = fnShown(state.settings, fn);
  const tone = open ? (TONES[fn] ?? 'outline') : 'outline';
  return { m, reason: open ? short(m.reason) : '', tone, until: to ? 'έως ' + dm(to) : '', to };
}

/** Who comes back and when: the declared absences of the open pages, by the day of the return (the morning after). */
function backsOf(state: AppState, away: (CadreLine & { to: string })[]): CadreBack[] {
  const rows = away.filter((l) => {
    const fn = cadreAbsFn(l.m.col ?? '');
    return l.to && (fn === 'records.leave' || fn === 'records.med') && fnShown(state.settings, fn);
  });
  const days = [...new Set(rows.map((l) => addDays(l.to, 1)))].sort();
  return days.map((d) => ({
    day: DOW_FULL[parseD(d).getDay()] + ' ' + dm(d),
    rows: rows.filter((l) => addDays(l.to, 1) === d),
  }));
}

/** The cadre of `today`; null when the unit has no list of names (then there is nothing to show by name). */
export function cadreToday(state: AppState, today: ISODate): CadreToday {
  const day = cadreDay(state, today);
  const lines = day.members.map((m) => lineOf(state, today, m));
  const away = lines.filter((l) => l.m.kind === 'away');
  const counts = day.named
    ? countOf(day.members)
    : { total: day.fixedTotal, present: day.fixedTotal, kol: 0, away: 0, ey: 0 };
  return { counts, away, kol: lines.filter((l) => l.m.kind === 'kol'), backs: backsOf(state, away) };
}

/** One line of «Λήγουν» for the cadre. */
export interface CadreEnd {
  key: string;
  cid: string;
  name: string;
  /** «Αναρρωτική · λήγει αύριο». */
  text: string;
}

const when = (left: number): string =>
  left <= 0 ? 'λήγει σήμερα' : left === 1 ? 'λήγει αύριο' : 'λήγει σε ' + left + ' μέρες';

/** The absences of the cadre that are in their days of warning. */
export function cadreEndLines(rows: readonly EndRow[]): CadreEnd[] {
  return rows
    .filter((r) => !r.late && r.step >= 1)
    .flatMap((r) =>
      r.who
        .filter((w) => w.cadre)
        .map((w) => ({
          key: r.key + ':' + w.id,
          cid: String(w.id),
          name: w.name,
          text: short(r.what) + ' · ' + when(r.daysLeft),
        })),
    );
}
