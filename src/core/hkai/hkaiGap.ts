// «Δύναμη» and «Σήμερα» against the ΗΚΑΙ: the one line that says why the numbers differ.
//
// Purpose: `hkaiGapText` = «Η ΗΚΑΙ μετρά 21 κωλυόμενους (υπηρεσία, ΕΥ, ποινές) και 2 στελέχη.», from the SAME count the
//   paper uses (`hkaiCounts`): the ΗΚΑΙ puts a man on duty, ΕΥ or punished in the κωλυόμενοι and counts the cadre.
// Does NOT: count differently from the paper or change any number (a text only).
// Owner layer: core/hkai (pure: no fs, no Electron, no React).
// Why: @decision Michael 11/12 (PR 2.23, P-055 P-081): «Δύναμη» said «Κωλυόμενοι 0», the ΗΚΑΙ file said 21.
// Covering test: test/pr223-hkai-screens.test.ts.
import type { ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import { HK } from '../model/unit';
import { hkaiCounts } from '../duty/hkaiCount';

/** What the line may name: the screens leave out the words of a closed function («Ρυθμίσεις › Λειτουργίες»). */
export interface GapWords {
  /** Name the cadre («και 22 στελέχη»). */
  cadre: boolean;
  /** The reasons of the κωλυόμενοι in brackets. */
  reasons: readonly string[];
}
const ALL_WORDS: GapWords = { cadre: true, reasons: ['υπηρεσία', 'ΕΥ', 'ποινές'] };

/**
 * The line for day `d`, or '' when the ΗΚΑΙ has no κωλυόμενοι and no cadre (nothing to explain).
 * @see test/pr223-hkai-screens.test.ts
 */
export function hkaiGapText(s: AppState, d: ISODate, o: GapWords = ALL_WORDS): string {
  const h = hkaiCounts(s, d);
  const cadreN = o.cadre ? h.cadreN : 0;
  if (!h.kol && !cadreN) return '';
  const why = o.reasons.length ? ' (' + o.reasons.join(', ') + ')' : '';
  const kol = h.kol ? h.kol + ' κωλυόμενους' + why : '';
  const cadre = cadreN ? cadreN + ' στελέχη' : '';
  return 'Η ' + HK() + ' μετρά ' + [kol, cadre].filter(Boolean).join(' και ') + '.';
}
