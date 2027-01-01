// Έντυπα › form page, «Η σελίδα» and «Πού βγαίνει» in words: the value each row of «Η σελίδα» shows while it is closed
// (title, signatures, paper, where each table sits), the four places a form goes to as choices with one sentence
// each, and the sentence under «Ένα χαρτί ή πολλά».
// Purpose: `PAGE_ROW`, `titleSay`, `sigsSay`, `paperSay`, `whereSay`, `OUT_CHOICES`, `outChoice`, `splitSay`.
// Does NOT: draw anything (ui/build/PageRows.tsx, ui/steps/StepOut.tsx), change the form, or say what a «Βγάλε» will
//   do (core/reports `outPlan`).
// Owner layer: renderer/pages/reports. Why: pure, so the words of the two steps are tested without a screen (Έντυπα
//   redesign step F, plan `designs/entypa-ux-2026-12-05/sxedio.md` sections 4.5 and 4.6).
// Covering test: test/reports-page-step.test.ts, test/reports-out-step.test.ts.
import { hasBeside, type Bands } from '../../../../shared/repBands';
import { SPLIT_NOUN, type BuildOpts, type RepSplit, type Report } from '../../../../shared/reports';
import { sigsClean, sigsText, type Sig } from '../../../../shared/sigs';
import { upper } from '../../../../shared/text';
import type { TAlign } from '../../../../shared/values';

/** The rows of «Η σελίδα» that open: the number of each (one is open at a time). */
export const PAGE_ROW = { title: 0, sigs: 1, paper: 2, where: 3 } as const;

const ALIGN: Record<TAlign, string> = { left: 'αριστερά', center: 'στο κέντρο', right: 'δεξιά' };

/** «Τίτλος της σελίδας»: «ΚΑΤΑΣΤΑΣΗ», στο κέντρο. The title shows as the paper writes it (rule 2: capitals). */
export const titleSay = (o: Pick<BuildOpts, 'title' | 'tta'>): string =>
  o.title.trim() ? '«' + upper(o.title.trim()) + '», ' + ALIGN[o.tta || 'center'] : 'Χωρίς τίτλο';

/**
 * «Υπογραφές»: none, the own ones of the form, or the common ones of the settings (`base`).
 * @decision Michael 22/10: a form has none, the common ones, or its own.
 */
export function sigsSay(r: Pick<Report, 'sigs'>, o: Pick<BuildOpts, 'sig'>, base: Sig[]): string {
  if (r.sigs) return r.sigs.length ? 'Δικές του: ' + sigsText(sigsClean(r.sigs)) : 'Καμία';
  return o.sig === 'none' ? 'Καμία' : 'Όπως στις Ρυθμίσεις: ' + sigsText(base);
}

const FILL: Record<BuildOpts['fill'], string> = { none: 'λευκές', gray: 'γκρι', olive: 'λαδί' };

/** «Χαρτί»: Όρθιο · γράμματα 12 · επικεφαλίδες γκρι. */
export const paperSay = (o: Pick<BuildOpts, 'land' | 'sz' | 'fill'>): string =>
  (o.land ? 'Οριζόντιο' : 'Όρθιο') + ' · γράμματα ' + o.sz + ' · επικεφαλίδες ' + FILL[o.fill];

/** «Πού κάθεται κάθε πίνακας»: one under the other, or some side by side. */
export const whereSay = (bands: Bands): string =>
  hasBeside(bands) ? 'Κάποιοι πίνακες είναι δίπλα δίπλα' : 'Ο ένας κάτω από τον άλλο';

/** A place a form goes to when «Βγάλε» is pressed. */
export interface OutChoice {
  v: 'file' | 'print' | 'people' | 'other';
  t: string;
  h: string;
}

/** The four places, each with one sentence. */
export const OUT_CHOICES: OutChoice[] = [
  { v: 'file', t: 'Νέο αρχείο Excel', h: 'Κάθε φορά ένα καινούριο αρχείο στον φάκελο των Excel. Ανοίγει μόλις βγει.' },
  { v: 'print', t: 'Μόνο εκτύπωση', h: 'Ανοίγει η προεπισκόπηση εκτύπωσης. Δεν μένει αρχείο στον φάκελο.' },
  {
    v: 'people',
    t: 'Φύλλο στο Δυναμολόγιο',
    h: 'Γίνεται ένα φύλλο μέσα στο Excel του Δυναμολογίου. Ξαναγράφεται μόνο αυτό το φύλλο.',
  },
  { v: 'other', t: 'Φύλλο σε άλλο Excel…', h: 'Το ίδιο, σε ένα Excel που διαλέγεις εσύ.' },
];

/** Which of the four places the form has now. */
export const outChoice = (r: Pick<Report, 'out' | 'target'>): OutChoice['v'] =>
  r.out === 'sheet' ? (r.target?.to === 'file' ? 'other' : 'people') : r.out === 'print' ? 'print' : 'file';

const GROUP_EG: Record<RepSplit, string> = { none: '', room: 'ΘΑΛΑΜΟΣ 3', unit: 'ΟΥΛΑΜΟΣ Α', si: 'Ι1', sub: 'Α ΛΟΧΟΣ' };

/** The sentence under «Ένα χαρτί ή πολλά»: what a split gives, and the tag {ΟΜΑΔΑ}. */
export function splitSay(r: Pick<Report, 'split' | 'splitBy' | 'out'>, field?: string): string {
  const sp = r.split || 'none';
  const paper = r.out === 'print' ? 'φύλλο (και σελίδα στην εκτύπωση)' : 'φύλλο';
  if (r.splitBy && field)
    return (
      'Ένα ' +
      paper +
      ' για κάθε τιμή του πεδίου «' +
      field +
      '», με το ίδιο πρότυπο. Βάλε {ΟΜΑΔΑ} σε ένα κελί του προτύπου για να γράφεται εκεί η τιμή.'
    );
  if (sp === 'none') return 'Όλοι σε ένα φύλλο.';
  return (
    'Ένα ' +
    paper +
    ' για κάθε ' +
    SPLIT_NOUN[sp][0] +
    ', με το ίδιο πρότυπο. Βάλε {ΟΜΑΔΑ} σε ένα κελί του προτύπου για να γράφεται εκεί π.χ. «' +
    GROUP_EG[sp] +
    '».'
  );
}

/**
 * The last line of «Τι θα γίνει με «Αποθήκευση και Βγάλε»»: the plan of the output, or, when nobody is in the first
 * table and the form has no table of numbers, that no paper comes out (the run stops there, `useRunReport`).
 * @see test/reports-out-step.test.ts
 */
export const planLine = (plan: string, rowsN: number, vals: boolean): string =>
  rowsN || vals ? plan : 'Τώρα κανείς δεν περνά τους όρους, άρα δεν βγαίνει χαρτί. Το έντυπο αποθηκεύεται κανονικά.';
