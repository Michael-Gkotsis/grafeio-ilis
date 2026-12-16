// «Έλεγχοι της εφαρμογής»: the lines under the trial that say what the formula really does.
//
// Purpose: pure `fieldChecks(tokens, expr, per, view, look)` gives the lines: division by 0 (with a real example when the trial
//   has one), how the total row is made from the totals of the sources (the numbers written out), and the units in words.
// Does NOT: run the formula (the trial did) or draw (ui/FieldChecks.tsx). It has no line about «few days» and no «Κρύψε όσους
//   έχουν κάτω από…»: the engine has no cheap filter on the days a person was present, so the line is left out.
// Owner layer: renderer/pages/analyses. Why: a number that looks right must say how it was made: «Όλοι» is the formula on the
//   totals (297 ÷ (2.010 − 120) × 10), never a mean of the rows, and ÷0 is «—», never 0.
// Covering test: test/analyses-own-field.test.ts.
import type { Term } from '../../../../core/analytics/types';
import { itemNoun } from './fieldTerms';
import type { Token } from './fieldDraft';
import { signOf } from './fieldDraft';
import { fmtResult, fmtVal, type Look, type TrialView } from './fieldTrial';
import type { FieldPer } from './fieldTerms';

/** One line: ✓ (`ok`) or the red cross. */
export interface CheckLine {
  ok: boolean;
  text: string;
}
const hasDivision = (t: Term): boolean =>
  t.t === 'avg'
    ? hasDivision(t.of)
    : t.t === 'op'
      ? t.op === 'div' || t.op === 'pctOf' || hasDivision(t.a) || hasDivision(t.b)
      : false;

/** The tokens as one text; `piece` writes an item (a number from the totals, or its noun). */
function tokensText(
  tokens: readonly Token[],
  piece: (item: Extract<Token, { k: 'item' }>, at: number) => string,
): string {
  let at = 0;
  const parts = tokens.map((t) => {
    if (t.k === 'item') return piece(t, at++);
    if (t.k === 'num') return String(t.v).replace('.', ',');
    return signOf(t);
  });
  return parts.join(' ').replace(/\( /g, '(').replace(/ \)/g, ')');
}

/** The check lines for a formula that was run: empty before the first answer. */
export function fieldChecks(
  tokens: readonly Token[],
  expr: Term,
  per: FieldPer,
  view: TrialView | null,
  look: Look,
): CheckLine[] {
  if (!view) return [];
  const lines: CheckLine[] = [];
  const who = per === 'person' ? 'τέτοιο άτομο' : 'τέτοια μέρα';
  if (hasDivision(expr))
    lines.push({
      ok: true,
      text: view.noneFirst
        ? 'Διαίρεση με 0: ' + view.noneFirst + ' έχει παρονομαστή 0, γράφει «—», όχι 0.'
        : 'Διαίρεση με 0: όπου ο παρονομαστής βγει 0, γράφει «—», όχι 0. Στη δοκιμή δεν υπάρχει ' + who + '.',
    });
  const label = per === 'person' ? '«Όλοι»' : '«Σύνολο»';
  const sub = tokensText(tokens, (t, at) =>
    t.item.t === 'days'
      ? fmtVal(view.days, 0)
      : view.leafTotals[at] === null
        ? '—'
        : fmtVal(view.leafTotals[at] ?? 0, Number.isInteger(view.leafTotals[at]) ? 0 : 2),
  );
  lines.push(
    view.result === null
      ? { ok: false, text: label + ' δεν έχει τιμή: ο παρονομαστής των συνόλων είναι 0.' }
      : {
          ok: true,
          text:
            label +
            ' = ' +
            sub +
            ' = ' +
            fmtResult(view.result, look) +
            '. Υπολογίζεται από τα σύνολα, όχι μέσος όρος των γραμμών.',
        },
  );
  lines.push({
    ok: true,
    text: 'Μονάδες: ' + tokensText(tokens, (t) => itemNoun(t.item)) + '. Δες αν έχει νόημα να τα συνδυάζεις.',
  });
  return lines;
}
