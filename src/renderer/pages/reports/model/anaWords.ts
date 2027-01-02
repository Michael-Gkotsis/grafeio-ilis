// Έντυπα › form page: the words about a table that comes from «Αναλύσεις», and the small changes of its tables.
//
// Purpose: `anaWhat` (what the table is, in a sentence), `anaName` (the name in «Πίνακες της σελίδας»), `withAnaPer` (the form with
//   another period for the table `id`; '' = the first table) and `dropAna` (the table is a normal table again).
// Does NOT: make the table or draw it.
// Owner layer: renderer/pages/reports. Why: L25.8a; pure so it is tested without a screen.
// Covering test: test/analytics-paper-screen.test.ts.
import type { AnaPer } from '../../../../core/analytics/anaPer';
import { withChoice, withPer, type AnaTable } from '../../../../core/analytics/anaTable';
import { paperWhat } from '../../../../core/tableview/paperPeriod';
import type { RepKind, RepTable, Report } from '../../../../shared/reports';
import { kindLbl } from './text';
import type { AppState } from '../../../../shared/domain';
import { recLabel } from '../../../../core/reports/recOffer';
import type { RecDef } from '../../../../core/reports/recTypes';

/** The name of the kind of a table whose rows come from «Αναλύσεις»: it is not a «Κενός πίνακας» for the user. */
export const ANA_TITLE = 'Πίνακας από τις «Αναλύσεις»';
/** Where the rows of such a table come from. */
export const ANA_ROWS = 'Οι γραμμές του βγαίνουν από τις «Αναλύσεις», για τη μέρα του εντύπου';
/** The name of the kind of a table on the form page; `ana` = the table comes from «Αναλύσεις». */
export const tableWord = (kind: RepKind, ana?: unknown, rec?: RecDef): string =>
  ana ? ANA_TITLE : rec ? recLabel(rec.of) + (rec.offices ? ' από πολλά γραφεία' : '') : kindLbl(kind);

/** What the table is: «Πίνακας ατόμων με 4 στήλες», or «Πίνακας μιας ερώτησης των Αναλύσεων». */
export function anaWhat(a: AnaTable, s?: Pick<AppState, 'ownFields'>): string {
  if (a.what.t === 'table') return paperWhat(a.what.def, s) + '.';
  if (a.what.t === 'offices') return paperWhat(a.what.def, s) + ', από πολλά γραφεία.';
  if (a.what.t === 'answer') return 'Ο πίνακας μιας ερώτησης των Αναλύσεων.';
  const n = a.what.def.cols.length + 1;
  return 'Πίνακας ατόμων με ' + n + ' στήλες.';
}
/** « · όλα τα γραφεία» after the name of a table that counts offices below; '' for a table of the own office. */
export const anaWhose = (a: AnaTable): string =>
  a.what.t !== 'offices' ? '' : a.what.scope === 'ALL' ? ' · όλα τα γραφεία' : ' · ένα γραφείο και τα κάτω του';
/** The name in the line «Πίνακες της σελίδας»: «Από ανάλυση: Πίνακας ατόμων» (34 letters at most). */
export const anaName = (a: AnaTable): string =>
  ('Από ανάλυση: ' + (a.name || 'Πίνακας')).slice(0, 34) + anaWhose(a);

/** The table of the form that has `id` (the first table when `id` is empty). */
export const anaOf = (r: Report, id: string): AnaTable | undefined =>
  id ? (r.more || []).find((t) => t.id === id)?.ana : r.ana;

/** The form with period `per` for the table `id` (the first table when `id` is empty). */
export function withAnaPer(r: Report, id: string, per: AnaPer): Report {
  if (!id) return r.ana ? { ...r, ana: withPer(r.ana, per) } : r;
  return {
    ...r,
    more: (r.more || []).map((t): RepTable => (t.id === id && t.ana ? { ...t, ana: withPer(t.ana, per) } : t)),
  };
}
/** The form with the option `value` of «Για ποιες μέρες στο χαρτί» for the table `id` ('' = the first table). */
export function withAnaChoice(r: Report, id: string, value: string): Report {
  if (!id) return r.ana ? { ...r, ana: withChoice(r.ana, value) } : r;
  return {
    ...r,
    more: (r.more || []).map((t): RepTable => (t.id === id && t.ana ? { ...t, ana: withChoice(t.ana, value) } : t)),
  };
}
/** The form with table `id` as a normal table again (its `ana` goes). */
export function dropAna(r: Report, id: string): Report {
  if (!id) {
    const { ana: _a, ...rest } = r;
    return rest;
  }
  return {
    ...r,
    more: (r.more || []).map((t): RepTable => {
      const { ana: _a, ...rest } = t;
      return t.id === id ? rest : t;
    }),
  };
}
