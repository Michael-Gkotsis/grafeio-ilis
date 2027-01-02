// Έντυπα › form page: the new flow «Νέο έντυπο» in words. The steps and their names, the question of each step, what
// is missing and on which step, the sentence of the bottom bar, the title line, and the rows of «Έλεγχος» (the form
// in words, one row per step).
// Purpose: `STEP`, `LAST`, `stepNames`, `stepQuestion`, `stepMark`, `needOf`, `footText`, `headWords`, `checkRows`,
//   `checkTitle`, `dayWords`.
// Does NOT: hold state or draw anything (model/useReportPage.ts, ui/FlowFrame.tsx, ui/steps/StepCheck.tsx), or decide
//   who is in a form (core/reports).
// Owner layer: renderer/pages/reports. Why: pure, so the words of the flow are tested without a screen (Έντυπα
//   redesign, plan `designs/entypa-ux-2026-12-05/sxedio.md` sections 4 and 4.7).
// Covering test: test/reports-flow-words.test.ts.
import type { BuildOpts, RepKind, RepTpl, Report } from '../../../../shared/reports';
import { upper } from '../../../../shared/text';
import type { Mode } from './draft';
import { ANA_TITLE, tableWord } from './anaWords';
import { nGr, nStl, outWords } from './text';
import type { RecDef, RecOf } from '../../../../core/reports/recTypes';
import { whichStep, whichWords } from '../../../../core/tableview/things/words';

/** What «Ποια μπαίνουν» needs when the list of offices has no tick. */
export const NO_OFFICE = 'Τσέκαρε τουλάχιστον ένα γραφείο.';

/** The steps of the page, in order. `start` is «Αρχή» (it is not in the line of steps). */
export const STEP = { start: 0, kind: 1, pick: 2, cols: 3, page: 4, out: 5, check: 6 } as const;
/** The last step, «Έλεγχος». */
export const LAST = STEP.check;

/** What the words of the flow are made from. */
export interface FlowFacts {
  r: Report;
  mode: Mode | null;
  build: BuildOpts | null;
  tpl: RepTpl | null;
  /** A saved form is open («Άλλαξε»). */
  editing: boolean;
  /** The form started from a ready example. */
  quick: boolean;
  /** Only tables with numbers: nobody is picked. */
  nop: boolean;
  /** Who and how many rows each table takes (0 = the first). */
  /** `cnt` is missing for a table of many offices until main has answered. */
  tinfo: { txt: string; cnt?: number }[];
  /** How many signatures the paper has now; null = those the file of the user has. */
  sigN: number | null;
  /** Why the form cannot be saved ('' = it can). */
  need: string;
  /** The name the form gets when it is saved. */
  name: string;
  /**
   * The table the steps 1 to 3 speak about, when the form has two or more tables with rows (the line «Πίνακες της
   * σελίδας» is on view): its number from 1, its kind and how many columns it has. Nothing = a form with one table.
   */
  tab?: { n: number; kind: RepKind; cols: number; ana?: boolean; rec?: RecDef };
  /** A file of the user: how many columns of the open table are ready, in a sentence (model/mapRows.ts `mapSay`). */
  map?: string;
}

/** The names of the steps 1 to 6. A file of the user has «Πού γράφει» and «Υπογραφές»; a blank table has rows. */
export const stepNames = (mode: Mode | null, kind: RepKind, of?: RecOf): string[] => [
  'Ποιους αφορά',
  of ? whichStep(of) : kind === 'blank' ? 'Οι γραμμές' : 'Ποιοι μπαίνουν',
  mode === 'upload' ? 'Πού γράφει' : 'Στήλες',
  mode === 'upload' ? 'Υπογραφές' : 'Η σελίδα',
  'Πού βγαίνει',
  'Έλεγχος',
];

const WHO: Partial<Record<RepKind, string>> = {
  people: 'Ποιοι στρατιώτες μπαίνουν',
  cadre: 'Ποια στελέχη μπαίνουν',
  status: 'Ποιες καταστάσεις μπαίνουν',
};

