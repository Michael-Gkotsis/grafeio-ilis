// The job of «Σήμερα» of a total: what ends today in the offices, as numbers by kind, with ONE button to «Λήξεις».
//
// Purpose: `totalEndsTask` turns the rows of «Λήξεις» of the total into «Λήγουν σήμερα: 4 ΕΥ, 2 άδειες».
// Does NOT: find the ends (core/ends/officeEnds.ts) or name anybody (hundreds of men make no line).
// Owner layer: renderer/pages/today. Why: a higher office sees first how many; the names are on «Λήξεις».
// Covering test: test/levels-total-ends.test.ts.
import { readEndDays, todayDaysOf } from '../../../../core/ends/endDays';
import type { EndRow } from '../../../../core/ends/types';
import type { EndKind } from '../../../../core/model/endDays';
import type { Settings } from '../../../../core/model/settings';
import { isShown } from '../../../shared/lib/shown';
import type { TodayTask } from './view';

/** One and many; a medical row has no word here because it says its own («ΕΥ», «ΕΑ»). */
const WORDS: Record<Exclude<EndKind, 'med'>, [string, string]> = {
  leave: ['άδεια', 'άδειες'],
  pun: ['ποινή', 'ποινές'],
  move: ['κίνηση', 'κινήσεις'],
  cadre: ['κατάσταση στελεχών', 'καταστάσεις στελεχών'],
  apal: ['απαλλαγή', 'απαλλαγές'],
  measure: ['μέτρο', 'μέτρα'],
  esso: ['απόλυση ΕΣΣΟ', 'απολύσεις ΕΣΣΟ'],
  skip: ['εξαίρεση', 'εξαιρέσεις'],
  tap: ['ΤΑΠ', 'ΤΑΠ'],
  discharge: ['απόλυση', 'απολύσεις'],
  absence: ['απουσία', 'απουσίες'],
  own: ['ημερομηνία σε δικό μου πεδίο', 'ημερομηνίες σε δικά μου πεδία'],
};

const word = (r: EndRow, n: number): string => (r.kind === 'med' ? r.item : WORDS[r.kind][n === 1 ? 0 : 1]);

/**
 * The job, or none.
 * @param rows - the rows of «Λήξεις» of the total; only those of today count
 * @param settings - of the own office: the days of «Σήμερα» (0 = no job) and whether the page is shown
 * @param go - opens «Λήξεις» of the total
 */
export function totalEndsTask(rows: readonly EndRow[], settings: Settings, go: () => void): TodayTask[] {
  if (todayDaysOf(readEndDays(settings.endDays)) <= 0 || !isShown(settings, 'ends')) return [];
  const now = rows.filter((r) => !r.late && r.daysLeft === 0 && r.who.length);
  if (!now.length) return [];
  const groups = now.reduce((m, r) => {
    const key = r.kind === 'med' ? 'med ' + r.item : r.kind;
    const g = m.get(key) ?? { r, n: 0 };
    return m.set(key, { r: g.r, n: g.n + r.who.length });
  }, new Map<string, { r: EndRow; n: number }>());
  const parts = [...groups.values()].sort((a, b) => b.n - a.n).map((g) => g.n + ' ' + word(g.r, g.n));
  return [
    {
      key: 'endsTodayTotal',
      kind: 'ends',
      title: 'Λήγουν σήμερα: ' + parts.join(', '),
      sub: '',
      urgent: false,
      step: Math.max(...now.map((r) => r.step)) as TodayTask['step'],
      btn: 'Δες τους',
      fn: go,
    },
  ];
}
