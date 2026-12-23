// A table of «Αναλύσεις» that sits inside an own form of «Έντυπα»: what is kept, and the reader.
//
// Purpose: `AnaTable` (a name, the table: a people table or a question, and the period counted from the day of the paper),
//   `readAna` (the reader of a stored value: never throws, null when the table cannot be used), `anaOf*` (the ways to
//   make one from a page), `withPer` (another period) and `anaChoices` / `anaChoice` / `withChoice` / `anaSpan` (the select
//   «Για ποιες μέρες στο χαρτί» of either shape).
// Does NOT: make the rows (anaGrid.ts), put them on a paper (core/reports/anaResolve.ts) or draw.
// Owner layer: core/analytics (pure). Why: a form is stored data (`Settings.reports`) and users upgrade in place, so the
//   shape is additive (the field `ana` of a table of the form), small and checked on read. Only the definition is kept, never
//   a number: the numbers come from the engine on the day of the paper.
// Covering test: test/analytics-paper.test.ts.
import type { ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import { paperChoices, paperSpec, periodKey, periodOfKey } from '../tableview/paperPeriod';
import { resolvePeriod } from '../tableview/period';
import { readDef } from '../tableview/readDef';
import type { TableDef } from '../tableview/types';
import { isPer, PER_IDS, PER_WORDS, perOf, rangeFor, type AnaPer } from './anaPer';
import { ANA_NAME_MAX, type AnaTable, type AnaWhat } from './anaShape';
import type { PeopleDef } from './peopleTypes';
import { readPeopleDef } from './peopleRead';
import { checkQuery } from './query';
import { readQuery } from './readQuery';
import type { DayRange, Query } from './types';

export { ANA_NAME_MAX, type AnaTable, type AnaWhat } from './anaShape';

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** The table of a people definition: the days become the period nearest to the days the page showed. */
export const anaOfPeople = (def: PeopleDef, name: string, today: ISODate): AnaTable => ({
  v: 1,
  name: name.trim().slice(0, ANA_NAME_MAX),
  per: perOf(def.range, today),
  what: { t: 'people', def },
});
/** The table of a question (the table view of its answer). */
export const anaOfAnswer = (q: Query, name: string, today: ISODate): AnaTable => ({
  v: 1,
  name: name.trim().slice(0, ANA_NAME_MAX),
  per: perOf(q.range, today),
  what: { t: 'answer', q },
});
/**
 * A table of the page «Αναλύσεις». Its period stays in the definition (`paperSpec`); `per` is the nearest relative one and
 * is not used (an older version needs the field to read the rest of the form).
 */
export function anaOfTable(def: TableDef, name: string, s: Pick<AppState, 'settings'>, today: ISODate): AnaTable {
  const { day: _day, ...rest } = def;
  const period = paperSpec(def.period, today);
  const now = resolvePeriod(s, period, { today, now: 0 });
  return {
    v: 1,
    name: name.trim().slice(0, ANA_NAME_MAX),
    per: now.ok ? perOf({ from: now.from, to: now.to }, today) : 'month',
    what: { t: 'table', def: { ...rest, period } },
  };
}

/** The options of «Για ποιες μέρες στο χαρτί»; `base` = the table as the choice opened (its fixed range stays offered). */
export function anaChoices(a: AnaTable, s?: Pick<AppState, 'settings'>, base = a): { value: string; label: string }[] {
  if (a.what.t !== 'table') return PER_IDS.map((value) => ({ value, label: PER_WORDS[value] }));
  // a comparison of periods has its own days: there is nothing to choose
  if (a.what.def.cmp?.by === 'period') return [];
  const was = base.what.t === 'table' ? base.what.def.period : a.what.def.period;
  return paperChoices(was, !!s?.settings.essos?.from);
}
/** The option that is on now. */
export const anaChoice = (a: AnaTable): string => (a.what.t === 'table' ? periodKey(a.what.def.period) : a.per);
/** The table with the option `value`; the same table for a value it does not have. */
export function withChoice(a: AnaTable, value: string, base = a): AnaTable {
  if (a.what.t !== 'table') return isPer(value) ? withPer(a, value) : a;
  const period = periodOfKey(value, base.what.t === 'table' ? base.what.def.period : a.what.def.period);
  return period ? { ...a, what: { t: 'table', def: { ...a.what.def, period } } } : a;
}
/** The days of the table on a paper of `today`, or null when there are none (no series yet). */
export function anaSpan(a: AnaTable, s: Pick<AppState, 'settings'>, today: ISODate): DayRange | null {
  if (a.what.t !== 'table') return rangeFor(a.per, today);
  if (a.what.def.cmp?.by === 'period') return null;
  const p = resolvePeriod(s, a.what.def.period, { today, now: 0, paper: today });
  return p.ok ? { from: p.from, to: p.to } : null;
}
/** The same table with another period. */
export const withPer = (a: AnaTable, per: AnaPer): AnaTable => ({ ...a, per });
/** The definition or the question of the table with its days = the period on paper day `day`. */
export function anaOn(a: AnaTable, day: ISODate): AnaWhat {
  // a table of the page counts its own period from the paper day (core/tableview/paper.ts)
  if (a.what.t === 'table') return a.what;
  const range = rangeFor(a.per, day);
  return a.what.t === 'people'
    ? { t: 'people', def: { ...a.what.def, range } }
    : { t: 'answer', q: { ...a.what.q, range } };
}

/** The checked copy of a stored table, or null (not a table, a column or a question the engine cannot run). */
export function readAna(x: unknown): AnaTable | null {
  if (!isObj(x) || x.v !== 1 || !isPer(x.per) || !isObj(x.what)) return null;
  const name = typeof x.name === 'string' ? x.name.trim().slice(0, ANA_NAME_MAX) : '';
  if (x.what.t === 'people') {
    const def = readPeopleDef(x.what.def);
    return def ? { v: 1, name, per: x.per, what: { t: 'people', def } } : null;
  }
  if (x.what.t === 'table') {
    const read = readDef(x.what.def);
    return read.ok ? { v: 1, name, per: x.per, what: { t: 'table', def: read.def } } : null;
  }
  if (x.what.t === 'answer') {
    const q = readQuery(x.what.q);
    return q && checkQuery(q) === null ? { v: 1, name, per: x.per, what: { t: 'answer', q } } : null;
  }
  return null;
}