// the question of «Ποιοι μπαίνουν» for a kind; `n` = the number of the table when the form has many
const whoAsk = (kind: RepKind, n: number | undefined, ana: boolean, of?: RecOf): string => {
  if (of) return whichWords(of) + ' μπαίνουν' + (n ? ' στον πίνακα ' + n : '') + ';';
  if (ana) return n ? 'Ο πίνακας ' + n + ' έρχεται από τις «Αναλύσεις»' : ANA_TITLE;
  return kind === 'blank'
    ? 'Πόσες γραμμές έχει ο πίνακας' + (n ? ' ' + n : '') + ';'
    : (WHO[kind] || 'Ποιες γραμμές μπαίνουν') + (n ? ' στον πίνακα ' + n : '') + ';';
};

const EACH = 'Κάθε πίνακας έχει δικές του στήλες και δικούς του όρους.';

/** The title of «Έλεγχος»: a ready example, a saved form, or a new form. */
export const checkTitle = ({ editing, quick }: Pick<FlowFacts, 'editing' | 'quick'>): string =>
  editing ? 'Άλλαξε το έντυπο' : quick ? 'Το υπόδειγμα είναι έτοιμο' : 'Δες το μια φορά και αποθήκευσέ το';

/**
 * The question of a step (its title) and, for some, one quiet sentence under it. `nums` = a table with numbers with
 * so many rows is open on «Στήλες» (it has no columns: the question is about its numbers).
 */
export function stepQuestion(step: number, f: FlowFacts, nums?: number): { title: string; lead?: string } {
  const up = f.mode === 'upload';
  if (step === STEP.cols && nums != null)
    return {
      title: 'Ποιους αριθμούς γράφει ο πίνακας;',
      lead: up
        ? 'Κάθε γραμμή έχει το κείμενό σου και έναν αριθμό. Μπαίνει στο τέλος του εντύπου, ή όπου γράψεις την ετικέτα της γραμμής (π.χ. {ΠΑΡΟΝΤΕΣ}) μέσα στο Excel σου.'
        : 'Κάθε γραμμή έχει το κείμενό σου αριστερά και έναν αριθμό δεξιά. Μπαίνει κάτω από τους άλλους πίνακες, πριν από τις υπογραφές.',
    };
  const t = f.tab;
  if (step === STEP.kind)
    return {
      title: t ? 'Ποιους αφορά ο πίνακας ' + t.n + ';' : 'Ποιους αφορά το χαρτί;',
      lead: 'Κάθε γραμμή του πίνακα είναι ένα από αυτά.',
    };
  if (step === STEP.pick)
    return t
      ? { title: whoAsk(t.kind, t.n, !!t.ana, t.rec?.of), lead: EACH }
      : { title: whoAsk(f.r.kind, undefined, !!f.r.ana, f.r.rec?.of) };
  if (step === STEP.cols && up)
    return {
      title: t ? 'Πού γράφει η εφαρμογή τον πίνακα ' + t.n + ';' : 'Πού γράφει η εφαρμογή στο Excel σου;',
      lead: 'Για κάθε στήλη του αρχείου λες τι μπαίνει.',
    };
  if (step === STEP.cols)
    return t
      ? { title: 'Ποιες στήλες έχει ο πίνακας ' + t.n + ';', lead: EACH }
      : { title: 'Ποιες στήλες έχει ο πίνακας;' };
  if (step === STEP.page)
    return up
      ? { title: 'Ποιοι υπογράφουν;' }
      : { title: 'Πώς είναι η σελίδα;', lead: 'Όλα έχουν ήδη μια τιμή. Άλλαξε μόνο ό,τι θέλεις.' };
  if (step === STEP.out) return { title: 'Πώς το λες και πού βγαίνει;' };
  if (step === STEP.check) return { title: checkTitle(f) };
  return {
    title: 'Από πού θέλεις να ξεκινήσεις;',
    lead: 'Διάλεξε ένα. Ό,τι βγει το αλλάζεις όσο θέλεις πριν το αποθηκεύσεις.',
  };
}

