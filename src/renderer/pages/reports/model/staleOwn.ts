// Έντυπα › «Τα έντυπά μου»: which forms keep an OLD signature list or header, and the one change that updates them all.
// Purpose: `staleOf` (the marks of one form), `staleForms` (the forms with a mark), `resetStale` (the forms after the reset),
//   `staleAskText` (the words of the question).
// Does NOT: save anything or draw anything (useReportsList.ts, ListMine.tsx, ListDialogs.tsx); never changes a form on its own.
// Owner layer: renderer/pages/reports. Why: a form copies its signatures (`Report.sigs`) and may pick a header (`Report.hdId`);
//   when Ρυθμίσεις change, the copy stays old and nothing said so (P-214, sim Report 3).
// Covering test: test/reports-stale-own.test.ts.
import { FOLLOW_DEFAULT, headUseOf } from '../../../../shared/docHead';
import type { Settings } from '../../../../shared/domain';
import type { Report } from '../../../../shared/reports';
import { sameSigs, sigsSaved } from '../../../../shared/sigs';

/** The marks of a form: `sigs` = «παλιά υπογραφή», `head` = «παλιά επικεφαλίδα». */
export interface Stale {
  sigs: boolean;
  head: boolean;
}

/**
 * The marks of a form. `sigs`: it has its own list and it differs from Ρυθμίσεις › Υπογραφές › Έντυπα (same cleaning as the
 * settings screen). `head`: it picked a header and that is not the default (★) of «Έντυπα» now. A form with no own header
 * (`hdId` missing: «Όπως σήμερα») or one that follows the ★ (`FOLLOW_DEFAULT`) is never old.
 * @decision Michael 7/12 (plan 3b): a form with its own signer or header on purpose stays unless the user presses the button.
 */
export function staleOf(r: Pick<Report, 'sigs' | 'hdId'>, st: Settings): Stale {
  return {
    sigs: !!r.sigs && !sameSigs(r.sigs, sigsSaved(st, 'reports')),
    head: !!r.hdId && r.hdId !== FOLLOW_DEFAULT && r.hdId !== headUseOf(st, 'reports').def,
  };
}

/** The forms that have at least one mark, in the order of the list. */
export const staleForms = (reports: Report[], st: Settings): Report[] =>
  reports.filter((r) => {
    const s = staleOf(r, st);
    return s.sigs || s.head;
  });

/** `reports` with the own list removed and the header set to `FOLLOW_DEFAULT` for the forms in `ids` (they follow Ρυθμίσεις again); others are the same objects. */
export const resetStale = (reports: Report[], ids: ReadonlySet<string>): Report[] =>
  reports.map((r) => {
    if (!ids.has(r.id)) return r;
    const { sigs: _s, hdId: _h, ...rest } = r;
    return { ...rest, hdId: FOLLOW_DEFAULT };
  });

/** The question before «Βάλε σε όλα τα τωρινά (N)»: one line for each form, with what is old in it. */
export function staleAskText(list: Report[], st: Settings): string[] {
  return list.map((r) => {
    const s = staleOf(r, st);
    return (
      '«' + r.name + '»: ' + [s.sigs && 'παλιά υπογραφή', s.head && 'παλιά επικεφαλίδα'].filter(Boolean).join(', ')
    );
  });
}
