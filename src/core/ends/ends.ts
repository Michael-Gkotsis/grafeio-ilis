// «Λήξεις»: everything that ends in the next days, from every status page, as rows with the days of warning and a colour step.
//
// Purpose: `endsOf` (the rows of `today` … `today + days` and the late ones, grouped and sorted) and `endCounts` (a count per
//   kind). Kinds: leaves, medical records, penalties, moves (secondment, school, a planned «Εκτός δύναμης»), cadre states,
//   the planned ΕΣΣΟ discharge, the legal limits of an απόσπαση, διάθεση or absence, the end of training of the running ΕΣΣΟ (PB.4a), the exceptions «Χωρίς υπηρεσία ως…» (off by default) and, from PA.4, the benefit measures of
//   the cadre (`measureEnds`), the απαλλαγές to take (`apalEnds`) and the days of the own date fields that warn (`ownEnds`).
// Does NOT: write anything, draw anything, or change what «Σήμερα» looks back at (`scanRecords` stays as it is).
// Owner layer: core/ends (no fs, no Electron, no React).
// Why: PE.1 (Michael 15/12, Q13, Q14): one page for what ends, one colour family, the strength says how close the end is.
// @decision Michael 15/12: the ΕΣΣΟ discharge is only a PLANNED move «ΑΠΟΛΥΣΗ» with a day (the dialog «Απόλυση ΕΣΣΟ»); the
//   approximate discharge month of a series is not a day, so it never makes a row.
// @see test/pe1-ends.test.ts
import { addDays, type ISODate } from '../lib/dates';
import type { EndDays, EndKind } from '../model/endDays';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import { essoKeyOf, pendingMoves } from '../people/unitMode';
import { plannedMoveOn } from '../people/strengthDay';
import { personMap } from '../duty/indexes';
import { cadreEnds, lateSecondments, measureEnds, soldierWho, statusEnds, type EndCand } from './endsSources';
import { tapEnds } from './tapEnds';
import { apalEnds } from './apalEnds';
import { ownEnds } from './ownEnds';
import { dischargeEnds } from './dischargeEnds';
import { absenceEnds, awayEnds } from './awayEnds';
import { itemKey } from '../people/ranks';
import { essoPersonTxt } from '../esso/esso';
import { END_KINDS, readEndDays, warnDaysFor } from './endDays';
import { daysLeftOf, endStep } from './step';
import type { EndRow } from './types';

/** How many days back a secondment that was never written back still asks for an answer. */
export const LATE_BACK = 14;
/** The ΕΣΣΟ discharge move. */
const DISCHARGE = 'ΑΠΟΛΥΣΗ';

/** Planned moves that leave the strength (not the ones that keep the man), and the planned discharge of a series. */
function plannedEnds(state: AppState, pm: ReadonlyMap<number, Person>, today: ISODate, last: ISODate): EndCand[] {
  return pendingMoves(state.people, last).flatMap((x): EndCand[] => {
    const { p, m } = x;
    if (!pm.has(p.id) || !p.active || m.dir !== 'out' || m.on < today) return [];
    const who = soldierWho(p);
    const ref = { t: 'move', pid: p.id, id: m.id } as const;
    if (m.why === DISCHARGE) {
      const series = essoKeyOf(p);
      return [{ day: m.on, kind: 'esso', item: series, what: 'Απόλυση ΕΣΣΟ', who, ref }];
    }
    const where = m.where ? ' (' + m.where + ')' : '';
    return [{ day: m.on, kind: 'move', item: 'Εκτός δύναμης', what: 'Εκτός δύναμης · ' + m.why + where, who, ref }];
  });
}

/** The exceptions «Χωρίς υπηρεσία ως…» that end up to `last` (the kind is off unless the user turns it on). */
function skipEnds(pm: ReadonlyMap<number, Person>, today: ISODate, last: ISODate): EndCand[] {
  return [...pm.values()].flatMap((p) =>
    !p.active
      ? []
      : (p.skips || [])
          .filter((k) => k.to >= today && k.to <= last)
          .map(
            (k): EndCand => ({
              day: k.to,
              kind: 'skip',
              item: 'Χωρίς υπηρεσία',
              what: k.why?.trim() || 'Χωρίς υπηρεσία',
              who: soldierWho(p),
              ref: { t: 'skip', pid: p.id, id: k.id },
            }),
          ),
  );
}

/** The words of the row of the end of training (PB.4a). */
const TRAINING_END = 'Τέλος εκπαίδευσης';

/**
 * The end of training of the running ΕΣΣΟ (`settings.essos.end`, PB.4a): ONE row of the kind `esso`, with no people. It is
 * listed from `today` up to `last`; the days of warning (kind `esso`, 14) only colour it.
 */
function trainingEnd(state: AppState, cfg: EndDays, today: ISODate, last: ISODate): EndRow[] {
  const e = state.settings.essos;
  const warnDays = warnDaysFor(cfg, 'esso', TRAINING_END);
  if (!e?.end || warnDays === null || e.end < today || e.end > last) return [];
  const daysLeft = daysLeftOf(e.end, today);
  return [
    {
      key: e.end + '|esso|training',
      day: e.end,
      kind: 'esso',
      item: TRAINING_END,
      what: TRAINING_END,
      whoText: 'ΕΣΣΟ ' + essoPersonTxt(e),
      who: [],
      refs: [{ t: 'essoEnd' }],
      warnDays,
      daysLeft,
      step: endStep(daysLeft, warnDays),
      late: false,
    },
  ];
}

/**
 * True when the end falls after the man's last day (a planned departure): nothing of his ends for the unit any more.
 * The rows of the departure itself and of the ΕΣΣΟ discharge are kept.
 */