/** What is missing before a save, and the step that has it; null = nothing. */
export const needOf = ({ need, mode }: Pick<FlowFacts, 'need' | 'mode'>): { step: number; text: string } | null =>
  need ? { step: !mode ? STEP.start : need === NO_OFFICE ? STEP.pick : STEP.cols, text: need } : null;

/**
 * The sign of the step `i` in the line of steps: `on` = the open one, `need` = something is missing there («!»),
 * `done` = the user has been there (✓), '' = not yet. `top` = the last step the user reached.
 */
export function stepMark(i: number, step: number, top: number, f: Pick<FlowFacts, 'need' | 'mode'>): string {
  if (i === step) return 'on';
  if (needOf(f)?.step === i) return 'need';
  return i <= top ? 'done' : '';
}

/** «για σήμερα», «για αύριο», «ρωτά τη μέρα κάθε φορά». */
export const dayWords = (day: Report['day']): string =>
  day === 'tomorrow' ? 'για αύριο' : day === 'ask' ? 'ρωτά τη μέρα κάθε φορά' : 'για σήμερα';

const colCount = ({ mode, build, r }: FlowFacts): number =>
  mode === 'build' ? build?.cols.length || 0 : r.cols.length;
const tableCount = ({ mode, build, r }: FlowFacts): number =>
  1 + (mode === 'build' ? build?.more || [] : r.more || []).length;

// «Ποιοι μπαίνουν» in one sentence: who, how many now, for which day
function pickSay(f: FlowFacts): string {
  if (f.nop) return 'Μόνο πίνακες με αριθμούς: δεν διαλέγεις άτομα.';
  const t = f.tinfo[0];
  const more =
    f.tinfo.length > 1
      ? ' Και ' + (f.tinfo.length - 1) + ' ακόμα ' + (f.tinfo.length === 2 ? 'πίνακας' : 'πίνακες') + '.'
      : '';
  // why: a table of many offices has no number until main has answered
  if (f.r.kind === 'blank' && (!f.r.rec || (f.r.rec.offices && t?.cnt === undefined))) return (t?.txt || '') + '.' + more;
  return (t?.txt || '') + '. Τώρα ' + (t?.cnt ?? 0) + ', ' + dayWords(f.r.day) + '.' + more;
}

// «Στήλες» in one sentence: the headings of the first table, or how many columns of the file are filled
function colsSay(f: FlowFacts): string {
  const { mode, build, r } = f;
  const tabs = tableCount(f) > 1 ? ' (πίνακας 1 από ' + tableCount(f) + ')' : '';
  if (mode === 'build') {
    if (f.nop) return 'Χωρίς πίνακα ατόμων.';
    const heads = (build?.cols || []).map((c) => upper(c.h.trim()) || '(χωρίς επικεφαλίδα)');
    return heads.length ? heads.join(', ') + tabs : 'Καμία στήλη ακόμα.';
  }
  const n = r.cols.length;
  return n ? 'Γεμίζουν ' + nStl(n) + ' του Excel' + tabs + '.' : 'Καμία στήλη ακόμα.';
}

const sigSay = (n: number | null): string =>
  n == null ? 'οι υπογραφές του Excel σου' : n ? (n === 1 ? '1 υπογραφή' : n + ' υπογραφές') : 'χωρίς υπογραφές';

// «Η σελίδα» in one sentence
function pageSay(f: FlowFacts): string {
  const { mode, build } = f;
  if (mode !== 'build' || !build) return sigSay(f.sigN).replace(/^./, (c) => c.toUpperCase()) + '.';
  const parts = [
    build.title.trim() ? 'Τίτλος «' + upper(build.title.trim()) + '»' : 'Χωρίς τίτλο',
    ...(build.head ? ['κεφαλίδα'] : []),
    ...(build.date ? ['ημερομηνία'] : []),
    sigSay(f.sigN),
    build.land ? 'οριζόντιο' : 'όρθιο',
  ];
  return parts.join(', ') + '.';
}

