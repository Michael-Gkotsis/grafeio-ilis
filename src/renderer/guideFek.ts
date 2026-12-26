// Οδηγός: the topic «ΦΕΚ» (from which ΦΕΚ the app takes each rule), made from the registry of core/fek.
// Purpose: `FEK_TOPIC`, spread into `GUIDE` in guideText.ts as its last topic. A cell `((fek:id|words))` opens the place
//   where the rule changes (pages/guide/ui/Inline.tsx).
// Does NOT: hold a number or a ΦΕΚ name (core/fek) or define the topic type (that would make a cycle with guideText.ts).
// Owner layer: renderer (legacy guide). Why: guideText.ts may only shrink.
// @decision Michael 23/12 (proposal 17).
// Covering test: test/fek-registry.test.ts, test/fek-screen.test.ts, test/guide-coverage.test.ts.
import { fekCite, FEK_RULES, NO_FEK } from '../core/fek/rules';
import { FEK_CHECKED } from '../core/fek/sources';

const [y, m, d] = FEK_CHECKED.split('-');
/** The marks of a line for the functions it needs (guideShown.ts). */
const marks = (needs: readonly string[]) => needs.map((x) => `@${x} `).join('');
const rows = FEK_RULES.map(
  (r) =>
    `${marks(r.needs)}| **${r.topic}** | ${fekCite(r)} | ${r.takes} | ${r.go ? `((fek:${r.id}|${r.where}))` : r.where}`,
);

/** The topic «ΦΕΚ». */
export const FEK_TOPIC = {
  id: 'fek',
  group: 'more' as const,
  title: 'ΦΕΚ',
  keys: 'ΦΕΚ ΝΟΜΟΣ ΚΥΑ ΚΑΝΟΝΙΣΜΟΣ ΔΙΑΤΑΓΜΑ',
  body: [
    'Από ποιο ΦΕΚ παίρνει η εφαρμογή κάθε κανόνα. Η τελευταία στήλη λέει πού φαίνεται ο κανόνας. Όσοι αλλάζουν, αλλάζουν εκεί.',
    '',
    '| Θέμα | ΦΕΚ | Τι παίρνει η εφαρμογή | Πού αλλάζει',
    ...rows,
    '',
    `Τελευταίος έλεγχος των ΦΕΚ: ${d}/${m}/${y}.`,
    '',
    `@${NO_FEK.flatMap((x) => x.needs).join(',')} ## Χωρίς δημόσιο ΦΕΚ`,
    ...NO_FEK.map((x) => marks(x.needs) + '- ' + x.text),
    '',
    'Για αυτά δεν βρέθηκε δημόσιο ΦΕΚ. Ισχύουν οι κανόνες της μονάδας σου.',
  ].join('\n'),
};
