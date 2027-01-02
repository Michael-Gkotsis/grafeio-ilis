// The exits of a day of several offices, or of one office below, as the read-only «Εξοδούχοι» shows them.
//
// Purpose: `officeOuts` (each office's counts and the men who go out), `outTotals`, `officeCells` (the lines of the
//   table) and `goingCounts` (the numbers of the office buttons).
// Does NOT: count by its own rule: each office is read by its OWN state with the functions of the normal screen
//   (`withAutoOuts`, `savedOuts`, `outCounts`), so its own automatic exits, hours and rooms apply.
// Owner layer: renderer/pages/outs (pure). Why: a number here must equal what the office shows on its own screen.
// Covering test: test/office-guard-outs.test.ts.
import { autoOutsOn, withAutoOuts } from '../../../../core/outs/autoOut';
import { officesOf, type OfficeState } from '../../../../core/outs/homeStates';
import type { ISODate } from '../../../../shared/dates';
import type { AppState, Person } from '../../../../shared/domain';
import { awayAtOut } from '../../../../shared/outsStay';
import { retFor } from '../../../../shared/returns';
import { seatMap, strengthOn } from '../../../../shared/rules';
import { retTxt } from '../../../../core/outs/retText';
import { outNoteOf } from '../../../../core/outs/weekend';
import { isSat } from '../../../../shared/weekend';
import type { CountOffices } from '../../../widgets/office-row';
import type { OfficeValues } from '../../../widgets/office-table';
import { collator } from '../../../../shared/text';
import { countOf, outCounts, savedOuts, type AwayMap, type OutDraft, type OutVal } from './view';

export interface OutLine {
  person: Person;
  what: OutVal;
  /** An automatic exit holder: his «Έξοδος» is calculated, not saved. */
  auto: boolean;
  note: string;
  /** When he returns, in the words of «Ποιοι γυρίζουν»; '' when the office has no return for him. */
  back: string;
}

export interface OutCountsOfDay {
  out: number;
  dn: number;
  dnsk: number;
  stay: number;
  away: number;
}

export interface OfficeOuts {
  id: string;
  name: string;
  counts: OutCountsOfDay;
  rows: OutLine[];
}

function officeDay({ id, name, state: s }: OfficeState, date: ISODate): OfficeOuts {
  const view = withAutoOuts(s, date);
  const draft: OutDraft = savedOuts(view.statuses, date, isSat(date));
  const auto = autoOutsOn(s, date).outs;
  const people = strengthOn(s, date);
  const aways: AwayMap = new Map(
    people.flatMap((p) => {
      const st = awayAtOut(s, date, p.id);
      return st ? [[p.id, { st, note: '' }] as const] : [];
    }),
  );
  const { stayN, awayN } = outCounts(s, date, people, {}, aways, draft);
  const byId = seatMap(s);
  const rows = Object.entries(draft)
    .flatMap(([key, what]) => {
      const person = byId.get(Number(key));
      if (!person) return [];
      const ret = retFor(view, person.id, date);
      return [
        {
          person,
          what,
          auto: what === 'OUT' && auto.has(person.id),
          note: outNoteOf(s, date, person.id),
          back: ret ? retTxt(ret) : '',
        },
      ];
    })
    .sort((a, b) => collator.compare(a.person.last, b.person.last) || collator.compare(a.person.first, b.person.first));
  const counts = {
    out: countOf(draft, 'OUT'),
    dn: countOf(draft, 'DN'),
    dnsk: countOf(draft, 'DNSK'),
    stay: stayN,
    away: awayN,
  };
  return { id, name, counts, rows };
}

const days = new WeakMap<AppState, Map<ISODate, OfficeOuts[]>>();

/**
 * One entry per office, in the order of the office buttons. Kept per state and day: the list, the day strip and the
 * office buttons ask for the same days, and a day of a total takes some milliseconds.
 */
export function officeOuts(s: AppState, date: ISODate): OfficeOuts[] {
  const held = days.get(s) ?? new Map<ISODate, OfficeOuts[]>();
  days.set(s, held);
  const list = held.get(date) ?? officesOf(s).map((o) => officeDay(o, date));
  held.set(date, list);
  return list;
}

export const outTotals = (list: OfficeOuts[]): OutCountsOfDay =>
  list.reduce(
    (a, { counts: c }) => ({
      out: a.out + c.out,
      dn: a.dn + c.dn,
      dnsk: a.dnsk + c.dnsk,
      stay: a.stay + c.stay,
      away: a.away + c.away,
    }),
    { out: 0, dn: 0, dnsk: 0, stay: 0, away: 0 },
  );

/** The columns of the table: «ΔΝ ΣΚ» only on a Saturday, as on the normal screen. */
export const outHeads = (sat: boolean): string[] => ['Έξοδοι', 'ΔΝ', ...(sat ? ['ΔΝ ΣΚ'] : []), 'Μένουν', 'Σε άδεια'];

export const outCells = (c: OutCountsOfDay, sat: boolean): number[] => [
  c.out,
  c.dn,
  ...(sat ? [c.dnsk] : []),
  c.stay,
  c.away,
];

export const officeCells = (list: OfficeOuts[], sat: boolean): OfficeValues =>
  new Map(list.map((o) => [o.id, outCells(o.counts, sat)]));

/** The office buttons: who goes out. */
export const goingCounts =
  (date: ISODate): CountOffices =>
  (s) =>
    new Map(officeOuts(s, date).map((o) => [o.id, o.rows.length]));