const outSay = (f: FlowFacts): string =>
  'Όνομα «' + f.name + '». ' + outWords(f.r).replace(/^./, (c) => c.toUpperCase()) + '.';

/** One row of «Έλεγχος»: a step, its answer in words, and whether something is missing there. */
export interface CheckRow {
  step: number;
  title: string;
  say: string;
  need?: string;
}

/** The form in words: one row for each of the steps 1 to 5, with what is missing on the row of its step. */
export function checkRows(f: FlowFacts): CheckRow[] {
  const names = stepNames(f.mode, f.r.kind, f.r.rec?.of);
  const need = needOf(f);
  const says = [tableWord(f.r.kind, f.r.ana, f.r.rec), pickSay(f), colsSay(f), pageSay(f), outSay(f)];
  return says.map((say, i) => ({
    step: i + 1,
    title: i + 1 + ' · ' + names[i],
    say,
    ...(need?.step === i + 1 ? { need: need.text } : {}),
  }));
}

/** The sentence of the bottom bar: what the open step holds now, or what is missing on «Έλεγχος». */
export function footText(step: number, f: FlowFacts, nums?: number): string {
  if (step === STEP.cols && nums != null) return 'Πίνακας με αριθμούς: ' + nGr(nums) + '.';
  const t = f.tab;
  const tn = t ? 'Πίνακας ' + t.n + ': ' : '';
  const ti = f.tinfo[t ? t.n - 1 : 0];
  const low = (x: string) => (tn ? x.replace(/^./, (c) => c.toLowerCase()) : x);
  if (step === STEP.kind)
    return t ? tn + tableWord(t.kind, t.ana, t.rec) + '.' : 'Διάλεξες: ' + tableWord(f.r.kind, f.r.ana, f.r.rec) + '.';
  if (step === STEP.pick)
    return f.nop
      ? ''
      : (t?.kind ?? f.r.kind) === 'blank' && (!(t ? t.rec : f.r.rec) || ((t ? t.rec : f.r.rec)?.offices && ti?.cnt === undefined))
        ? tn + low(ti?.txt || '') + '.'
        : tn + low('Μπαίνουν ') + (ti?.cnt ?? 0) + ' τώρα, ' + dayWords(f.r.day) + '.';
  if (step === STEP.cols && f.map && !f.nop) return tn + low(f.map);
  if (step === STEP.cols) return f.nop ? '' : tn + nStl(t ? t.cols : colCount(f)) + '.';
  if (step === STEP.page) return pageSay(f);
  if (step === STEP.out) return outWords(f.r).replace(/^./, (c) => c.toUpperCase()) + '.';
  if (step === STEP.check) {
    const need = needOf(f);
    return need ? 'Λείπει κάτι: ' + need.text : 'Πού βγαίνει: ' + outWords(f.r) + '.';
  }
  return 'Τα έντυπα που φτιάχνεις μένουν στην καρτέλα «Τα έντυπά μου».';
}

/** The title line: «Νέο έντυπο» or «Άλλαξε το έντυπο», the name next to it, and whether the form is saved. */
export function headWords(f: FlowFacts, dirty: boolean): { title: string; name: string; state: string; warn: boolean } {
  const { r, mode, build, tpl, editing } = f;
  const name = r.name.trim() || (mode === 'build' ? build?.title.trim() : tpl?.name) || '';
  const state = !mode
    ? ''
    : !editing
      ? 'Δεν έχει αποθηκευτεί ακόμα'
      : dirty
        ? 'Έχει αλλαγές που δεν αποθηκεύτηκαν'
        : 'Αποθηκευμένο';
  return { title: editing ? 'Άλλαξε το έντυπο' : 'Νέο έντυπο', name, state, warn: !editing || dirty };
}
