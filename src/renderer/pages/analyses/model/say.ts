// The one line that says what the answer is, and the honest note under a chart.
//
// Purpose: pure `answerSay(table)` («Το μεγαλύτερο: Θ7 (42). Το μικρότερο: Θ5 (33). Μέσος όρος: 37,1.») and `honestNote(kind)`.
// Does NOT: draw, run the question or guess a reason: it reads only the numbers of the table.
// Owner layer: renderer/pages/analyses. Why: the line under the title of the answer and of the live answer of the steps
//   must say the same true thing; with one group it names the biggest and the smallest row, with none it says the total.
// Covering test: test/analyses-steps.test.ts.
import type { Table } from '../../../../core/analytics/types';
import { fmtNum } from '../../../shared/ui/charts';
import type { Drawn } from './view';

/** The sentence for table `t`; '' when it has no row. */
export function answerSay(t: Table): string {
  if (t.rows.length === 0) return '';
  if (t.rows.length === 1) return 'Σύνολο: ' + fmtNum(t.total) + '.';
  const totals = t.rowTotals;
  const at = totals.map((_, i) => i);
  const big = at.reduce((a, i) => (totals[i] > totals[a] ? i : a), 0);
  const small = at.reduce((a, i) => (totals[i] < totals[a] ? i : a), 0);
  const mean = totals.reduce((a, b) => a + b, 0) / totals.length;
  // only the groups with a value are rows: «all have 1» read as if every day had 1 (real-app check 16/12, «Πότε…»)
  if (totals[big] === totals[small])
    return 'Όσες έχουν τιμή (' + t.rows.length + ') έχουν όλες ' + fmtNum(totals[big]) + '.';
  return (
    'Το μεγαλύτερο: ' +
    t.rows[big].label +
    ' (' +
    fmtNum(totals[big]) +
    '). ' +
    'Το μικρότερο: ' +
    t.rows[small].label +
    ' (' +
    fmtNum(totals[small]) +
    '). ' +
    'Μέσος όρος: ' +
    fmtNum(mean) +
    '.'
  );
}
/** The footnote of a chart: where the bars start (the scale is never cut), or '' when it needs none. */
export function honestNote(kind: Drawn): string {
  if (kind === 'bars' || kind === 'columns' || kind === 'stacked' || kind === 'dist')
    return 'Οι ράβδοι ξεκινούν από το 0.';
  if (kind === 'stacked100') return 'Κάθε στήλη είναι 100%: βλέπεις το μερίδιο, όχι πόσα άτομα.';
  if (kind === 'dots') return 'Ο άξονας ξεκινά από το 0, εκτός αν διαλέξεις «Κοντινές τιμές».';
  if (kind === 'line') return 'Η γραμμή ξεκινά από το 0.';
  return '';
}
