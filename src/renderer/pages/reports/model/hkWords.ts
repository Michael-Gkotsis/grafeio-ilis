// Έντυπα › form page: the words about a «ΗΚΑΙ» table of a paper made by the wizard «Νέα ΗΚΑΙ», and the small changes of its tables.
//
// Purpose: `hkWhat` (what the table is, in one line), `hkName` (the name in «Πίνακες της σελίδας»), `hkOf` (the `hk` of the table
//   `id`; '' = the first table) and `dropHk` (the table is a plain table again).
// Does NOT: make the table (core/reports/hkResolve.ts) or draw it (ui/build/HkPanel.tsx).
// Owner layer: renderer/pages/reports. Why: PC.6d2 (Michael 15/12): the columns, rows and numbers of such a table come from the
//   ΗΚΑΙ of the day of the paper; the form page must not let the user break them, as it does for a table of «Αναλύσεις».
// Covering test: test/pc6d2-hk-panel.test.ts.
import type { HkTableDef } from '../../../../core/hkai/hkTableDef';
import type { RepTable, Report } from '../../../../shared/reports';

const BY_WORDS = { rank: 'βαθμό', group: 'ομάδα βαθμών', room: 'θάλαμο', company: 'λόχο / ίλη' };

/** The word of the paper: «ΗΚΑΙ» when the definition has none. */
export const hkWord = (h: HkTableDef): string => h.word || 'ΗΚΑΙ';
/** The name in the line «Πίνακες της σελίδας»: «ΗΚΑΙ: ΗΚΑΙ ΑΣΚΗΣΗΣ» (34 letters at most). */
export const hkName = (h: HkTableDef, name?: string): string => ('ΗΚΑΙ: ' + (name?.trim() || hkWord(h))).slice(0, 34);

/** What the table is: «Στρατιώτες και στελέχη, 5 στήλες, μία γραμμή για κάθε βαθμό, σύνολα με τύπους.» */
export function hkWhat(h: HkTableDef): string {
  const who = h.who === 'soldiers' ? 'Μόνο στρατιώτες' : 'Στρατιώτες και στελέχη';
  const n = h.cols.length;
  const cols = n + (n === 1 ? ' στήλη' : ' στήλες');
  const totals = Object.entries(h.totals).some(([k, v]) => v && k !== 'formulas')
    ? h.totals.formulas
      ? 'σύνολα με τύπους'
      : 'σύνολα με αριθμούς'
    : 'χωρίς σύνολα';
  return who + ', ' + cols + ', μία γραμμή για κάθε ' + BY_WORDS[h.rows.by] + ', ' + totals + '.';
}

/** The `hk` of the table of the form that has `id` (the first table when `id` is empty). */
export const hkOf = (r: Report, id: string): HkTableDef | undefined =>
  id ? (r.more || []).find((t) => t.id === id)?.hk : r.hk;

/** The form with table `id` as a plain table again (its `hk` goes). */
export function dropHk(r: Report, id: string): Report {
  if (!id) {
    const { hk: _h, ...rest } = r;
    return rest;
  }
  return {
    ...r,
    more: (r.more || []).map((t): RepTable => {
      const { hk: _h, ...rest } = t;
      return t.id === id ? rest : t;
    }),
  };
}
