// The words and the order of «Συγκρούσεις» in «Ανταλλαγή» (L3.6). Pure, except `sendOut` (one api call).
//
// Purpose: `clashRows` (the sentence of each clash and a button for each office that has the man), `outOrder` (the order
//   «Εκτός δύναμης» for one office: the existing `leaveStrength` command, today, with the reason «Είναι σε δύναμη και στο
//   γραφείο «…»»), `sendOut` (`orgOrder` for it), `outButton` / `OUT_NOTE` (the words).
// Does NOT: ask the copies (shared/model/useClashes.ts), pick the office that keeps him (the user does) or change the copy: the
//   order goes down in the next answer and the office below runs it (L3.5a).
// Owner layer: renderer/pages/exchange. Why: the higher office wins (Michael 8/12, option A): it says which office keeps the man.
// Covering test: test/levels-clashes-ui.test.ts.
import type { ISODate } from '../../../../core/lib/dates';
import { clashLine, type AsmClash, type ClashRow } from '../../../../core/org';
import type { Command } from '../../../../shared/commands';

/** One row of the block: the sentence and one button for each office that has the man. */
export interface ClashView {
  asm: string;
  text: string;
  rows: ClashRow[];
}

/** The hour the order puts on the move: the start of the day, so today's seats of the man go too. */
export const OUT_AT = '00:00';

/** The title of the block. */
export const CLASHES_TITLE = 'Συγκρούσεις';

/** The note under the list: what a button does and when the clash goes away. */
export const OUT_NOTE =
  'Η εντολή στέλνεται στο γραφείο και η σύγκρουση φεύγει όταν το γραφείο την πάρει και στείλει νέο πακέτο.';

/** «Εκτός δύναμης στο γραφείο «3ος Λόχος»…». */
export const outButton = (r: ClashRow): string =>
  'Εκτός δύναμης στο γραφείο «' + (r.officeName || 'χωρίς όνομα') + '»…';

/** L5.4: an order goes only to the office right below; an office further down is fixed by the direct child it sits under. */
export const isDirect = (r: ClashRow): boolean => !r.viaId && !r.noApp && !r.own;

/** The note of an office with no app (L6.6): it cannot take an order. */
export const NO_APP_FIX = 'Γραφείο χωρίς εφαρμογή: διόρθωσέ το στο επόμενο Excel.';

/** The note of the own office's row: no order, the user fixes it here. */
export const OWN_FIX = 'Διόρθωσέ το εδώ, στους Στρατιώτες';

/** «Το διορθώνει «1ος Λόχος»» for an office that is not a direct child; NO_APP_FIX for an office with no app; OWN_FIX for the own office. */
export const fixNote = (r: ClashRow): string =>
  r.own ? OWN_FIX : r.noApp ? NO_APP_FIX : 'Το διορθώνει «' + (r.viaName || 'χωρίς όνομα') + '»';

/** The office the «Δες τον» button opens: the office itself, or the direct child it sits under (the scope switch has only children). */
export const seeId = (r: ClashRow): string => (r.own ? 'own' : (r.viaId ?? r.officeId));

/** The reason the office below sees: «Είναι σε δύναμη και στο γραφείο «1ος Λόχος»». */
export const outWhy = (c: AsmClash, row: ClashRow): string => {
  const other = c.rows.find((r) => r.officeId !== row.officeId);
  return 'Είναι σε δύναμη και στο γραφείο «' + (other?.officeName || 'χωρίς όνομα') + '»';
};

/** The move reason the command writes (his card, the «ΔΙΑΓΡΑΦΕΣ» line of the ΗΚΑΙ): short; the other office is `where`. */
export const OUT_REASON = 'Σε δύναμη άλλου γραφείου';

/** The key of a row, for «στάλθηκε». */
export const rowKey = (r: ClashRow): string => r.officeId + ':' + r.pid;

/** The rows of the block, in the order of the clashes. */
export const clashRows = (clashes: readonly AsmClash[]): ClashView[] =>
  clashes.map((c) => ({ asm: c.asm, text: clashLine(c), rows: c.rows }));

/** The command: ONE `leaveStrength` for the man, from today, with no weapon or seat option beyond the defaults. */
export function outOrder(c: AsmClash, row: ClashRow, today: ISODate): Command {
  const other = c.rows.find((r) => r.officeId !== row.officeId);
  return {
    t: 'leaveStrength',
    pids: [row.pid],
    on: today,
    at: OUT_AT,
    why: OUT_REASON,
    ...(other?.officeName ? { where: other.officeName } : {}),
  };
}

/** Sends the order to the office of `row`. The answer of main is passed on: `text` = what the command would do there, or the refusal. */
export async function sendOut(
  c: AsmClash,
  row: ClashRow,
  today: ISODate,
): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  return window.api.orgOrder(row.officeId, outOrder(c, row, today), outWhy(c, row));
}