function afterLeaving(state: AppState, pm: ReadonlyMap<number, Person>): (c: EndCand) => boolean {
  const cadre = new Map((state.cadreList || []).map((c) => [c.id, c]));
  return ({ who, day, ref }) => {
    if (ref.t === 'move' || ref.t === 'cadreOut') return false;
    if (who.cadre) {
      const out = cadre.get(who.id as string)?.outOn;
      return !!out && day >= out;
    }
    const p = pm.get(who.id as number);
    return !!p?.moves?.length && plannedMoveOn(state, p, day)?.dir === 'out';
  };
}

/** The kinds of the candidates are grouped by day, kind and words; a penalty group mixes its kinds in one row. */
const groupKey = (c: EndCand): string =>
  c.day +
  '|' +
  c.kind +
  '|' +
  (c.kind === 'pun' ? '' : c.kind === 'esso' ? c.item : c.what) +
  (c.late ? '|late' : '') +
  // one row for each member: «2, η πρώτη ως…» is about him only; a limit of the law is about one man too
  (c.ref.t === 'apal' ? '|' + c.ref.cid : c.ref.t === 'away' || c.ref.t === 'absence' ? '|' + c.ref.pid : '') +
  // two own fields never share a row
  (c.ref.t === 'own' ? '|' + c.ref.f : '');

/** The days of warning of one candidate: an own measure's own number wins over the number of its kind, not over one the user wrote for the item. */
function warnOf(cfg: EndDays, c: EndCand): number | null {
  const base = warnDaysFor(cfg, c.kind, c.item);
  // an own field: its own days and nothing else; the kind only switches it off
  if (c.kind === 'own') return base === null ? null : (c.warn ?? null);
  return base !== null && c.warn !== undefined && cfg.items?.[c.kind]?.[itemKey(c.item)] === undefined ? c.warn : base;
}

function toRows(cands: EndCand[], cfg: EndDays, today: ISODate): EndRow[] {
  const groups = new Map<string, EndCand[]>();
  for (const c of cands) {
    const k = groupKey(c);
    const g = groups.get(k);
    if (g) g.push(c);
    else groups.set(k, [c]);
  }
  return [...groups.entries()].flatMap(([key, g]): EndRow[] => {
    const days = g.map((c) => warnOf(cfg, c)).filter((n): n is number => n !== null);
    if (!days.length) return [];
    const first = g[0];
    const warnDays = Math.max(...days);
    const daysLeft = daysLeftOf(first.day, today);
    const what = [...new Set(g.map((c) => c.what))].join(', ');
    const who = g.map((c) => c.who).filter((w, i, a) => a.findIndex((x) => x.id === w.id && x.cadre === w.cadre) === i);
    return [
      {
        key,
        day: first.day,
        kind: first.kind,
        item: first.kind === 'pun' && g.length > 1 ? '' : first.item,
        what,
        ...(first.kind === 'esso'
          ? { whoText: 'ΕΣΣΟ ' + first.item + ' · ' + who.length + (who.length === 1 ? ' στρατιώτης' : ' στρατιώτες') }
          : {}),
        who,
        refs: g.map((c) => c.ref),
        warnDays,
        daysLeft,
        step: first.late ? 5 : endStep(daysLeft, warnDays),
        late: !!first.late,
        ...(first.plain ? { plain: first.plain } : {}),
      },
    ];
  });
}

/** The order of the rows: late first, then by day, then by kind, then by the words. */
export const compareEnds = (a: EndRow, b: EndRow): number =>
  Number(b.late) - Number(a.late) ||
  a.day.localeCompare(b.day) ||
  END_KINDS.indexOf(a.kind) - END_KINDS.indexOf(b.kind) ||
  a.what.localeCompare(b.what, 'el');

/**
 * The ends from `today` up to `today + days`, plus the late ones (an end that passed and wants an answer), grouped and sorted:
 * late first, then by day, then by kind. A kind that is switched off gives nothing.
 * @param state - the app state
 * @param today - ISODate, local app time
 * @param days - how far ahead to look (7, 30…)
 */
export function endsOf(state: AppState, today: ISODate, days: number): EndRow[] {
  const cfg = readEndDays(state.settings.endDays);
  const last = addDays(today, days);
  const pm = personMap(state.people);
  const cands = [
    ...statusEnds(state, pm, today, last),
    ...lateSecondments(state, pm, today, LATE_BACK),
    ...cadreEnds(state, today, last),
    ...measureEnds(state, today, last),
    ...apalEnds(state, today, last),
    ...plannedEnds(state, pm, today, last),
    ...tapEnds(state, pm, today, last),
    ...dischargeEnds(state, pm, today, last),
    ...awayEnds(state, pm, today, last),
    ...absenceEnds(state, pm, today, last),
    ...(warnDaysFor(cfg, 'skip') === null ? [] : skipEnds(pm, today, last)),
    ...(warnDaysFor(cfg, 'own') === null ? [] : ownEnds(state, pm, today, last)),
  ];
  const gone = afterLeaving(state, pm);
  const stays = cands.filter((c) => !gone(c));
  return [...toRows(stays, cfg, today), ...trainingEnd(state, cfg, today, last)].sort(compareEnds);
}

/** The rows inside `days` of today (the late ones always count). */
export const endsWithin = (rows: readonly EndRow[], days: number): EndRow[] =>
  rows.filter((r) => r.late || r.daysLeft <= days);

/** How many rows each kind has. */
export function endCounts(rows: readonly EndRow[]): Partial<Record<EndKind, number>> {
  const m = new Map<EndKind, number>();
  for (const r of rows) m.set(r.kind, (m.get(r.kind) || 0) + 1);
  return Object.fromEntries(m);
}
